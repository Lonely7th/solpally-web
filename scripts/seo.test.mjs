import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
import { test } from "node:test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pageSeo, jsonLd, sitemapXml } from "./seo.mjs";
import { buildSite as build } from "./build.mjs";
const buildSite = (options = {}) => build({ ...options, configOverrides: { filingMode: false, ...options.configOverrides } });
const root = fileURLToPath(new URL("../", import.meta.url));
const read = async (f) =>
  JSON.parse(await readFile(path.join(root, f), "utf8"));
const [config, content, catalog] = await Promise.all(
  ["site.config.json", "content.json", "characters.json"].map(read),
);
const characters = catalog.items;
const seo = (locale, pathname, extra = {}) =>
  pageSeo({ config, content, characters, locale, path: pathname, ...extra });
test("localized canonicals, reciprocal language URLs and profile sharing reflect the page", () => {
  for (const locale of ["en", "zh-Hant", "ja"]) {
    const page = seo(locale, "characters/onodera-rin");
    assert.equal(page.alternates.length, 4);
    assert(
      page.alternates.some(
        (a) => a.language === locale && a.url === page.canonical,
      ),
    );
    assert(page.image.url.endsWith(".webp"));
    assert.equal(page.image.width, 512);
    assert.equal(page.twitterCard, "summary");
    const graph = page.graph["@graph"];
    assert.equal(
      graph.find((n) => n["@type"] === "BreadcrumbList").itemListElement.at(-1)
        .name,
      "小野寺凛",
    );
    assert(!JSON.stringify(graph).includes('"@type":"Person"'));
  }
  const page = seo("ja", "characters");
  assert.equal(page.canonical, "https://solpally.com/ja/characters");
  assert.equal(page.breadcrumbs.at(-1).url, page.canonical);
  assert.equal(seo("en", "").image.width, 1200);
});
test("JSON-LD safely preserves text without executable markup", () => {
  const original = { text: '</script><script>alert("x")</script>&\u2028' };
  const encoded = jsonLd(original);
  assert(!encoded.includes("<"));
  assert.deepEqual(JSON.parse(encoded), original);
  assert.equal(seo("en", "", { noindex: true }).graph, null);
  assert.equal(seo("en", "", { noindex: true }).breadcrumbs.length, 0);
});
test("XML includes language equivalents, published image URLs and honest modification dates", () => {
  const xml = sitemapXml(
    [
      {
        locale: "zh-Hant",
        path: "characters/" + characters[0].id,
        lastmod: "2026-12-04",
      },
    ],
    config,
    characters,
  );
  assert(xml.includes('xmlns:xhtml="http://www.w3.org/1999/xhtml"'));
  assert.equal((xml.match(/<xhtml:link/g) || []).length, 4);
  assert(xml.includes("<image:loc>https://solpally.com" + characters[0].image));
  assert(!xml.includes("404"));
  assert(xml.includes("<lastmod>2026-12-04</lastmod>"));
});
test("showcase new-tab cards and sitemap include only selected roles, with accurate metadata", async () => {
  const dir = path.join(root, ".checks", "seo-" + Date.now());
  await mkdir(dir, { recursive: true });
  const items = Array.from({ length: 11 }, (_, i) => ({
    ...characters[0],
    id: "sample-" + String(i).padStart(2, "0"),
    name: "Sample " + i,
  }));
  await buildSite({
    outputDir: dir,
    catalogOverride: { schemaVersion: 1, items },
    configOverrides: {
      showcaseCharacterIds: items.slice(0, 10).map((c) => c.id),
      seo: {
        googleSiteVerification: "public-google-token",
        bingSiteVerification: "public-bing-token",
      },
    },
  });
  const list = await readFile(path.join(dir, "characters.html"), "utf8");
  assert.equal(
    (list.match(/<a class="character-card"[^>]*target="_blank" rel="noopener noreferrer"/g) || []).length,
    10,
  );
  assert(!list.includes("characters/page/"));
  assert(!list.includes('rel="next" target="_blank"'));
  assert(
    list.includes(
      'name="google-site-verification" content="public-google-token"',
    ),
  );
  assert(list.includes('name="msvalidate.01" content="public-bing-token"'));
  await assert.rejects(
    readFile(path.join(dir, "characters/page/2.html"), "utf8"),
  );
  const graph = JSON.parse(
    list.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1],
  );
  assert.equal(
    graph["@graph"].find((n) => n["@type"] === "ItemList").numberOfItems,
    10,
  );
  const map = await readFile(path.join(dir, "ja/sitemap.html"), "utf8");
  assert(map.includes("/ja/characters/sample-09"));
  assert(!map.includes("/ja/characters/sample-10"));
  assert(!map.includes("/ja/characters/page/2"));
  const xml = await readFile(path.join(dir, "sitemap-1.xml"), "utf8");
  assert.equal((xml.match(/<url>/g) || []).length, 48);
  assert(!xml.includes("/404"));
  assert(!xml.includes("/admin"));
  const missing = await readFile(path.join(dir, "404.html"), "utf8");
  assert(missing.includes("noindex,follow"));
  assert(!missing.includes('rel="canonical"'));
  assert(!missing.includes("application/ld+json"));
});
