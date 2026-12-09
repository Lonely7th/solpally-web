import assert from "node:assert/strict";
import { test } from "node:test";
import { readFile, mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildSite } from "./build.mjs";

test("Admin pages are isolated from marketing SEO and contain no credential defaults", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "solpally-admin-"));
  const result = await buildSite({ outputDir: dir, sync: false });
  for (const file of [
    "admin.html",
    "admin/overview.html",
    "admin/users.html",
    "admin/characters.html",
    "admin/user-detail.html",
  ]) {
    assert(result.files.includes(file));
    const html = await readFile(path.join(dir, file), "utf8");
    assert(html.includes('name="robots" content="noindex,nofollow"'));
    assert(html.includes('<script type="module" src="/admin.js"></script>'));
    assert(!html.includes('rel="canonical"'));
    assert(!html.includes("aiwhaler@"));
  }
  for (const file of result.files.filter((f) => f.endsWith(".xml")))
    assert(!(await readFile(path.join(dir, file), "utf8")).includes("/admin"));
  const js = await readFile(path.join(dir, "admin.js"), "utf8");
  assert(!/\.innerHTML\s*=|localStorage\.|sessionStorage\./.test(js));
  const config = JSON.parse(
    await readFile(new URL("../vercel.json", import.meta.url), "utf8"),
  );
  assert(
    config.rewrites.some(
      (r) =>
        r.source === "/admin-api/:path*" &&
        r.destination === "https://open.aibusgo.com:8467/v1/admin/:path*",
    ),
  );
  assert(
    config.rewrites.some(
      (r) =>
        r.source.startsWith("/admin/users/:id") &&
        r.destination === "/admin/user-detail",
    ),
  );
  assert(
    config.headers.some(
      (r) =>
        r.source.startsWith("/admin") &&
        r.headers.some(
          (h) => h.key === "Cache-Control" && h.value.includes("no-store"),
        ),
    ),
  );
  // API cache policy comes from the backend so versioned avatars can be cached
  // privately, while admin JSON and failures keep their no-store policy.
  assert(
    !config.headers.some(
      (rule) =>
        rule.source === "/admin:rest(.*)" &&
        rule.headers.some((h) => h.key === "Cache-Control"),
    ),
  );
});
