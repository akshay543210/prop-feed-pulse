import React from "react";
import { useState, useEffect, useRef } from "react";
import type { Page, Firm, RecordRow, Fields } from "../../pfk/model";
import { statuses, findings, markets } from "../../pfk/model";
import { Command } from "../../pfk/client";
import { api, useDesk } from "../../pfk/transport";
import { Screenshot, Consent } from "../SubmitCase";
type Box = { x: number; y: number; w: number; h: number };
type Draft = {
  case_id: string;
  revision: number;
  state: string;
  caption: string;
  platform: string;
};
function Editor({
  file,
  boxes,
  update,
}: {
  file: string;
  boxes: Box[];
  update: (b: Box[]) => void;
}) {
  const [url, set] = useState(""),
    [zoom, scale] = useState(1),
    [drag, draw] = useState<Box>(null);
  const start = useRef<{ x: number; y: number }>(null),
    { notice } = useDesk();
  useEffect(() => {
    let active = true,
      src = "";
    api("original", { file })
      .then((data) => {
        if (active) {
          src = URL.createObjectURL(data);
          set(src);
        }
      })
      .catch((e) => notice(e.message));
    return () => {
      active = false;
      URL.revokeObjectURL(src);
    };
  }, [file, notice]);
  function pos(e: React.PointerEvent) {
    const r = e.currentTarget.getBoundingClientRect(),
      clamp = (n: number) => Math.max(0, Math.min(1, n));
    return {
      x: clamp((e.clientX - r.left) / r.width),
      y: clamp((e.clientY - r.top) / r.height),
    };
  }
  return (
    <div className="stack">
      <p>Drag opaque masks across every identifier. Zoom to inspect details.</p>
      <div className="row">
        <button onClick={() => scale(zoom === 3 ? 1 : zoom + 1)}>
          Zoom {zoom}×
        </button>
        <button onClick={() => update(boxes.slice(0, -1))}>Undo mask</button>
      </div>
      <div className="overflow-auto">
        {url && (
          <div
            style={{
              width: zoom * 100 + "%",
              position: "relative",
              touchAction: "none",
              cursor: "crosshair",
            }}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              start.current = pos(e);
            }}
            onPointerMove={(e) => {
              if (!start.current) return;
              const a = start.current,
                b = pos(e);
              draw({
                x: Math.min(a.x, b.x),
                y: Math.min(a.y, b.y),
                w: Math.abs(a.x - b.x),
                h: Math.abs(a.y - b.y),
              });
            }}
            onPointerUp={() => {
              if (drag?.w && drag.h) update([...boxes, drag]);
              draw(null);
              start.current = null;
            }}
            onPointerCancel={() => {
              draw(null);
              start.current = null;
            }}
          >
            <img
              className="w-full"
              draggable={false}
              src={url}
              alt="Private original"
            />
            {[...boxes, ...(drag ? [drag] : [])].map((b, i) => (
              <span
                key={i}
                style={{
                  background: "black",
                  position: "absolute",
                  left: b.x * 100 + "%",
                  top: b.y * 100 + "%",
                  width: b.w * 100 + "%",
                  height: b.h * 100 + "%",
                }}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
function Message({
  m,
  run,
}: {
  m: RecordRow["messages"][0];
  run: (a: string, b: object) => Promise<void>;
}) {
  const [text, set] = useState(m.body);
  return (
    <section className="panel stack">
      <small>
        {m.kind} · {m.state}
      </small>
      <p>{m.body}</p>
      {["firm", "reply"].includes(m.kind) && m.state === "pending" && (
        <>
          <label>
            Public text · remove private details
            <textarea value={text} onChange={(e) => set(e.target.value)} />
          </label>
          <Command
            label="Approve sanitized reply"
            run={() => run("moderate", { message: m.id, approve: true, text })}
          />
        </>
      )}
      <Command
        label="Close / hide"
        run={() => run("moderate", { message: m.id })}
      />
    </section>
  );
}
function Row({ c, f, admin }: { c: RecordRow; f: Firm; admin: boolean }) {
  const { reload } = useDesk();
  const [posting, set] = useState(c.posting),
    [social, share] = useState(c.social),
    [upload, attach] = useState<File>();
  const [file, choose] = useState(""),
    [boxes, update] = useState<Box[]>([]),
    [include, show] = useState(false),
    [checked, confirmReview] = useState(false);
  const [request, ask] = useState(""),
    [correction, correct] = useState(""),
    [target, merge] = useState("");
  const [fields, edit] = useState<Fields>(
    c.fields || {
      amount: c.amount,
      currency: c.currency,
      alias: c.alias || "",
      date: c.payout_date,
      market: c.market,
      plan: c.plan,
      claim: c.notes,
      status: "Open",
      finding: findings[0],
      rule: f.source || "",
      effective: f.effective || "",
    },
  );
  const run = async (action: string, data: object = {}, image?: File) => {
    await api(action, { id: c.id, revision: c.revision, ...data }, image);
    reload();
  };
  const attr = (k: keyof Fields) => ({
    value: fields[k] ?? "",
    onChange: (e) => {
      confirmReview(false);
      edit({
        ...fields,
        [k]: k === "amount" ? Number(e.target.value) : e.target.value,
      });
    },
  });
  const closed = ["removed", "merged"].includes(c.stage);
  return (
    <details className="panel">
      <summary>
        {f.name} · {c.amount} {c.currency} · {c.stage}{" "}
        {admin && !posting ? "· Private" : ""}{" "}
        {admin && c.messages.some((m) => m.state === "pending")
          ? "· New message"
          : ""}
      </summary>
      <div className="stack mt-5">
        <small>Demo · {c.id}</small>
        <p>
          {c.payout_date} · {c.market} · {c.plan}
        </p>
        <p>Trader claim · {c.notes}</p>
        <section className="stack private-info">
          <small>Private · trader and reviewers only</small>
          <p>Purchase source · {c.purchase || "Not provided"}</p>
          {c.influencer_name && <p>Influencer · {c.influencer_name}</p>}
          {c.influencer_code && <p>Influencer code · {c.influencer_code}</p>}
          {c.proof_text && (
            <div>
              <h3>Email or supporting details</h3>
              <p className="whitespace-pre-wrap">{c.proof_text}</p>
            </div>
          )}
          {!c.files.length && !c.proof_text && (
            <p>No supporting proof provided.</p>
          )}
        </section>
        {c.stage === "published" && (
          <a className="accent" href={"/cases/" + c.id}>
            Public version {c.revision} ↗
          </a>
        )}
        {c.request && <p>Evidence requested · {c.request}</p>}
        {c.files.map((id, i) => (
          <button
            key={id}
            onClick={() => {
              choose(id === file ? "" : id);
              update([]);
              show(false);
              confirmReview(false);
            }}
          >
            {file === id ? "Close" : "View"} original {c.files.length - i}
          </button>
        ))}
        {file && (
          <Editor
            key={file}
            file={file}
            boxes={boxes}
            update={(b) => {
              update(b);
              confirmReview(false);
            }}
          />
        )}
        {!closed &&
          (!admin ? (
            <>
              <Consent
                posting={posting}
                social={social}
                change={(a, b) => {
                  set(a);
                  share(b);
                }}
              />
              <Command
                label="Save consent"
                run={() => run("consent", { posting, social })}
              />
              {c.stage === "needs evidence" && (
                <>
                  <Screenshot onFile={attach} />
                  <Command
                    label="Send evidence"
                    disabled={!upload}
                    run={() => run("attach", {}, upload)}
                  />
                </>
              )}
            </>
          ) : (
            <>
              {c.messages.map((m) => (
                <Message key={m.id} m={m} run={run} />
              ))}
              {c.stage !== "published" && (
                <>
                  <Command label="Start review" run={() => run("review")} />
                  <label>
                    Private request
                    <textarea
                      value={request}
                      onChange={(e) => ask(e.target.value)}
                    />
                  </label>
                  <Command
                    label="Request evidence"
                    run={() => run("request", { request })}
                  />
                </>
              )}
              {!posting ? (
                <p>
                  Private submission. The trader must grant public consent in My
                  cases.
                </p>
              ) : (
                <>
                  <h3>
                    Public version ·{" "}
                    {social ? "Social consent recorded" : "No social consent"}
                  </h3>
                  <label>
                    Sanitized trader claim
                    <textarea {...attr("claim")} />
                  </label>
                  {(
                    [
                      "alias",
                      "plan",
                      "date",
                      "amount",
                      "currency",
                      "rule",
                      "effective",
                    ] as const
                  ).map((k) => (
                    <label key={k}>
                      {k === "rule"
                        ? "Rule URL"
                        : k === "effective"
                          ? "Rule version or effective date"
                          : k}
                      <input {...attr(k)} />
                    </label>
                  ))}
                  <label>
                    Market
                    <select {...attr("market")}>
                      {markets.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Case status
                    <select {...attr("status")}>
                      {statuses.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Finding
                    <select {...attr("finding")}>
                      {findings.map((x) => (
                        <option key={x}>{x}</option>
                      ))}
                    </select>
                  </label>
                  {c.revision > 0 && (
                    <label>
                      Public correction summary
                      <textarea
                        value={correction}
                        onChange={(e) => {
                          correct(e.target.value);
                          confirmReview(false);
                        }}
                      />
                    </label>
                  )}
                  {file && boxes.length > 0 && (
                    <label>
                      <input
                        type="checkbox"
                        checked={include}
                        onChange={(e) => {
                          show(e.target.checked);
                          confirmReview(false);
                        }}
                      />{" "}
                      Include flattened redacted image
                    </label>
                  )}
                  <p>
                    {include && boxes.length
                      ? "Publish masked copy"
                      : "Publish text only"}{" "}
                    · Earlier images will be withdrawn.
                  </p>
                  <label>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) => confirmReview(e.target.checked)}
                    />{" "}
                    I checked all public content and removed names, emails,
                    account IDs, order numbers, wallet addresses and QR codes.
                  </label>
                  <Command
                    primary
                    disabled={!checked}
                    label={c.revision ? "Publish correction" : "Publish case"}
                    run={() =>
                      run("publish", {
                        fields: { ...fields, checked },
                        correction,
                        file: include && boxes.length ? file : null,
                        boxes,
                      })
                    }
                  />
                </>
              )}
              <label>
                Duplicate of published case ID
                <input value={target} onChange={(e) => merge(e.target.value)} />
              </label>
              <Command
                label="Merge duplicate"
                run={async () => {
                  if (confirm("Merge and withdraw this copy?"))
                    await run("merge", { target });
                }}
              />
              <Command
                label="Remove case"
                run={async () => {
                  if (confirm("Remove this case from public access?"))
                    await run("remove");
                }}
              />
            </>
          ))}
      </div>
    </details>
  );
}
export default function Cases({ page }: { page: Page }) {
  const admin = page.path === "/admin/cases",
    drafts = page.path === "/admin/social";
  const { notice, reload, user } = useDesk();
  const [rows, set] = useState<RecordRow[]>([]),
    [posts, list] = useState<Draft[]>([]),
    [ready, done] = useState(false);
  useEffect(() => {
    api(drafts ? "drafts" : admin ? "queue" : "mine")
      .then((r) => {
        if (drafts) list(r);
        else set(r);
        done(true);
      })
      .catch((e) => notice(e.message));
  }, [admin, drafts, notice]);
  return (
    <>
      {user.reviewer && (
        <div className="row">
          <a className="accent" href="/admin/cases">
            Review queue
          </a>
          <a className="accent" href="/admin/social">
            Social drafts
          </a>
        </div>
      )}
      {ready && !rows.length && !posts.length && <p>Nothing here yet.</p>}
      {rows.map((c) => (
        <Row
          key={c.id}
          c={c}
          f={page.firms.find((f) => f.id === c.firm_id)}
          admin={admin}
        />
      ))}
      {posts.map((p) => (
        <section className="panel stack" key={p.case_id + p.revision}>
          <small>
            {p.platform} · v{p.revision} · {p.state}
          </small>
          <p>{p.caption}</p>
          {["approved", "pending"].includes(p.state) && (
            <>
              <img
                alt="Payout Rejected share card"
                src={"/card/" + p.case_id + "-" + p.revision + ".png"}
              />
              <Command
                label={
                  p.state === "pending"
                    ? "Approve X draft"
                    : "Simulate Buffer · offline"
                }
                run={async () => {
                  await api(p.state === "pending" ? "approve" : "simulate", {
                    id: p.case_id,
                    revision: p.revision,
                  });
                  reload();
                }}
              />
            </>
          )}
        </section>
      ))}
    </>
  );
}
