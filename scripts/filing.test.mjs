import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import { readFile } from "node:fs/promises";
import { buildSite } from "./build.mjs";
import { filingMessage } from "./filing.mjs";

test("filing mode replaces marketing pages, preserves localized documents and restores marketing", async () => {
  const outputDir = fileURLToPath(new URL(`../.checks/filing-${process.pid}/`, import.meta.url));
  const build = (filingMode) => buildSite({ outputDir, configOverrides: { filingMode }, sync: false });
  const read = (file) => readFile(`${outputDir}/${file}`, "utf8");
  await build(false);
  const articles = new Map();
  for (const prefix of ["", "zh-Hant/", "ja/"]) {
    for (const page of ["privacy", "terms", "support"]) {
      const file = `${prefix}${page}.html`;
      articles.set(file, (await read(file)).match(/<article[\s\S]*?<\/article>/)[0]);
    }
  }
  for (const page of ["privacy", "terms"]) {
    const file = `android/${page}.html`;
    const html = await read(file);
    assert(html.includes('lang="zh-Hans"'), file);
    assert(html.includes("腾讯云短信"), file);
    assert(html.includes("微信支付"), file);
    articles.set(file, html.match(/<article[\s\S]*?<\/article>/)[0]);
  }
  const result = await build(true);
  for (const file of result.files.filter(f => f.endsWith(".html") && !f.startsWith("admin"))) {
    const html = await read(file);
    if (/(privacy|terms|support)\.html$/.test(file)) {
      assert.equal(html.match(/<article[\s\S]*?<\/article>/)[0], articles.get(file), file);
      assert(html.includes("solpally@yeah.net"), file);
      assert(!html.includes("data-download-state"), file);
      assert(!html.includes('/characters'), file);
      assert(!html.includes('id="get-app"'), file);
    } else {
      assert(html.includes(`<h1>${filingMessage}</h1>`), file);
      assert(!/<(?:img|nav|footer|script)\b/.test(html), file);
      assert(!html.includes('href="/characters'), file);
    }
  }
  const sitemap = await read("sitemap-1.xml");
  assert(!sitemap.includes("characters"));
  assert(sitemap.includes("/privacy"));
  assert.equal(result.pages, 9);
  await build(false);
  assert((await read("index.html")).includes('class="hero wrap"'));
});
