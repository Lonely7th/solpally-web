import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSite } from "./build.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const result = await buildSite({ sync: true });
const legal = JSON.parse(await readFile(path.join(root, "legal.json"), "utf8"));
const config = JSON.parse(
  await readFile(path.join(root, "site.config.json"), "utf8"),
);
const cache = new Map();
async function resolve(href) {
  const url = new URL(href, "https://solpally.com");
  if (url.origin !== "https://solpally.com") return null;
  const name = decodeURIComponent(url.pathname),
    base = path.resolve(result.dist, "." + name);
  assert(base === result.dist || base.startsWith(result.dist + path.sep));
  for (const candidate of [
    base,
    base + ".html",
    path.join(base, "index.html"),
  ]) {
    try {
      const text = await readFile(candidate, "utf8");
      return {
        file: candidate,
        text,
        hash: decodeURIComponent(url.hash.slice(1)),
      };
    } catch (e) {
      if (!["ENOENT", "EISDIR", "EPERM"].includes(e.code)) throw e;
    }
  }
  throw Error("Missing internal link: " + href);
}
let count = 0;
for (const file of result.files.filter((f) => f.endsWith(".html"))) {
  const html = await readFile(path.join(result.dist, file), "utf8");
  if (file === "admin.html" || file.startsWith("admin/")) {
    assert(html.includes('name="robots" content="noindex,nofollow"'));
    assert(html.includes('<script type="module" src="/admin.js"></script>'));
    assert(!html.includes('rel="canonical"'));
    continue;
  }
  assert.equal((html.match(/<h1[ >]/g) || []).length, 1, file);
  const androidLegal = file === "android/privacy.html" || file === "android/terms.html";
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
  const reservationScripts = scripts.filter(([, attrs, body]) =>
    attrs.trim() === 'src="/launch-notify.js" defer' && body === "",
  );
  assert.equal(reservationScripts.length, androidLegal ? 0 : 1, file);
  const structuredData = scripts.filter((script) => !reservationScripts.includes(script));
  for (const [, attrs, body] of structuredData) {
    assert.equal(
      attrs.trim(),
      'type="application/ld+json"',
      "Unexpected public script",
    );
    assert(JSON.parse(body)["@graph"]);
  }
  const noindex = file === "404.html";
  assert.equal(structuredData.length, noindex || androidLegal ? 0 : 1, file);
  assert.equal(
    (html.match(/rel="canonical"/g) || []).length,
    noindex ? 0 : 1,
    file,
  );
  if (androidLegal) {
    assert(html.includes('<html lang="zh-Hans">'), file);
  } else if (!noindex) {
    assert(html.includes('name="twitter:card"'));
    assert.equal((html.match(/rel="alternate" hreflang=/g) || []).length, 4);
  }
  assert(!/\{(?:email|operator|count|page|pages)\}/.test(html), file);
  assert(
    html.includes("solpally@yeah.net") && html.includes("Solpally Labs"),
    file,
  );
  assert(
    !html.includes("api.solpally.com") && !html.includes("open.aibusgo.com"),
    file,
  );
  if (!androidLegal) {
    assert(
      html.includes(
        `data-download-state="${config.appStoreUrl ? "live" : "coming-soon"}"`,
      ),
      file,
    );
  }
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(ids.length, new Set(ids).size, "Duplicate ID: " + file);
  if (!androidLegal && file.endsWith("privacy.html")) {
    assert(html.includes(`datetime="${legal.updatedAt}"`));
    for (const provider of [
      "https://expo.dev/privacy",
      "https://www.apple.com/legal/privacy/",
      "https://vercel.com/legal/privacy-notice",
      "https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html",
    ])
      assert(html.includes(`href="${provider}"`));
  }
  if (!androidLegal && file.endsWith("terms.html"))
    assert(html.includes(`datetime="${legal.updatedAt}"`));
  const links = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((m) => m[1]);
  for (const [, srcset] of html.matchAll(/\bsrcset="([^"]+)"/g))
    links.push(...srcset.split(",").map((candidate) => candidate.trim().split(/\s+/)[0]));
  for (const link of links) {
    const href = link.replaceAll("&amp;", "&");
    if (
      !href.startsWith("/") &&
      !href.startsWith("#") &&
      !href.startsWith("https://solpally.com/")
    )
      continue;
    const full = href.startsWith("#")
      ? "https://solpally.com/" + file.replace(/(?:index)?\.html$/, "") + href
      : href;
    // Local anchors are resolved against this exact document, not a guessed clean URL.
    const key = href.startsWith("#") ? file + href : full;
    if (cache.has(key)) continue;
    if (href.startsWith("#"))
      assert(ids.includes(href.slice(1)), "Missing anchor " + file + href);
    else {
      const resolved = await resolve(full);
      if (resolved?.hash)
        assert(
          resolved.text.includes(`id="${resolved.hash}"`),
          "Missing linked anchor " + href,
        );
    }
    cache.set(key, true);
  }
  count++;
}
for (const c of result.characters) {
  for (const locale of ["en", "zh-Hant", "ja"]) {
    const file = path.join(
      result.dist,
      locale === "en" ? "" : locale,
      "characters",
      c.id + ".html",
    );
    const html = await readFile(file, "utf8");
    assert(html.includes(`<h1 lang="${c.language}">`), "Native name language");
    assert(
      html.includes(`class="biography" lang="${c.language}"`),
      "Native biography language",
    );
  }
  for (const img of [c.image, c.avatar])
    await access(path.join(result.dist, img));
}
console.log(
  `Checked ${count} HTML pages: internal links and anchors, language, native profiles, legal source, download state, assets, metadata and no API calls.`,
);
