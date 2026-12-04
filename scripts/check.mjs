import assert from "node:assert/strict";
import { readFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import "./build.mjs";

const root = fileURLToPath(new URL("../dist/", import.meta.url));
const legal = JSON.parse(await readFile(new URL("../legal.json", import.meta.url), "utf8"));
let count = 0;
for (const locale of ["en", "zh-Hant", "ja"]) {
  for (const page of ["index", "privacy", "terms", "support"]) {
    const file = path.join(root, locale === "en" ? "" : locale, page + ".html");
    const html = await readFile(file, "utf8");
    assert(html.includes(`<html lang="${locale}">`), file);
    assert.equal((html.match(/<h1[ >]/g) || []).length, 1, file);
    assert(!/\{(?:email|operator)\}/.test(html), file);
    assert(html.includes("Solpally Labs"), file);
    if (page === "privacy" || page === "terms")
      assert(html.includes(`datetime="${legal.updatedAt}"`), file);
    if (page === "privacy") {
      for (const href of ["https://expo.dev/privacy", "https://www.apple.com/legal/privacy/", "https://vercel.com/legal/privacy-notice", "https://cdn.deepseek.com/policies/en-US/deepseek-privacy-policy.html"])
        assert(html.includes(`href="${href}"`), `Missing provider link in ${file}`);
    }
    assert(html.includes("solpally@yeah.net"), file);
    assert(!html.includes("api.solpally.com"), file);
    assert(
      !/<script\b/.test(html),
      "Static website should not add scripts or trackers.",
    );
    for (const [, value] of html.matchAll(
      /(?:href|src)="([^"#]+)(?:#[^"]*)?"/g,
    )) {
      if (!value.startsWith("/")) continue;
      const candidate = path.join(root, value);
      const possibilities = [
        candidate,
        candidate + ".html",
        path.join(candidate, "index.html"),
      ];
      let found = false;
      for (const entry of possibilities) {
        try {
          await access(entry);
          found = true;
          break;
        } catch {}
      }
      assert(found, `Missing local link ${value} in ${file}`);
    }
    count++;
  }
}
await access(path.join(root, "404.html"));
console.log(
  `Checked ${count} localized pages: language, links, assets, contact information, and API separation.`,
);
