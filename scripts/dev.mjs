import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { buildSite } from "./build.mjs";
import config from "../site.config.json" with { type: "json" };
import { languageResponse } from "./language-routing.mjs";
await buildSite({ sync: true });

const root = path.resolve(fileURLToPath(new URL("../dist/", import.meta.url)));
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};
const port = Number(process.env.PORT || 4317);
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname === "/") {
      const response = languageResponse(url, req.method, new Headers(req.headers), config.filingMode);
      if (response) {
        res.writeHead(response.status, Object.fromEntries(response.headers)).end();
        return;
      }
    }
    const name = decodeURIComponent(url.pathname);
    if (name === "/api/launch-notify" || name.startsWith("/admin-api/")) {
      const target = new URL(
        process.env.ADMIN_DEV_API || "http://127.0.0.1:8367",
      );
      if (!["127.0.0.1", "localhost"].includes(target.hostname))
        throw Error("Development proxy must use a local backend");
      target.pathname = name === "/api/launch-notify"
        ? "/v1/launch-notify"
        : "/v1/admin/" + name.slice("/admin-api/".length);
      target.search = url.search;
      const chunks = [];
      let size = 0;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > 65536) throw Error("Request too large");
        chunks.push(chunk);
      }
      const headers = new Headers();
      for (const key of ["cookie", "content-type", "origin", "x-csrf-token"])
        if (req.headers[key]) headers.set(key, req.headers[key]);
      const result = await fetch(target, {
        method: req.method,
        headers,
        redirect: "manual",
        ...(!["GET", "HEAD"].includes(req.method)
          ? { body: Buffer.concat(chunks) }
          : {}),
      });
      res.statusCode = result.status;
      for (const key of [
        "content-type",
        "cache-control",
        "retry-after",
        "x-robots-tag",
      ])
        if (result.headers.has(key))
          res.setHeader(key, result.headers.get(key));
      res.setHeader("set-cookie", result.headers.getSetCookie());
      res.end(Buffer.from(await result.arrayBuffer()));
      return;
    }
    const route = /^\/admin\/users\/[a-f0-9-]{36}$/.test(name)
      ? "/admin/user-detail"
      : name;
    const requested = path.resolve(root, "." + route);
    if (requested !== root && !requested.startsWith(root + path.sep)) {
      res.writeHead(403).end();
      return;
    }
    const options = [
      requested,
      requested + ".html",
      path.join(requested, "index.html"),
    ];
    let file;
    for (const option of options) {
      try {
        if ((await stat(option)).isFile()) {
          file = option;
          break;
        }
      } catch {}
    }
    res.statusCode = file ? 200 : 404;
    if (name === "/admin" || name.startsWith("/admin/")) {
      res.setHeader("Cache-Control", "private, no-store");
      res.setHeader("X-Robots-Tag", "noindex, nofollow");
    }
    file ||= path.join(root, "404.html");
    res.setHeader(
      "Content-Type",
      mime[path.extname(file)] || "application/octet-stream",
    );
    res.end(await readFile(file));
  } catch {
    res.writeHead(400).end("Bad request");
  }
}).listen(port, "127.0.0.1", () =>
  console.log(`Solpally website: http://127.0.0.1:${port}`),
);
