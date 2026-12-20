import { useEffect, useState } from "react";
import { statuses, type Page, type Firm, type Published } from "./model";

// Input is the public projection (one current version per case).
export function rankFirms(firms: Firm[], cases: Published[], market: string) {
  const byFirm = new Map(
    firms.map((firm) => [
      firm.id,
      { firm, total: 0, counts: statuses.map(() => 0), rank: 0 },
    ]),
  );
  for (const c of cases) {
    if (market !== "All markets" && c.market !== market) continue;
    const row = byFirm.get(c.firm_id);
    if (!row) continue;
    row.total++;
    row.counts[statuses.indexOf(c.status as (typeof statuses)[number])]++;
  }
  const rows = Array.from(byFirm.values())
    .filter((r) => r.total)
    .sort(
      (a, b) =>
        b.total - a.total || a.firm.name.localeCompare(b.firm.name, "en"),
    );
  rows.forEach((r, i) => {
    r.rank = i && rows[i - 1].total === r.total ? rows[i - 1].rank : i + 1;
  });
  return rows;
}

export function usePublishedFeed(initial: Page) {
  const [data, set] = useState(initial);
  const [stale, flag] = useState(false);
  useEffect(() => {
    if (initial.readOnly || !["/", "/denials"].includes(initial.path)) return;
    let active = true,
      waiting = false;
    const controller = new AbortController();
    async function refresh() {
      if (document.hidden || waiting) return;
      waiting = true;
      try {
        const response = await fetch("/published.json", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw Error();
        const next: Page = await response.json();
        if (active) {
          set({ ...initial, cases: next.cases, firms: next.firms });
          flag(false);
        }
      } catch {
        if (active) flag(true);
      } finally {
        waiting = false;
      }
    }
    const timer = setInterval(refresh, 30000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      active = false;
      controller.abort();
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [initial]);
  return { data, stale };
}
