import assert from "node:assert/strict";
import { readFile, writeFile, mkdir, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { validateCatalog, selectShowcase } from "./catalog.mjs";
import { buildSite as build } from "./build.mjs";
const buildSite = (options = {}) => build({ ...options, configOverrides: { filingMode: false, ...options.configOverrides } });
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
test("the curated showcase stays fixed when the source catalog grows", () => {
  const source = fixture(1001);
  const ids = [...source.items.slice(0, 9), source.items.at(-1)].map(
    (c) => c.id,
  );
  assert.deepEqual(
    selectShowcase(source, ids).map((c) => c.id),
    ids,
  );
  assert.equal(selectShowcase(source, ids).length, 10);
  assert.throws(() => selectShowcase(source, [...ids, source.items[9].id]));
  assert.throws(() => selectShowcase(source, [ids[0], ids[0]]));
  assert.throws(() => selectShowcase(source, ["missing-role"]));
  assert.throws(() =>
    validateCatalog({
      schemaVersion: 1,
      items: [{ ...catalog.items[0], persona: "internal" }],
    }),
  );
});

test("only ten selected profiles are built, and obsolete pagination is removed", async () => {
  const dir = path.join(base, "catalog");
  const source = fixture(1001);
  const ids = source.items.slice(0, 10).map((c) => c.id);
  const r = await buildSite({
    outputDir: dir,
    catalogOverride: source,
    configOverrides: { showcaseCharacterIds: ids },
  });
  assert.equal(r.characters.length, 10);
  assert.equal(r.pages, 48);
  for (const locale of ["", "zh-Hant/", "ja/"]) {
    const listing = await read(dir, locale + "characters.html");
    assert.equal((listing.match(/class="character-card"/g) || []).length, 10);
    assert(!listing.includes('class="pagination"'));
    assert(!listing.includes('class="catalog-toolbar"'));
    assert(!listing.includes("characters/page/"));
    assert(listing.includes('class="showcase-cta"'));
    assert(listing.includes('href="#get-app"'));
    await assert.rejects(
      access(path.join(dir, locale + "characters/page/2.html")),
    );
    await assert.rejects(
      access(path.join(dir, locale + "characters/fixture-1000.html")),
    );
    const detail = await read(dir, locale + "characters/fixture-0009.html");
    assert(detail.includes(`href="/${locale}characters"`));
    const map = await read(dir, locale + "sitemap.html");
    assert(!map.includes("characters/page/"));
  }
  assert(!(await read(dir, "sitemap-1.xml")).includes("fixture-1000"));
  // Simulate a previously generated paginated release and check safe retirement.
  await mkdir(path.join(dir, "characters/page"), { recursive: true });
  await writeFile(
    path.join(dir, "characters/page/2.html"),
    "old generated page",
  );
  await writeFile(path.join(dir, "sitemap-4.xml"), "old generated shard");
  const manifest = JSON.parse(await read(dir, ".generated-files.json"));
  await writeFile(
    path.join(dir, ".generated-files.json"),
    JSON.stringify([...manifest, "characters/page/2.html", "sitemap-4.xml"]),
  );
  await writeFile(path.join(dir, "keep.txt"), "not generated");
  await buildSite({
    outputDir: dir,
    catalogOverride: fixture(1),
    configOverrides: { showcaseCharacterIds: [ids[0]] },
  });
  await assert.rejects(access(path.join(dir, "characters/page/2.html")));
  await assert.rejects(access(path.join(dir, "characters/fixture-0009.html")));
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
  for (const prefix of ["", "zh-Hant/", "ja/"]) {
    const home = await read(dir, `${prefix}index.html`);
    const privacy = await read(dir, `${prefix}privacy.html`);
    assert(home.includes('action="/api/launch-notify"'));
    assert(home.includes('type="checkbox" name="platform" value="ios"'));
    assert(home.includes('type="checkbox" name="platform" value="android"'));
    assert(home.includes(`href="/${prefix}privacy#launch-notifications"`));
    assert(privacy.includes('id="launch-notifications"'));
  }
  const url = "https://apps.apple.com/app/id6839961261";
  await buildSite({ outputDir: dir, configOverrides: { appStoreUrl: url } });
  const live = await read(dir, "ja/index.html");
  assert(live.includes(`href="${url}"`));
  assert(live.includes('data-download-state="live"'));
  assert(live.includes('type="hidden" name="platform" value="android"'));
  assert(!live.includes('name="platform" value="ios"'));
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
  const r = await buildSite({
    outputDir: dir,
    catalogOverride: fixture(0),
    configOverrides: { showcaseCharacterIds: [] },
  });
  assert.equal(r.pages, 18);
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
