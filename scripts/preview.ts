// Build an immutable public preview from a new, isolated seed. This build never
// accepts credentials, contacts the linked database or serves the test adapter.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { local } from "../server/http.js";
import { makeHandler } from "../api/index.js";
import { fixture } from "../tests/harness.js";
import { load } from "../server/public.js";

if (process.env.PFK_STAGING_ENABLED !== "true") {
  process.env.SITE_ORIGIN = process.env.VERCEL_URL
    ? "https://" + process.env.VERCEL_URL
    : "http://localhost:8080";
  process.env.ALLOW_INDEX = "false";
  const { pg, db, services } = await fixture();
  const server = local(makeHandler(db, services, false, true));
  try {
    await new Promise<void>((resolve) =>
      server.listen(0, "127.0.0.1", resolve),
    );
    const url = "http://127.0.0.1:" + server.address()["port"];
    const { firms, cases } = await load(db.query, "/");
    const paths = [
      "/",
      "/denials",
      "/firms",
      "/submit",
      "/me",
      "/admin/cases",
      "/admin/social",
      "/sitemap.xml",
      "/card/feed.png",
      ...firms.flatMap((f) => ["/firms/" + f.id, "/card/" + f.id + ".png"]),
      ...cases.flatMap((c) => [
        "/cases/" + c.id,
        "/card/" + c.id + "-" + c.revision + ".png",
      ]),
    ];
    for (const path of paths) {
      const response = await fetch(url + path);
      if (!response.ok) throw Error("Failed to render " + path);
      const output =
        "dist" +
        (path === "/"
          ? "/index.html"
          : path.includes(".")
            ? path
            : path + ".html");
      await mkdir(dirname(output), { recursive: true });
      await writeFile(output, Buffer.from(await response.arrayBuffer()));
    }
    console.log("Fictional read-only preview rendered", paths.length, "routes");
  } finally {
    server.close();
    await pg.close();
  }
}
