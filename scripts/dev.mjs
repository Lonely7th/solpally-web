import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { buildSite } from "./build.mjs";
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
};
const port = Number(process.env.PORT || 4317);
createServer(async (req, res) => {
  try {
    const name = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    const requested = path.resolve(root, "." + name);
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
