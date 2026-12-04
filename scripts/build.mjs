import { readFile, mkdir, writeFile, cp } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const read = async (name) =>
  JSON.parse(await readFile(path.join(root, name), "utf8"));
const [config, marketing, characters, legal] = await Promise.all(
  ["site.config.json", "content.json", "characters.json", "legal.json"].map(read),
);
if (config.operatorName !== legal.operator || config.supportEmail !== legal.email || config.siteUrl !== legal.siteUrl)
  throw new Error("Website legal identity must match the app legal source.");
const content = Object.fromEntries(Object.entries(marketing).map(([locale, value]) => {
  if (!legal.locales[locale]) throw new Error("Missing legal translation: " + locale);
  return [locale, { ...value, ...legal.locales[locale] }];
}));
if (
  !config.operatorName ||
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.supportEmail)
)
  throw new Error(
    "Configure the operator name and support email before building.",
  );
if (new URL(config.siteUrl).protocol !== "https:")
  throw new Error("siteUrl must use HTTPS.");
if (
  config.appStoreUrl &&
  !config.appStoreUrl.startsWith("https://apps.apple.com/")
)
  throw new Error("appStoreUrl must be an Apple App Store URL.");
const escape = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const interpolate = (value) =>
  escape(
    value
      .replaceAll("{operator}", config.operatorName)
      .replaceAll("{email}", config.supportEmail),
  );
const legalBody = (value) => interpolate(value).replace(/https:\/\/[^\s<>]+/g, (href) => `<a href="${href}" rel="noreferrer">${href}</a>`);
const lines = (value) => escape(value).replaceAll("&lt;br&gt;", "<br>");
const prefix = (locale) => (locale === "en" ? "" : "/" + locale);
const link = (locale, page = "") =>
  page ? prefix(locale) + "/" + page : prefix(locale) || "/";
const url = (locale, page = "") =>
  new URL(link(locale, page), config.siteUrl).href;
const button = (t) =>
  config.appStoreUrl
    ? `<a class="button primary" href="${escape(config.appStoreUrl)}">${escape(t.download)}</a>`
    : `<span class="button upcoming">${escape(t.available)}</span>`;
