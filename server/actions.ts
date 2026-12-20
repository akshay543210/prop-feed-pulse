import { randomUUID, createHash } from "node:crypto";
import { z } from "zod";
import {
  markets,
  currencies,
  statuses,
  findings,
  money,
  type Fields,
  type RecordRow,
} from "../src/pfk/model.js";
import { check, Failure, type DB, type Query } from "./db.js";
import { flatten, masks, sanitize, type Services } from "./services.js";
const uuid = z.string().uuid(),
  line = z.string().trim().min(1).max(800);
const date = z
  .string()
  .date()
  .refine((v) => v <= new Date().toISOString().slice(0, 10));
const consent = z.object({ posting: z.boolean(), social: z.boolean() });
const intake = consent.extend({
  firm_id: uuid,
  market: z.enum(markets),
  plan: line.max(64),
  amount: z.coerce
    .number()
    .positive()
    .max(1e10)
    .refine((n) => Number(n.toFixed(2)) === n),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .refine((c) => currencies.includes(c)),
  date,
  alias: z.string().trim().max(32),
  claim: line,
  purchase: z.string().trim().max(180).default(""),
  influencer_name: z.string().trim().max(100).optional(),
  influencer_code: z.string().trim().max(80).optional(),
  proof_text: z.string().trim().max(4000).optional(),
});
const publication = intake
  .pick({
    market: true,
    plan: true,
    amount: true,
    currency: true,
    date: true,
    alias: true,
    claim: true,
  })
  .extend({
    finding: z.enum(findings),
    status: z.enum(statuses),
    rule: z.string().max(300).url().startsWith("https://").or(z.literal("")),
    effective: z.string().max(60),
    checked: z.literal(true),
  });
