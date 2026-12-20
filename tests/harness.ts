import { PGlite } from "@electric-sql/pglite";
import { randomUUID, randomInt } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { check, type DB, type Query } from "../server/db.js";
import type { Services } from "../server/services.js";
// Isolated integration fixture. Never imported by the Vercel handler.
export async function fixture() {
  const pg = new PGlite();
  await pg.exec(`
 create role anon; create role authenticated; create role service_role;
 create schema auth; create table auth.users(id uuid primary key,email text,raw_user_meta_data jsonb);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create schema storage;create table storage.buckets(id text primary key,name text,public boolean);
 create table storage.objects(bucket_id text,name text);
 alter table storage.objects enable row level security;
 grant usage on schema storage,auth to authenticated,anon;
 grant select on storage.objects to authenticated,anon;
 create publication supabase_realtime;
 `);
  for (const path of (await readdir("supabase/migrations")).sort())
    await pg.exec(await readFile("supabase/migrations/" + path, "utf8"));
  await pg.exec(await readFile("supabase/seed.sql", "utf8"));
  const wrap =
    (client: Pick<PGlite, "query">): Query =>
    async <T>(sql: string, ...args: unknown[]) =>
      (await client.query<T>(sql, args)).rows;
  const db: DB = {
    query: wrap(pg),
    transaction: (fn) => pg.transaction((tx) => fn(wrap(tx))),
  };
  const tokens = new Map<string, string>(),
    files = new Map<string, Buffer>(),
    codes = new Map<string, string>();
  const services: Services = {
    async send(email) {
      codes.set(email, String(randomInt(100000, 1000000)));
    },
    async verify(email, code) {
      check(codes.get(email) === code);
      codes.delete(email);
      const [existing] = await db.query(
        "select id from auth.users where email=$1",
        email,
      );
      const id = String(existing?.id || randomUUID());
      if (!existing)
        await db.query(
          "insert into auth.users(id,email) values($1,$2)",
          id,
          email,
        );
      const token = randomUUID();
      tokens.set(token, id);
      return token;
    },
    async identify(token) {
      check(tokens.has(token), "Unauthorized", 401);
      return tokens.get(token);
    },
    async save(bucket, key, data) {
      files.set(bucket + key, data);
    },
    async read(bucket, key) {
      check(files.has(bucket + key));
      return files.get(bucket + key);
    },
    async discard(bucket, key) {
      files.delete(bucket + key);
    },
  };
  return { pg, services, db, codes, files };
}
