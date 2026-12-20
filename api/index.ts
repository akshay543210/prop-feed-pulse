import type { IncomingMessage, ServerResponse } from "node:http";
import { renderToString } from "react-dom/server";
import { createElement } from "react";
import { ZodError } from "zod";
import { App } from "../src/App.js";
import { action } from "../server/actions.js";
import { load, meta, card, copyKey, escape, origin } from "../server/public.js";
import { connect, Failure, check, type DB } from "../server/db.js";
import { supabase, type Services } from "../server/services.js";

export const config = { api: { bodyParser: false } };
async function read(req: IncomingMessage) {
  const chunks = [];
  let total = 0;
  for await (const part of req) {
    total += part.length;
    check(total <= 4100000, "Upload too large", 413);
    chunks.push(part);
  }
  return Buffer.concat(chunks);
}
export function makeHandler(
  db?: DB,
  services?: Services,
  debug = false,
  readOnly = false,
) {
  return async function handler(req: IncomingMessage, res: ServerResponse) {
    res.setHeader("Cache-Control", "private, no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("X-Robots-Tag", "noindex");
    const send = (
      body: string | Buffer,
      type = "text/plain; charset=utf-8",
    ) => {
      res.setHeader("Content-Type", type);
      res.end(body);
    };
    try {
      if (!db && process.env.VERCEL)
        check(
          process.env.PFK_STAGING_ENABLED === "true" &&
            process.env.VERCEL_ENV === "preview",
          "Read-only preview",
          503,
        );
      check(!readOnly || req.method === "GET", "Read-only preview", 405);
      db ??= connect();
      services ??= supabase();
      const path = new URL(req.url!, "http://localhost").pathname;
      if (req.method === "POST") {
        const key = path.split("/")[2];
        check(
          [
            "code",
            "verify",
            "session",
            "queue",
            "mine",
            "drafts",
            "original",
            "submit",
            "attach",
            "consent",
            "vote",
            "message",
            "approve",
            "simulate",
            "merge",
            "request",
            "review",
            "publish",
            "remove",
            "moderate",
          ].includes(key),
          "Not found",
          404,
        );
        check(/^\/api\/[a-z]+$/.test(path) && req.headers["x-pfk"] === "1");
        const raw = await read(req),
          upload = ["submit", "attach"].includes(key) && raw[0] === 0;
        check(!upload || raw.length >= 4, "Invalid upload", 400);
        const end = upload ? 4 + raw.readUInt32BE(0) : raw.length;
        check(end <= raw.length && end <= 32000, "Invalid fields", 400);
        const data = JSON.parse(raw.subarray(upload ? 4 : 0, end).toString());
        check(
          data && typeof data === "object" && !Array.isArray(data),
          "Invalid fields",
          400,
        );
        const result = await action(
          db,
          services,
          req.headers.authorization?.replace(/^Bearer /, "") || "",
          key,
          data,
          String(
            process.env.VERCEL
              ? req.headers["x-vercel-forwarded-for"]
              : req.socket.remoteAddress,
          ),
          upload ? raw.subarray(end) : undefined,
        );
        if (Buffer.isBuffer(result)) return send(result, "image/webp");
        return send(JSON.stringify(result), "application/json");
      }
      check(["GET", "HEAD"].includes(req.method!), "Invalid request", 405);
      const [, area, id, rev] = path.split("/");
      if (area === "photo")
        return send(
          await services.read("pfk-copy", await copyKey(db.query, id, rev)),
          "image/webp",
        );
      if (area === "card")
        return send(
          await card(db.query, id.replace(/\.png$/, "")),
          "image/png",
        );
      if (path === "/published.json") {
        const { cases, firms } = await load(db.query, "/");
        return send(JSON.stringify({ cases, firms }), "application/json");
      }
      if (path === "/sitemap.xml") {
        const page = await load(db.query, "/");
        const links = [
          "/",
          "/firms",
          ...page.firms
            .filter(
              (f) =>
                f.source &&
                f.effective &&
                f.description &&
                page.cases.some((c) => c.firm_id === f.id),
            )
            .map((f) => "/firms/" + f.id),
          ...page.cases
            .filter((c) => c.claim.length >= 60)
            .map((c) => "/cases/" + c.id),
        ];
        return send(
          '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
            links
              .map((p) => "<url><loc>" + escape(origin() + p) + "</loc></url>")
              .join("") +
            "</urlset>",
          "application/xml",
        );
      }
      if (area === "cases" && /^[a-f0-9-]{36}$/.test(id)) {
        const [row] = await db.query(
          "select t.id from public.payout_cases c join public.payout_cases t on t.id=c.merged_into where c.id::text=$1 and c.stage='merged' and c.revision>0 and c.posting and t.stage='published' and t.posting",
          id,
        );
        if (row) {
          res.writeHead(302, { location: "/cases/" + row.id });
          return res.end();
        }
      }
      const page = { ...(await load(db.query, path)), readOnly },
        m = meta(page);
      if (m.index) res.removeHeader("X-Robots-Tag");
      const html = renderToString(createElement(App, { page }));
      send(
        `<!doctype html><html lang="en"><head><link rel="icon" href="/payout-rejected.svg"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(m.title)}</title><meta name="robots" content="${m.index ? "index" : "noindex"}"><meta name="description" content="${escape(m.description)}"><link rel="canonical" href="${m.url}"><meta property="og:title" content="${escape(m.title)}"><meta property="og:description" content="${escape(m.description)}"><meta property="og:url" content="${m.url}"><meta property="og:image" content="${m.image}"><meta name="twitter:card" content="summary_large_image"><link rel="stylesheet" href="/assets/app.css"></head><body><div id="root">${html}</div><script id="page" type="application/json">${JSON.stringify(page).replaceAll("<", "\\u003c")}</script><script type="module" src="/assets/app.js"></script></body></html>`,
        "text/html; charset=utf-8",
      );
    } catch (e) {
      if (debug && !(e instanceof Failure))
        console.error(
          e instanceof ZodError
            ? e.issues.map((i) => i.path)
            : "Request failed",
        );
      res.statusCode =
        e instanceof Failure
          ? e.status
          : e instanceof ZodError || e instanceof SyntaxError
            ? 400
            : 500;
      send(
        e instanceof Failure
          ? e.message
          : res.statusCode === 400
            ? "Check your fields and try again"
            : "Service unavailable",
      );
    }
  };
}
export default makeHandler();
