import React from "react";
import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  MessageSquareText,
  Layers,
  Mountain,
  Orbit,
  Send,
  Search,
  Share2,
  ThumbsUp,
  MessagesSquare,
  ShieldCheck,
  Flag,
  Copy,
  BookOpen,
} from "lucide-react";
import {
  statuses,
  markets,
  day,
  money,
  type Page,
  type Published,
  type Firm,
} from "../pfk/model";
import { rankFirms, usePublishedFeed } from "../pfk/ranking";
import { Login, Command } from "../pfk/client";
import { useDesk, api } from "../pfk/transport";
function Mark({ firm }: { firm: Firm }) {
  const n = Number(firm.id.slice(-1)),
    Icon = [Mountain, Mountain, Layers, Orbit, Send][n] || Mountain;
  return (
    <span className={"mark m" + n}>
      <Icon />
    </span>
  );
}
function FirmLink({ firm }: { firm: Firm }) {
  return (
    <a href={"/firms/" + firm.id} className="flex items-center gap-3">
      <Mark firm={firm} />
      <strong>{firm.name}</strong>
    </a>
  );
}
function Status({ value }: { value: string }) {
  const n = statuses.indexOf(value as (typeof statuses)[number]),
    Icon = [CircleDashed, MessageSquareText, CheckCircle2][n];
  return (
    <span className={"status s" + n}>
      <Icon />
      {value}
    </span>
  );
}
function Share({ id }: { id: string }) {
  const { notice } = useDesk();
  const url = () => location.origin + "/cases/" + id;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url());
      notice("Link copied");
    } catch {
      prompt("Copy case link", url());
    }
  }
  return (
    <>
      <button
        className="bare"
        aria-label="Share case"
        onClick={async () => {
          if (navigator.share) {
            try {
              await navigator.share({ url: url() });
            } catch {
              return;
            }
          } else await copy();
        }}
      >
        <Share2 />
        Share
      </button>
      <button className="bare" aria-label="Copy link" onClick={copy}>
        <Copy />
      </button>
    </>
  );
}
function Card({
  c,
  f,
  detail = false,
}: {
  c: Published;
  f: Firm;
  detail?: boolean;
}) {
  const link = "/cases/" + c.id;
  const { user, notice } = useDesk();
  return (
    <article className="panel case">
      <div className="row">
        <FirmLink firm={f} />
        <Status value={c.status} />
      </div>
      <div className="facts">
        <section>
          <small>Requested payout</small>
          <h2>{money(c)}</h2>
        </section>
        <section>
          <small>Market</small>
          <strong>{c.market}</strong>
        </section>
        <section>
          <small>Denial date</small>
          <strong>{day(c.date)}</strong>
        </section>
      </div>
      {detail && (
        <p>
          {c.plan} · {c.alias || "Anonymous trader"}
        </p>
      )}
      <small>Trader claim</small>
      <p className={detail ? "" : "clamp"}>{c.claim}</p>
      <div className="row">
        <span className="finding">
          <ShieldCheck />
          Finding · {c.finding}
        </span>
        <small>Demo</small>
      </div>
      <div className="actions">
        <button
          className="bare"
          aria-label="React"
          onClick={async () => {
            if (!user) return location.assign(link + "#discussion");
            try {
              await api("vote", { id: c.id });
              location.reload();
            } catch (e) {
              notice(e.message);
            }
          }}
        >
          <ThumbsUp />
          {c.votes}
        </button>
        <a href={link + "#discussion"} aria-label="Replies">
          <MessagesSquare />
          {c.replies}
        </a>
        <Share id={c.id} />
        {!detail && (
          <a className="accent ml-auto" href={link}>
            View case <ArrowRight />
          </a>
        )}
      </div>
    </article>
  );
}
function Detail({ page, c, f }: { page: Page; c: Published; f: Firm }) {
  const { user, notice } = useDesk(),
    [kind, set] = useState("reply"),
    [body, edit] = useState("");
  return (
    <div className="narrow stack">
      <a className="accent" href="/">
        ← Case feed
      </a>
      <small>
        Demo · Case {c.id.slice(-6)} · v{c.revision}
      </small>
      <h1>{f.name} payout denial</h1>
      <Card c={c} f={f} detail />
      {c.photo && (
        <section className="panel">
          <h2>Redacted evidence</h2>
          <img
            alt="Manually redacted screenshot"
            src={"/photo/" + c.id + "/" + c.revision}
          />
        </section>
      )}
      <section className="panel stack">
        <h2>Rule reference</h2>
        {c.rule ? (
          <a className="accent" href={c.rule} rel="noreferrer">
            {c.rule} ↗
          </a>
        ) : (
          <p>No source supplied</p>
        )}
        <p>{c.effective || "Version unknown"}</p>
        <a href={"/firms/" + f.id}>View firm rules and outcomes →</a>
      </section>
      <section className="panel stack">
        <h2>Verified firm statements</h2>
        {!page.messages.some((m) => m.kind === "firm") && (
          <p>No statement published.</p>
        )}
        {page.messages
          .filter((m) => m.kind === "firm")
          .map((m, i) => (
            <p key={i}>
              {day(m.created)} · {m.approved_text}
            </p>
          ))}
      </section>
      <section className="panel stack">
        <h2>Timeline & corrections</h2>
        <p>{day(c.date)} · Reported denial</p>
        {page.history.map((v, i) => (
          <p key={i}>
            {day(v.created)} ·{" "}
            {v.correction ? "Correction · " + v.correction : "First published"}
          </p>
        ))}
      </section>
      <section className="panel stack" id="discussion">
        <h2>Discussion</h2>
        {page.messages
          .filter((m) => m.kind === "reply")
          .map((m, i) => (
            <p key={i}>
              {day(m.created)} · {m.approved_text}
            </p>
          ))}
        <label>
          <Flag /> Reply, report or request a correction
          <select value={kind} onChange={(e) => set(e.target.value)}>
            <option value="reply">Moderated reply</option>
            <option value="report">Report this case</option>
            <option value="correction">Request correction</option>
            {user?.firms.includes(f.id) && (
              <option value="firm">Official firm statement</option>
            )}
          </select>
        </label>
        <textarea
          placeholder="Keep identifying information out of your message"
          value={body}
          onChange={(e) => edit(e.target.value)}
        />
        {user ? (
          <Command
            label="Send for review"
            run={async () => {
              await api("message", { id: c.id, kind, body });
              edit("");
              notice("Sent for review");
            }}
          />
        ) : (
          <Login />
        )}
      </section>
    </div>
  );
}
function Terrain() {
  return (
    <svg viewBox="0 0 640 196" className="terrain" aria-hidden="true">
      <defs>
        <linearGradient id="ink">
          <stop stopColor="#dda542" stopOpacity="0" />
          <stop offset=".58" stopColor="#f6c663" />
          <stop offset="1" stopColor="#b28036" stopOpacity=".15" />
        </linearGradient>
      </defs>
      {Array.from({ length: 42 }, (_, i) => (
        <path
          key={i}
          fill="none"
          stroke="url(#ink)"
          strokeWidth=".85"
          opacity={1 - i / 48}
          d={`M0 ${118 + i * 2} C130 ${100 + i * 3} 154 ${23 + i * 2} 250 ${101 + i * 1.9} S385 ${-76 + i * 5} 492 ${62 + i * 3} Q555 ${142 + i} 660 ${42 + i * 2}`}
        />
      ))}
      {[130, 270, 428, 554].map((x) => (
        <path
          key={x}
          stroke="#f4c363"
          opacity=".38"
          strokeDasharray="2 6"
          d={`M${x} 12V181`}
        />
      ))}
    </svg>
  );
}
function FirmRanking({ page, stale }: { page: Page; stale: boolean }) {
  const [market, filter] = useState("All markets");
  const rows = rankFirms(page.firms, page.cases, market);
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  return (
    <section className="panel ranking" aria-labelledby="rank-heading">
      <div className="rank-head">
        <div>
          <h2 id="rank-heading">Firms with the most denial reports</h2>
          <p>
            {total} published {total === 1 ? "case" : "cases"} · All time ·{" "}
            {page.readOnly
              ? "Fictional demo"
              : stale
                ? "Refresh delayed"
                : "Checks for updates every 30s"}
          </p>
        </div>
        <select
          aria-label="Rank firms by market"
          value={market}
          onChange={(e) => filter(e.target.value)}
        >
          {["All markets", ...markets].map((m) => (
            <option key={m}>{m}</option>
          ))}
        </select>
      </div>
      <div className="rank-grid rank-key">
        <span>Rank</span>
        <span>Prop firm</span>
        <span>Reports</span>
        {statuses.map((s) => (
          <span className="rank-extra" key={s}>
            {s}
          </span>
        ))}
      </div>
      {rows.map(({ firm, total, counts, rank }) => (
        <a
          key={firm.id}
          href={"/firms/" + firm.id}
          className="rank-grid rank-line"
        >
          <span className="rank-number">#{rank}</span>
          <span className="rank-firm">
            <Mark firm={firm} />
            <strong>{firm.name}</strong>
          </span>
          <span className="rank-total">
            <span className="rank-track">
              <span style={{ width: (100 * total) / rows[0].total + "%" }} />
            </span>
            <b>{total}</b>
          </span>
          {counts.map((n, i) => (
            <span className={"rank-extra s" + i} key={statuses[i]}>
              {n}
            </span>
          ))}
        </a>
      ))}
      {!rows.length && <p>No published cases in this market.</p>}
      <p className="rank-note">
        Counts include resolved reports. They don’t measure how often a firm
        denies payouts.
      </p>
    </section>
  );
}
export default function Denials({ page: initial }: { page: Page }) {
  const { data: page, stale } = usePublishedFeed(initial);
  const { path, firms, cases } = page;
  const [search, edit] = useState(""),
    [status, choose] = useState("All cases"),
    [market, filter] = useState("All markets"),
    [count, more] = useState(6);
  const firm = (c: Published) => firms.find((f) => f.id === c.firm_id)!;
  const selected = firms.find((f) => path === "/firms/" + f.id);
  const match = (s: string) => s.toLowerCase().includes(search.toLowerCase());
  if (path.startsWith("/cases/"))
    return <Detail page={page} c={cases[0]} f={firm(cases[0])} />;
  const searchBox = (
    <div className="search">
      <Search />
      <input
        aria-label="Search firms"
        placeholder="Search firms…"
        value={search}
        onChange={(e) => edit(e.target.value)}
      />
    </div>
  );
  if (path === "/firms")
    return (
      <div className="narrow stack">
        <small>Demo directory</small>
        <h1>Firms</h1>
        {searchBox}
        {firms
          .filter((f) => match(f.name))
          .map((f) => (
            <section className="panel stack" key={f.id}>
              <FirmLink firm={f} />
              <p>{f.description}</p>
              <a className="accent" href={"/firms/" + f.id}>
                View outcomes ↗
              </a>
            </section>
          ))}
      </div>
    );
  const visible = cases.filter(
    (c) =>
      (market === "All markets" || market === c.market) &&
      (status === "All cases" || c.status === status) &&
      match(firm(c).name),
  );
  return (
    <>
      {selected ? (
        <section className="panel stack mt-8">
          <small>Fictional firm · demo</small>
          <h1>{selected.name}</h1>
          <h2>Payout rules</h2>
          <p>{selected.description}</p>
          <a className="accent" href={selected.source}>
            Demo rulebook · Effective {day(selected.effective)} ↗
          </a>
          <h2>Published outcomes</h2>
        </section>
      ) : (
        <section className="hero">
          <Terrain />
          <div>
            <small>
              <span className="dot" /> PFK NEWSROOM <em>/</em> DEMO EDITION
            </small>
            <h1>
              Payout denial tracker<span>.</span>
            </h1>
            <p>Follow trader reports, firm replies and case outcomes.</p>
          </div>
        </section>
      )}
      {path === "/" && <FirmRanking page={page} stale={stale} />}
      <div className="layout">
        <div className="stack">
          <div className="row">
            <h2 className="flex items-center gap-2">
              <Activity className="accent" />
              Case feed
            </h2>
            <select
              aria-label="Filter market"
              value={market}
              onChange={(e) => filter(e.target.value)}
            >
              {["All markets", ...markets].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </div>
          {!selected && searchBox}
          <div className="tabs">
            {["All cases", ...statuses].map((s) => (
              <button
                key={s}
                className={s === status ? "chosen" : ""}
                onClick={() => choose(s)}
              >
                {s}
              </button>
            ))}
          </div>
          {visible.slice(0, count).map((c) => (
            <Card key={c.id} c={c} f={firm(c)} />
          ))}
          {!visible.length && <p>No cases match these filters.</p>}
          {visible.length > count && (
            <button onClick={() => more(count + 6)}>Load more cases</button>
          )}
        </div>
        <aside className="stack">
          <section className="panel stack">
            <div className="row">
              <h3>Case overview</h3>
              <small>DEMO</small>
            </div>
            <div className="overview">
              <b>{cases.length}</b> published cases
            </div>
            <div className="meter">
              {statuses.map((s, i) => (
                <span
                  key={s}
                  className={"s" + i}
                  style={{ flex: cases.filter((c) => c.status === s).length }}
                />
              ))}
            </div>
            {statuses.map((s, i) => (
              <div key={s} className="row">
                <Status value={s} />
                <b>{cases.filter((c) => c.status === s).length}</b>
              </div>
            ))}
          </section>
          <section className="panel stack">
            <div className="row">
              <h3>Firm directory</h3>
              <a className="accent" href="/firms">
                View all ↗
              </a>
            </div>
            {firms.map((f) => (
              <div key={f.id} className="row">
                <FirmLink firm={f} />
                <ArrowUpRight />
              </div>
            ))}
          </section>
          <section className="panel stack">
            <BookOpen className="accent" />
            <h3>How cases are reviewed</h3>
            <p>
              Moderators check evidence, redact personal details and record
              corrections. A published claim is one trader’s account. All firms
              here are fictional.
            </p>
          </section>
        </aside>
      </div>
    </>
  );
}