export const live = "c.stage='published' and c.posting and f.demo";
export async function limit(
  q: Query,
  subject: string,
  action: string,
  max: number,
) {
  const key = createHash("sha256")
    .update(subject + "|" + action)
    .digest("hex");
  const [r] = await q(
    `insert into pfk.limits as l values ($1,1,now()+interval '10 minutes')
 on conflict(key) do update set hits=case when l.expires<now() then 1 else l.hits+1 end,
 expires=case when l.expires<now() then excluded.expires else l.expires end returning hits`,
    key,
  );
  check(
    Number(r.hits) <= max,
    "Too many attempts. Try again in ten minutes.",
    429,
  );
}
export async function action(
  db: DB,
  s: Services,
  token: string,
  a: string,
  b: Record<string, unknown>,
  ip: string,
  file?: Buffer,
) {
  const q = db.query;
  if (a === "code" || a === "verify") {
    const email = z.string().email().parse(b.email).toLowerCase();
    await limit(q, ip, a, 20);
    await limit(q, email, a, a === "code" ? 4 : 8);
    if (a === "code") {
      await s.send(email);
      return {};
    }
    return {
      token: await s.verify(
        email,
        z
          .string()
          .regex(/^\d{6,10}$/)
          .parse(b.code),
      ),
    };
  }
  check(token, "Sign in first", 401);
  const uid = await s.identify(token);
  const [me] = await q(
    `select exists(select 1 from public.user_roles where user_id=p.id and role in ('moderator','admin','super_admin')) reviewer,
 array(select firm_id from pfk.reps where user_id=p.id) firms from public.profiles p where id=$1 and banned is false`,
    uid,
  );
  check(me);
  if (a === "session") return me;
  if (
    [
      "queue",
      "drafts",
      "publish",
      "remove",
      "merge",
      "request",
      "moderate",
      "approve",
      "simulate",
      "review",
    ].includes(a)
  )
    check(me.reviewer);
  if (a === "mine" || a === "queue")
    return q(
      `select c.id,c.firm_id,c.amount::float8,c.currency,c.market,c.plan,c.notes,c.payout_date::text,c.alias,c.stage,c.request,c.posting,c.social,c.revision,c.purchase,i.influencer_name,i.influencer_code,i.proof_text,v.fields,
 array(select id from pfk.evidence where case_id=c.id order by created desc) files,
 coalesce((select json_agg(json_build_object('id',id,'body',body,'kind',kind,'state',state)) from pfk.messages where case_id=c.id and $2 and state in ('pending','approved')),'[]') messages
 from public.payout_cases c join public.firms f on f.id=c.firm_id left join pfk.private_intake i on i.case_id=c.id left join pfk.versions v on v.case_id=c.id and v.revision=c.revision
 where f.demo and stage<>'legacy' and ($2 or user_id=$1) order by c.created_at desc`,
      uid,
      a === "queue",
    );
  if (a === "drafts")
    return q("select * from pfk.drafts order by revision desc");
  if (a === "original") {
    // The direct server connection has no JWT. Check ownership with the verified identity.
    const [allowed] = await q(
      "select e.id from pfk.evidence e join public.payout_cases c on c.id=e.case_id where e.id=$1 and (c.user_id=$2 or $3) and stage<>'legacy'",
      uuid.parse(b.file),
      uid,
      me.reviewer,
    );
    check(allowed);
    return s.read("pfk-original", String(allowed.id));
  }
  await limit(q, uid, a, ["submit", "attach"].includes(a) ? 6 : 35);
  const id = a === "submit" ? randomUUID() : uuid.parse(b.id);
  let saved: string[] = [];
  const store = async (bucket: string, data: Buffer) => {
    const key = randomUUID();
    await s.save(bucket, key, data);
    saved = [bucket, key];
    return key;
  };
  try {
    return await db.transaction(async (t) => {
      const audit = async () => {
        await t(
          "insert into public.audit_logs(admin_id,action,target_table,target_id,details) values($1,$2,'payout_cases',$3,jsonb_build_object('revision',(select revision from public.payout_cases where id=$3)))",
          uid,
          a,
          id,
        );
      };
      const recordConsent = async () => {
        await t(
          "insert into pfk.consents(case_id,actor,posting,social) select id,$2,posting,social from public.payout_cases where id=$1",
          id,
          uid,
        );
      };
      const cancel = async () => {
        await t(
          "update pfk.drafts set state='cancelled' where case_id=$1 and state in ('pending','approved')",
          id,
        );
      };
      const evidence = async () => {
        check(file, "Screenshot required", 400);
        const key = await store("pfk-original", await sanitize(file));
        await t("insert into pfk.evidence(id,case_id) values ($1,$2)", key, id);
      };
      if (a === "submit") {
        const d = intake.parse(b);
        check(
          (
            await t(
              "select id from public.firms where demo and id=$1",
              d.firm_id,
            )
          ).length,
        );
        await t(
          `insert into public.payout_cases(id,user_id,firm_id,status,amount,currency,payout_date,notes,alias,purchase,posting,social,market,plan,stage)
 values($1,$2,$3,'denied',$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,'submitted')`,
          id,
          uid,
          d.firm_id,
          d.amount,
          d.currency,
          d.date,
          d.claim,
          d.alias,
          d.purchase,
          d.posting,
          d.social,
          d.market,
          d.plan,
        );
        if (d.influencer_name || d.influencer_code || d.proof_text) {
          await t(
            "insert into pfk.private_intake(case_id,influencer_name,influencer_code,proof_text) values ($1,$2,$3,$4)",
            id,
            d.influencer_name || null,
            d.influencer_code || null,
            d.proof_text || null,
          );
        }
        if (file) await evidence();
        await recordConsent();
        return { id };
      }
      const [c] = await t<RecordRow & { user_id: string; name: string }>(
        `select c.*,f.name from public.payout_cases c join public.firms f on f.id=c.firm_id where f.demo and c.id=$1 and stage not in ('legacy','removed','merged') for update of c`,
        id,
      );
      check(c, "Unavailable", 404);
      const published = c.stage === "published" && c.posting;
      if (a === "attach" || a === "consent") {
        check(c.user_id === uid);
        if (a === "attach") {
          check(c.stage === "needs evidence");
          await evidence();
          await t(
            "update public.payout_cases set stage='submitted',request=null where id=$1",
            id,
          );
        } else {
          const d = consent.parse(b);
          await t(
            `update public.payout_cases set posting=$2,social=$3,stage=case when not $2 and stage='published' then 'under review' else stage end where id=$1`,
            id,
            d.posting,
            d.social,
          );
          if (!d.posting || !d.social) await cancel();
          await recordConsent();
        }
        return {};
      }
      if (a === "vote" || a === "message") {
        check(published);
        if (a === "vote") {
          check(c.user_id !== uid, "You cannot react to your own report");
          const out = await t(
            "delete from public.case_votes where case_id=$1 and user_id=$2 returning id",
            id,
            uid,
          );
          if (!out.length)
            await t(
              "insert into public.case_votes(case_id,user_id,vote_type) values($1,$2,'upvote')",
              id,
              uid,
            );
        } else {
          const kind = z
            .enum(["reply", "report", "correction", "firm"])
            .parse(b.kind);
          if (kind === "firm")
            check(
              (
                await t(
                  "select 1 from pfk.reps where user_id=$1 and firm_id=$2",
                  uid,
                  c.firm_id,
                )
              ).length,
            );
          await t(
            "insert into pfk.messages(case_id,author,kind,body) values($1,$2,$3,$4)",
            id,
            uid,
            kind,
            line.parse(b.body),
          );
        }
        return {};
      }
      check(me.reviewer);
      check(
        c.revision === b.revision,
        "Refresh the queue before continuing",
        409,
      );
      switch (a) {
        case "request":
        case "review":
          check(!published);
          await t(
            "update public.payout_cases set stage=$2,request=$3 where id=$1",
            id,
            a === "review" ? "under review" : "needs evidence",
            a === "review" ? null : line.parse(b.request),
          );
          break;
        case "merge":
        case "remove": {
          const target = a === "merge" ? uuid.parse(b.target) : null;
          if (target)
            check(
              target !== id &&
                (
                  await t(
                    "select 1 from public.payout_cases where id=$1 and firm_id=$2 and stage='published' and posting for update",
                    target,
                    c.firm_id,
                  )
                ).length,
              "Choose another published case at this firm",
              400,
            );
          await t(
            "update public.payout_cases set stage=$2,merged_into=$3 where id=$1",
            id,
            target ? "merged" : "removed",
            target,
          );
          await cancel();
          break;
        }
        case "moderate": {
          const [msg] = await t(
            "select * from pfk.messages where id=$1 and case_id=$2",
            uuid.parse(b.message),
            id,
          );
          check(msg);
          const approved = b.approve === true;
          if (approved)
            check(
              published &&
                msg.state === "pending" &&
                ["firm", "reply"].includes(String(msg.kind)),
            );
          await t(
            "update pfk.messages set state=$2,approved_text=$3 where id=$1",
            msg.id,
            approved ? "approved" : "closed",
            approved ? line.parse(b.text) : null,
          );
          break;
        }
        case "publish": {
          check(c.posting, "Public posting consent required");
          const { checked, ...fields } = publication.parse(b.fields);
          check(
            !fields.alias || fields.alias === c.alias,
            "An alias can only be chosen by the trader",
            400,
          );
          const correction = c.revision ? line.parse(b.correction) : null;
          let copy = null;
          if (b.file) {
            check(
              (
                await t(
                  "select id from pfk.evidence where id=$1 and case_id=$2",
                  uuid.parse(b.file),
                  id,
                )
              ).length,
            );
            copy = await store(
              "pfk-copy",
              await flatten(
                await s.read("pfk-original", String(b.file)),
                masks.parse(b.boxes),
              ),
            );
          }
          const rev = c.revision + 1;
          await t(
            "insert into pfk.versions(case_id,revision,fields,copy_id,correction) values($1,$2,$3::text::jsonb,$4,$5)",
            id,
            rev,
            JSON.stringify(fields),
            copy,
            correction,
          );
          await t(
            "update public.payout_cases set stage='published',revision=$2,request=null where id=$1",
            id,
            rev,
          );
          await cancel();
          if (c.social) {
            const caption = captionFor(c.name, fields as Fields, id);
            await t(
              "insert into pfk.drafts(case_id,revision,caption) values($1,$2,$3) on conflict do nothing",
              id,
              rev,
              caption,
            );
          }
          break;
        }
        case "approve":
        case "simulate": {
          check(published && c.social);
          // A single atomic transition is the entire simulated connector. No external I/O.
          const rows = await t(
            "update pfk.drafts set state=$3 where case_id=$1 and revision=$2 and platform='X' and state=$4 returning case_id",
            id,
            c.revision,
            a === "approve" ? "approved" : "simulated",
            a === "approve" ? "pending" : "approved",
          );
          if (!rows.length) return { changed: false };
          break;
        }
        default:
          throw new Failure("Unknown action");
      }
      await audit();
      return { changed: true };
    });
  } catch (error) {
    if (saved.length) await s.discard(saved[0], saved[1]).catch(() => {});
    throw error;
  }
}
function captionFor(name: string, f: Fields, id: string) {
  return `DEMO · Payout Rejected — ${name}: ${money(f)} requested. ${f.status} · ${f.finding}. ${process.env.SITE_ORIGIN}/cases/${id}`;
}
