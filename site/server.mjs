import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { cache } from "./releases.mjs";
const root = import.meta.dirname,
  list = cache(join(root, "cache"));
const types = {
  ".html": "text/html; charset=utf-8",
  ".png": "image/png",
  ".gif": "image/gif",
  ".js": "text/javascript",
  ".css": "text/css",
};
const allowed = new Set([
  "index.html",
  "manual.html",
  "screen.png",
  "studio.png",
  "calc.png",
  "motion.gif",
  "pip.png",
  "language.js",
  "releases.js",
  "site.css",
]);
const server = http.createServer(async (req, res) => {
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  );
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (!["GET", "HEAD"].includes(req.method)) return res.writeHead(405).end();
  const path = req.url.split("?")[0];
  try {
    if (path === "/api/releases") {
      const enabled = process.env.PIP_RELEASES === "1";
      const data = enabled ? await list() : { stale: false, releases: [] };
      return res
        .writeHead(200, {
          "Content-Type": "application/json",
          "Cache-Control": "public, max-age=60",
        })
        .end(JSON.stringify({ ...data, enabled }));
    }
    const file = path === "/" ? "index.html" : path.slice(1);
    if (!path.startsWith("/") || !allowed.has(file))
      return res.writeHead(404).end();
    const bytes = await readFile(join(root, "public", file));
    res
      .writeHead(200, {
        "Content-Type": types[extname(file)],
        "Content-Length": bytes.length,
        "Cache-Control": "no-cache",
      })
      .end(bytes);
  } catch {
    res.writeHead(503).end();
  }
});
server.listen(
  4147,
  process.env.PIP_BIND === "container" ? "0.0.0.0" : "127.0.0.1",
  () => console.log("DakkuPet on port 4147"),
);
