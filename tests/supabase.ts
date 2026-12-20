import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import { connect } from "../server/db.js";
import { supabase } from "../server/services.js";

// Run only against a disposable local CLI project. Never accept hosted URLs.
export async function localSupabase() {
  const env = JSON.parse(
    execFileSync("node_modules/.bin/supabase", ["status", "-o", "json"], {
      encoding: "utf8",
    }),
  );
  assert.equal(env.API_URL, "http://127.0.0.1:54321");
  assert.equal(new URL(env.DB_URL).host, "127.0.0.1:54322");
  Object.assign(process.env, {
    SUPABASE_URL: env.API_URL,
    DATABASE_URL: env.DB_URL,
    SUPABASE_PUBLISHABLE_KEY: env.ANON_KEY,
    SUPABASE_SERVICE_ROLE_KEY: env.SERVICE_ROLE_KEY,
  });
  const db = connect();
  assert.equal(
    (
      await db.query(
        "select 1 from public.payout_cases where stage='published'",
      )
    ).length,
    7,
  );
  const services = supabase();
  const used = new Set<string>();
  async function get(email: string) {
    for (let i = 0; i < 50; i++) {
      const mailbox = "http://127.0.0.1:54324/api/v1";
      const { messages } = await (await fetch(mailbox + "/messages")).json();
      const message = messages.find(
        (m: { ID: string; To: { Address: string }[] }) =>
          !used.has(m.ID) && m.To.some((to) => to.Address === email),
      );
      if (message) {
        const { Text, HTML } = await (
          await fetch(mailbox + "/message/" + message.ID)
        ).json();
        const code = String(Text || HTML).match(
          /verification code is\s+(\d{6,10})/,
        )?.[1];
        assert(code, "Missing verification code in local email");
        used.add(message.ID);
        return code;
      }
      await sleep(200);
    }
    throw Error("Local mail did not arrive");
  }
  return { db, services, codes: { get }, pg: { close: async () => {} } };
}
export async function denyDirectAccess(
  id: string,
  file: string,
  other: string,
) {
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  for (const jwt of [key, other]) {
    const headers = { apikey: key, Authorization: "Bearer " + jwt };
    const api = process.env.SUPABASE_URL!;
    const evidence = await fetch(
      api + "/storage/v1/object/authenticated/pfk-original/" + file,
      { headers },
    );
    assert([400, 401, 403, 404].includes(evidence.status));
    const row = await fetch(api + "/rest/v1/payout_cases?id=eq." + id, {
      headers,
    });
    if (row.ok) assert.deepEqual(await row.json(), []);
    else assert([401, 403].includes(row.status));
  }
  console.log(
    "Direct anonymous and other-trader Supabase Storage and PostgREST checks passed",
  );
}
