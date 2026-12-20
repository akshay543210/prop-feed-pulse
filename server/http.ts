import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import type { RequestListener } from "node:http";
export function local(handler: RequestListener) {
  return createServer(async (req, res) => {
    const path = req.url!.split("?")[0];
    if (
      /^\/assets\/[\w.-]+$/.test(path) ||
      path === "/payout-rejected.svg" ||
      path === "/robots.txt"
    ) {
      try {
        const data = await readFile("dist" + path);
        res.setHeader(
          "Content-Type",
          path.endsWith(".svg")
            ? "image/svg+xml"
            : path.endsWith(".css")
              ? "text/css"
              : path.endsWith(".js")
                ? "application/javascript"
                : path.endsWith(".woff2")
                  ? "font/woff2"
                  : "text/plain",
        );
        res.end(data);
      } catch {
        res.writeHead(404);
        res.end();
      }
    } else await handler(req, res);
  });
}
