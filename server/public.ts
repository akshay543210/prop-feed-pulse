import { z } from "zod";
import sharp from "sharp";
import { live } from "./actions.js";
import { check, type Query } from "./db.js";
import {
  money,
  type Page,
  type Published,
  type Firm,
} from "../src/pfk/model.js";
const joined = ` from public.payout_cases c join public.firms f on c.firm_id=f.id join pfk.versions v on (v.case_id,v.revision)=(c.id,c.revision) where ${live}`;
const published =
  `select c.id,c.firm_id,c.revision,v.fields,v.created,v.copy_id is not null photo,
 (select count(*)::int from public.case_votes where case_id=c.id and vote_type='upvote') votes,
 (select count(*)::int from pfk.messages where case_id=c.id and state='approved') replies` +
  joined;
export const origin = () => new URL(process.env.SITE_ORIGIN!).origin;
export async function copyKey(q: Query, id: string, rev: string) {
  const [row] = await q(
    "select v.copy_id" + joined + " and c.id=$1 and c.revision=$2",
    z.string().uuid().parse(id),
    rev,
  );
  check(row?.copy_id, "Not found", 404);
  return String(row.copy_id);
}
export async function load(q: Query, path: string): Promise<Page> {
  const firms = await q<Firm>(
    "select id,name,description,source,effective::text from public.firms where demo order by name",
  );
  const [, area, id] = path.split("/");
  const detail = area === "cases",
    firm = area === "firms" && id;
  const result: Page = { path, firms, cases: [], history: [], messages: [] };
  if (!["/", "/denials", "/firms"].includes(path) && !firm && !detail) {
    check(
      ["/submit", "/me", "/admin/cases", "/admin/social"].includes(path),
      "Not found",
      404,
    );
    return result;
  }
  if (detail || firm)
    check(
      path.split("/").length === 3 && z.string().uuid().safeParse(id).success,
      "Not found",
      404,
    );
  if (firm)
    check(
      firms.some((f) => f.id === id),
      "Not found",
      404,
    );
  const rows = await q<Published & { fields: Published }>(
    published +
      (detail ? " and c.id=$1" : firm ? " and c.firm_id=$1" : "") +
      " order by v.created desc",
    ...(detail || firm ? [id] : []),
  );
  result.cases = rows.map(({ fields, ...row }) => ({ ...fields, ...row }));
  if (detail) {
    check(rows.length, "Not found", 404);
    result.history = await q(
      "select correction,created from pfk.versions where case_id=$1 order by revision",
      id,
    );
    result.messages = await q(
      "select kind,approved_text,created from pfk.messages where case_id=$1 and state='approved' order by created",
      id,
    );
  }
  return result;
}
export function meta(page: Page) {
  const { path, cases, firms } = page;
  const item = path.startsWith("/cases/") ? cases[0] : undefined;
  const firm = firms.find(
    (f) => f.id === (item?.firm_id || path.split("/")[2]),
  );
  const title = item
    ? `${firm.name} · ${money(item)} requested · ${item.status} · ${item.finding}`
    : firm
      ? firm.name + " payout rules and outcomes"
      : path === "/firms"
        ? "Firm directory"
        : "Payout denial tracker";
  const description = item
    ? `Demo · ${item.market} · ${item.date} · ${item.claim.slice(0, 130)}`
    : firm?.description ||
      "Explore fictional trader reports, firm replies and reviewed outcomes.";
  const index =
    process.env.ALLOW_INDEX === "true" &&
    Boolean(
      path === "/" ||
      path === "/firms" ||
      (item && item.claim.length >= 60) ||
      (firm &&
        firm.description &&
        firm.source &&
        firm.effective &&
        cases.length),
    );
  const url = origin() + (path === "/denials" ? "/" : path);
  return {
    title: title + " | Payout Rejected",
    description,
    index,
    url,
    image:
      origin() +
      "/card/" +
      (item ? item.id + "-" + item.revision : firm ? firm.id : "feed") +
      ".png",
  };
}
export const escape = (s: string) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export async function card(q: Query, key: string) {
  const id = key.slice(0, 36),
    rev = key.slice(37);
  const page = await load(
    q,
    key === "feed" ? "/" : (rev ? "/cases/" : "/firms/") + id,
  );
  const c = rev ? page.cases[0] : null;
  if (rev) check(String(c.revision) === rev, "Unavailable", 404);
  const f = page.firms.find((x) => x.id === (c?.firm_id || id));
  const lines = [
    "Payout Rejected   /   PAYOUT CASES                                      DEMO",
    f?.name || "Payout cases",
    c ? money(c) + " requested" : "Rules & outcomes",
    c ? c.status + "   /   " + c.finding : "Trader reports and firm replies",
    c ? c.market + "   ·   " + c.date : "Fictional staging edition",
  ];
  return sharp(
    Buffer.from(
      `<svg width="1200" height="630" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#101011"/><path d="M65 145H1135" stroke="#eac677"/>${lines.map((t, i) => `<text x="65" y="${[95, 255, 365, 470, 550][i]}" font-family="sans-serif" font-size="${[29, 70, 59, 36, 28][i]}" font-weight="bold" fill="${i % 2 ? "white" : "#eac677"}">${escape(t)}</text>`).join("")}</svg>`,
    ),
  )
    .png()
    .toBuffer();
}
