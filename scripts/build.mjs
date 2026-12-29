import { readFile, writeFile, mkdir, cp, unlink } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import QRCode from "qrcode";
import { selectShowcase, LANGUAGES } from "./catalog.mjs";
import { renderer, escape } from "./site.mjs";
import { syncCharacters } from "./sync-characters.mjs";
import { sitemapXml } from "./seo.mjs";
import { filingPage, filingDocument } from "./filing.mjs";
import { adminPage } from "./admin.mjs";
import { androidLegalPage } from "./android-legal.mjs";
import { buildCharacterImages } from "./character-images.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
const read = async (name) =>
  JSON.parse(await readFile(path.join(root, name), "utf8"));
export async function buildSite({
  outputDir = path.join(root, "dist"),
  configOverrides = {},
  catalogOverride,
  sync = false,
} = {}) {
  if (sync) await syncCharacters();
  const [stored, marketing, legal, pkg] = await Promise.all(
    ["site.config.json", "content.json", "legal.json", "characters.json"].map(
      read,
    ),
  );
  const config = { ...stored, ...configOverrides };
  if (
    config.operatorName !== legal.operator ||
    config.supportEmail !== legal.email ||
    config.siteUrl !== legal.siteUrl
  )
    throw Error("Website legal identity must match app source");
  if (
    new URL(config.siteUrl).protocol !== "https:" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.supportEmail)
  )
    throw Error("Invalid website identity");
  if (config.appStoreUrl) {
    const u = new URL(config.appStoreUrl);
    if (
      u.protocol !== "https:" ||
      u.hostname !== "apps.apple.com" ||
      u.username ||
      u.password
    )
      throw Error("Invalid Apple App Store URL");
  }
  for (const value of [config.updatedAt, legal.updatedAt])
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value)))
      throw Error("Invalid content update date");
  for (const key of ["googleSiteVerification", "bingSiteVerification"])
    if (config.seo?.[key] !== undefined && typeof config.seo[key] !== "string")
      throw Error("Invalid site verification value");
  const characters = selectShowcase(
    catalogOverride || pkg,
    config.showcaseCharacterIds,
  );
  const content = Object.fromEntries(
    LANGUAGES.map((l) => {
      if (!marketing[l] || !legal.locales[l])
        throw Error("Missing translation: " + l);
      return [l, { ...marketing[l], ...legal.locales[l] }];
    }),
  );
  const dist = path.resolve(outputDir),
    outputs = [],
    urls = [];
  await mkdir(dist, { recursive: true });
  let previous = [];
  try {
    previous = JSON.parse(
      await readFile(path.join(dist, ".generated-files.json"), "utf8"),
    );
  } catch (e) {
    if (e.code !== "ENOENT") throw e;
  }
  const put = async (file, value) => {
    const dest = path.resolve(dist, file);
    if (!dest.startsWith(dist + path.sep))
      throw Error("Invalid generated path");
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, value);
    outputs.push(file);
  };
  const publicDir = path.join(root, "public");
  await cp(publicDir, dist, { recursive: true });
  const imageSources = config.filingMode
    ? new Map()
    : await buildCharacterImages(characters, publicDir, put);
  const r = renderer(config, content, characters, legal, imageSources);
  for (const kind of ["privacy", "terms"])
    await put(`android/${kind}.html`, androidLegalPage(config, kind));
  for (const [file, title] of [
    ["admin.html", "管理员登录"],
    ["admin/overview.html", "数据概览"],
    ["admin/users.html", "用户管理"],
    ["admin/characters.html", "AI 人物管理"],
    ["admin/user-detail.html", "用户详情"],
  ])
    await put(file, adminPage(title));
  if (config.appStoreUrl)
    await put(
      "assets/app-store-qr.svg",
      await QRCode.toString(config.appStoreUrl, {
        type: "svg",
        margin: 4,
        errorCorrectionLevel: "M",
      }),
    );
  const page = async (l, p, body, meta) => {
    const file = (l === "en" ? "" : l + "/") + (p ? p + ".html" : "index.html");
    const document = ["privacy", "terms", "support"].includes(p);
    if (config.filingMode) {
      await put(file, document ? filingDocument(l, p, body, content, config) : filingPage());
      if (!document) return;
    } else {
      await put(file, r.shell(l, p, body, meta));
    }
    urls.push({
      locale: l,
      path: p,
      lastmod: ["privacy", "terms"].includes(p)
        ? legal.updatedAt
        : config.updatedAt,
    });
  };
  for (const l of LANGUAGES) {
    const t = content[l];
    await page(l, "", r.home(l));
    for (const p of ["privacy", "terms", "support"])
      await page(l, p, r.documentPage(l, p), {
        title: t[p] + " — Solpally",
        description: t[p + "Intro"].replace("{operator}", config.operatorName),
      });
    await page(l, "sitemap", r.sitemapPage(l), {
      title: t.siteMapTitle + " — Solpally",
      description: t.siteMapIntro,
    });
    await page(l, "characters", r.catalog(l), {
      title: `${t.navCharacters} — Solpally`,
      description: t.browseIntro,
    });
    for (const c of characters)
      await page(l, "characters/" + c.id, r.profile(l, c), {
        title: c.name + " — Solpally",
        description: c.introduction,
      });
  }
  const t = content.en;
  await put(
    "404.html",
    config.filingMode ? filingPage() : r.shell(
      "en",
      "",
      `<main id="main"><section class="not-found wrap"><p class="eyebrow">404</p><h1>${escape(t.notFound)}</h1><p>${escape(t.notFoundBody)}</p><a class="button secondary" href="/">${escape(t.back)}</a></section>${r.getApp("en")}</main>`,
      {
        noindex: true,
        title: t.notFound + " — Solpally",
        description: t.notFoundBody,
      },
    ),
  );
  for (let i = 0; i < urls.length; i += 1000)
    await put(
      `sitemap-${Math.floor(i / 1000) + 1}.xml`,
      sitemapXml(urls.slice(i, i + 1000), config, characters),
    );
  await put(
    "sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${Array.from({ length: Math.ceil(urls.length / 1000) }, (_, i) => `<sitemap><loc>${new URL(`/sitemap-${i + 1}.xml`, config.siteUrl).href}</loc></sitemap>`).join("")}</sitemapindex>`,
  );
  await put(
    "robots.txt",
    `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /.generated-files.json\nSitemap: ${new URL("/sitemap.xml", config.siteUrl)}\n`,
  );
  // Remove only previously recorded generated files, never arbitrary directories.
  for (const file of previous) {
    if (outputs.includes(file)) continue;
    const resolved = path.resolve(dist, file);
    if (!resolved.startsWith(dist + path.sep))
      throw Error("Invalid previous generated path");
    try {
      await unlink(resolved);
    } catch (e) {
      if (e.code !== "ENOENT") throw e;
    }
  }
  await writeFile(
    path.join(dist, ".generated-files.json"),
    JSON.stringify(outputs.toSorted()),
  );
  console.log(
    `Built ${urls.length} localized pages (${characters.length} showcased characters).`,
  );
  return { dist, characters, pages: urls.length, files: outputs };
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await buildSite({ sync: true });