function header(locale, page, t) {
  return `<a class="skip" href="#main">${escape(t.navHow)}</a><header class="header wrap">
    <a class="brand" href="${link(locale)}"><img src="/assets/solpally-icon.png" alt="" width="42" height="42">Solpally<span class="brand-dot">.</span></a>
    <nav aria-label="Main"><a href="${link(locale)}#characters">${escape(t.navCharacters)}</a><a href="${link(locale)}#experience">${escape(t.navHow)}</a><a href="${link(locale, "support")}">${escape(t.support)}</a></nav>
    <nav class="languages" aria-label="Language">${Object.entries(content)
      .map(
        ([code, value]) =>
          `<a lang="${code}" href="${link(code, page)}" ${code === locale ? 'aria-current="true"' : ""}>${escape(value.language)}</a>`,
      )
      .join("")}</nav>
  </header>`;
}
function footer(locale, t) {
  return `<footer class="footer wrap"><div class="footer-top"><div><a class="brand" href="${link(locale)}">Solpally<span class="brand-dot">.</span></a><p>${escape(t.footer)}</p></div><nav aria-label="Footer"><a href="${link(locale, "privacy")}">${escape(t.privacy)}</a><a href="${link(locale, "terms")}">${escape(t.terms)}</a><a href="${link(locale, "support")}">${escape(t.support)}</a><a href="mailto:${escape(config.supportEmail)}">${escape(config.supportEmail)}</a></nav></div><p class="disclosure">${escape(t.disclosure)}</p><p class="copyright">© ${new Date(config.updatedAt).getUTCFullYear()} ${escape(config.operatorName)}</p></footer>`;
}
function home(locale, t) {
  return `<main id="main"><section class="hero wrap"><div class="hero-copy"><p class="eyebrow">${escape(t.eyebrow)}</p><h1>${lines(t.hero)}</h1><p class="lead">${escape(t.intro)}</p><div class="actions">${button(t)}<a class="text-link" href="#characters">${escape(t.explore)}</a></div><p class="small-note">${escape(t.aiNotice)}</p></div><div class="hero-art"><div class="art-panel"><img src="/assets/onodera-rin.webp" alt="${escape(characters[0].name)}" width="768" height="1152" fetchpriority="high"><div class="portrait-caption"><span>${escape(t.languageLabels.ja)}</span><strong>${escape(characters[0].name)}</strong></div></div><span class="art-word" aria-hidden="true">a little closer</span></div></section>
  <section class="characters wrap" id="characters"><div class="section-heading"><h2>${lines(t.characters)}</h2><p>${escape(t.characterIntro)}</p></div><div class="character-grid">${characters.map((character) => `<article class="character"><div class="character-image"><img loading="lazy" src="/assets/${character.id}.webp" alt="${escape(character.name)}" width="768" height="1152"></div><div class="character-meta"><h3 lang="${character.language}">${escape(character.name)}</h3><span>${escape(t.languageLabels[character.language])}</span></div><p lang="${character.language}">${escape(character.introduction)}</p></article>`).join("")}</div></section>
  <section class="experience" id="experience"><div class="wrap"><p class="eyebrow">Solpally</p><h2>${escape(t.howTitle)}</h2><div class="steps">${t.steps.map(([title, body]) => `<article><span class="petal" aria-hidden="true"></span><h3>${escape(title)}</h3><p>${escape(body)}</p></article>`).join("")}</div></div></section>
  <section class="details wrap"><h2>${escape(t.detailsTitle)}</h2><div>${t.details.map(([title, body]) => `<article><h3>${escape(title)}</h3><p>${escape(body)}</p></article>`).join("")}</div></section>
  <section class="closing wrap"><span class="tiny-flower" aria-hidden="true">✳</span><h2>${lines(t.closing)}</h2><p>${escape(t.closingBody)}</p>${button(t)}</section></main>`;
}
function documentPage(locale, page, t) {
  const title = t[page],
    intro = t[page + "Intro"],
    sections = t[page + "Sections"];
  const updatedAt = page === "privacy" || page === "terms" ? legal.updatedAt : config.updatedAt;
  return `<main id="main" class="document wrap"><a class="text-link" href="${link(locale)}">${escape(t.back)}</a><div class="document-heading"><p class="eyebrow">Solpally Labs</p><h1>${escape(title)}</h1><p class="lead">${interpolate(intro)}</p><p class="document-date">${escape(t.updated)}: <time datetime="${escape(updatedAt)}">${escape(updatedAt)}</time> · ${escape(t.operator)}: ${escape(config.operatorName)}</p>${page === "support" ? `<a class="button primary" href="mailto:${escape(config.supportEmail)}">${escape(t.emailUs)}</a>` : ""}</div><div class="document-body">${sections.map(([title, body]) => `<section><h2>${escape(title)}</h2><p>${legalBody(body)}</p></section>`).join("")}${page === "terms" ? `<p><a class="text-link" href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/">${escape(t.appleEula)}</a></p>` : ""}${page === "support" ? `<div class="support-links"><a href="https://apps.apple.com/account/subscriptions">${escape(t.appleSubscriptions)}</a><a href="https://reportaproblem.apple.com/">${escape(t.appleRefund)}</a></div>` : ""}</div></main>`;
}
function shell(locale, page, body, t) {
  const title = page ? `${t[page]} — Solpally` : `Solpally — ${t.title}`;
  return `<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title><meta name="description" content="${escape(page ? t[page + "Intro"].replace("{operator}", config.operatorName) : t.description)}"><link rel="canonical" href="${url(locale, page)}">${Object.keys(
    content,
  )
    .map(
      (code) =>
        `<link rel="alternate" hreflang="${code}" href="${url(code, page)}">`,
    )
    .join(
      "",
    )}<link rel="alternate" hreflang="x-default" href="${url("en", page)}"><meta property="og:type" content="website"><meta property="og:title" content="${escape(title)}"><meta property="og:description" content="${escape(t.description)}"><meta property="og:url" content="${url(locale, page)}"><meta property="og:image" content="${new URL("/assets/solpally-icon.png", config.siteUrl)}"><meta name="theme-color" content="#f7f8f4"><link rel="icon" type="image/png" href="/assets/solpally-icon.png"><link rel="stylesheet" href="/styles.css"></head><body>${header(locale, page, t)}${body}${footer(locale, t)}</body></html>`;
}
const dist = path.join(root, "dist");
await mkdir(dist, { recursive: true });
await cp(path.join(root, "public"), dist, { recursive: true });
const pages = [];
for (const [locale, t] of Object.entries(content)) {
  for (const page of ["", "privacy", "terms", "support"]) {
    const dest = path.join(
      dist,
      prefix(locale),
      page ? page + ".html" : "index.html",
    );
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(
      dest,
      shell(
        locale,
        page,
        page ? documentPage(locale, page, t) : home(locale, t),
        t,
      ),
    );
    pages.push(url(locale, page));
  }
}
const t = content.en;
await writeFile(
  path.join(dist, "404.html"),
  shell(
    "en",
    "",
    `<main id="main" class="not-found wrap"><h1>${escape(t.notFound)}</h1><p>${escape(t.notFoundBody)}</p><a class="button primary" href="/">${escape(t.back)}</a></main>`,
    t,
  ).replace("<head>", '<head><meta name="robots" content="noindex">'),
);
await writeFile(
  path.join(dist, "robots.txt"),
  `User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${new URL("/sitemap.xml", config.siteUrl)}\n`,
);
await writeFile(
  path.join(dist, "sitemap.xml"),
  `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.map((loc) => `<url><loc>${loc}</loc><lastmod>${config.updatedAt}</lastmod></url>`).join("")}</urlset>`,
);
console.log(`Built ${pages.length} localized pages and a 404 page in dist/.`);
