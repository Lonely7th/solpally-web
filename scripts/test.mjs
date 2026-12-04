import assert from "node:assert/strict";
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { validateCatalog, paginate, pageNumbers } from "./catalog.mjs";
import { buildSite } from "./build.mjs";
import { syncCharacters } from "./sync-characters.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const catalog = JSON.parse(
  await readFile(path.join(root, "characters.json"), "utf8"),
);
const base = path.join(root, ".checks", String(Date.now()));
await mkdir(base, { recursive: true });
const fixture = (n) => ({
  schemaVersion: 1,
  items: Array.from({ length: n }, (_, i) => ({
    ...catalog.items[0],
    id: "fixture-" + String(i).padStart(4, "0"),
    name: "Fixture " + i,
  })),
});
const read = (dir, file) => readFile(path.join(dir, file), "utf8");
test("pagination is stable, ten per page and supports zero, boundaries and 1,001 roles", () => {
  for (const [n, lengths] of [
    [0, [0]],
    [1, [1]],
    [10, [10]],
    [11, [10, 1]],
    [20, [10, 10]],
  ])
    assert.deepEqual(
      paginate(fixture(n).items, 10).map((x) => x.length),
      lengths,
    );
  const roles = validateCatalog(fixture(1001));
  const pages = paginate(roles, 10);
  assert.equal(pages.length, 101);
  assert.equal(pages.at(-1).length, 1);
  assert.equal(new Set(pages.flat().map((x) => x.id)).size, 1001);
  assert.deepEqual(pageNumbers(50, 101), [1, 49, 50, 51, 101]);
  assert.throws(() => paginate([], 0));
  assert.throws(() =>
    validateCatalog({
      schemaVersion: 1,
      items: [{ ...catalog.items[0], persona: "internal" }],
    }),
  );
});
test("1,001 profiles build with bounded listing HTML, segmented sitemaps, then retired pages disappear", async () => {
  const dir = path.join(base, "catalog");
  const r = await buildSite({ outputDir: dir, catalogOverride: fixture(1001) });
  assert.equal(r.groups.length, 101);
  const listing = await read(dir, "characters.html");
  assert.equal((listing.match(/class="character-card"/g) || []).length, 10);
  assert(listing.includes('rel="next" href="/characters/page/2"'));
  assert(!listing.includes("Fixture 1000"));
  const last = await read(dir, "ja/characters/page/101.html");
  assert.equal((last.match(/class="character-card"/g) || []).length, 1);
  assert(!last.includes('rel="next"'));
  assert(last.includes('rel="prev"'));
  const detail = await read(dir, "zh-Hant/characters/fixture-1000.html");
  assert(detail.includes('href="/zh-Hant/characters/page/101"'));
  assert((await read(dir, "sitemap.xml")).includes("sitemap-4.xml"));
  await writeFile(path.join(dir, "keep.txt"), "not generated");
  await buildSite({ outputDir: dir, catalogOverride: fixture(1) });
  await assert.rejects(access(path.join(dir, "characters/page/101.html")));
  await assert.rejects(access(path.join(dir, "characters/fixture-1000.html")));
  await assert.rejects(access(path.join(dir, "sitemap-4.xml")));
  assert.equal(await read(dir, "keep.txt"), "not generated");
});
test("coming soon, live App Store links and QR, and switching back removes QR", async () => {
  const dir = path.join(base, "download");
  await buildSite({ outputDir: dir, configOverrides: { appStoreUrl: "" } });
  assert(
    (await read(dir, "index.html")).includes(
      'data-download-state="coming-soon"',
    ),
  );
  await assert.rejects(access(path.join(dir, "assets/app-store-qr.svg")));
  const url = "https://apps.apple.com/app/id6839961261";
  await buildSite({ outputDir: dir, configOverrides: { appStoreUrl: url } });
  const live = await read(dir, "ja/index.html");
  assert(live.includes(`href="${url}"`));
  assert(live.includes('data-download-state="live"'));
  assert((await read(dir, "assets/app-store-qr.svg")).includes("<svg"));
  await buildSite({ outputDir: dir, configOverrides: { appStoreUrl: "" } });
  await assert.rejects(access(path.join(dir, "assets/app-store-qr.svg")));
  await assert.rejects(
    buildSite({
      outputDir: dir,
      configOverrides: {
        appStoreUrl: "https://apps.apple.com.evil.example/app",
      },
    }),
  );
});
test("empty catalog has a real empty state and no made-up profiles", async () => {
  const dir = path.join(base, "empty");
  const r = await buildSite({ outputDir: dir, catalogOverride: fixture(0) });
  assert.equal(r.pages, 15);
  const html = await read(dir, "characters.html");
  assert(!html.includes('class="pagination"'));
  assert(!html.includes('class="character-card"'));
});
test("character sync is reproducible when app source is present; standalone Vercel snapshot needs no sibling repo", async () => {
  const app = path.resolve(root, "../luna-ai");
  try {
    await access(path.join(app, "content/characters/catalog.generated.json"));
    await syncCharacters(app, { required: true, check: true });
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  assert.equal(await syncCharacters(path.join(base, "no-app")), false);
});
