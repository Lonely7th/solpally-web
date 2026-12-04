import { listPath, pageNumbers } from "./catalog.mjs";
import { pageSeo, jsonLd } from "./seo.mjs";
export const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function renderer(config, content, characters, legal) {
  const locales = Object.keys(content),
    prefix = (l) => (l === "en" ? "" : "/" + l);
  const link = (l, p = "") => (p ? prefix(l) + "/" + p : prefix(l) || "/");
  const format = (s, values) =>
    Object.entries(values).reduce(
      (s, [k, v]) => s.replaceAll("{" + k + "}", v),
      s,
    );
  const lines = (s) => escape(s).replaceAll("&lt;br&gt;", "<br>");
  const interpolate = (s) =>
    format(s, { operator: config.operatorName, email: config.supportEmail });
  const count = (t) =>
    format(t.countLabel, {
      count: new Intl.NumberFormat("en").format(characters.length),
    });
  const featured = (config.featuredCharacterIds || [])
    .map((id) => characters.find((c) => c.id === id))
    .filter(Boolean);
  const selection = featured.length ? featured : characters.slice(0, 6);
  const cta = (t, primary = false, label) =>
    `<a class="button ${primary ? "primary" : "secondary"}" href="${escape(config.appStoreUrl || "#get-app")}">${escape(label || (config.appStoreUrl ? t.download : t.getApp))}<span aria-hidden="true">↗</span></a>`;
  const characterHref = (l, c) => link(l, "characters/" + c.id);
  function card(l, c, priority = false, summary = false) {
    const t = content[l];
    return `<a class="character-card" href="${characterHref(l, c)}" ${summary ? 'target="_blank" rel="noopener noreferrer"' : ""} aria-label="${escape(format(t.detailsLink, { name: c.name }) + (summary ? " (" + t.newTab + ")" : ""))}"><img src="${escape(c.image)}" alt="${escape(c.name)}" width="768" height="1152" ${priority ? 'fetchpriority="high"' : 'loading="lazy"'}><div class="pin-meta"><strong lang="${c.language}">${escape(c.name)}</strong><span>${escape(t.languageLabels[c.language])}</span>${summary ? `<p class="pin-description" lang="${c.language}">${escape(c.introduction)}</p>` : ""}</div></a>`;
  }
  function header(l, p) {
    const t = content[l];
    const nav = `<a href="${link(l)}" ${!p ? 'aria-current="page"' : ""}>${escape(t.home)}</a><a href="${link(l, "characters")}" ${p.startsWith("characters") ? 'aria-current="page"' : ""}>${escape(t.navCharacters)}</a><a href="${link(l)}#experience">${escape(t.navHow)}</a><a href="${link(l, "support")}" ${p === "support" ? 'aria-current="page"' : ""}>${escape(t.support)}</a>`;
    return `<a class="skip" href="#main">${escape(t.skip)}</a><header class="header"><div class="nav-wrap"><a class="brand" href="${link(l)}"><img src="/assets/solpally-icon.png" alt="" width="42" height="42">Solpally</a><nav class="desktop-nav" aria-label="${escape(t.menu)}">${nav}</nav><div class="nav-actions"><nav class="languages" aria-label="Language">${locales.map((code) => `<a lang="${code}" href="${link(code, p)}" ${code === l ? 'aria-current="true"' : ""}>${escape(content[code].language)}</a>`).join("")}</nav>${cta(t, true)}</div><details class="mobile-nav"><summary>${escape(t.menu)}<span aria-hidden="true">＋</span></summary><nav aria-label="${escape(t.menu)}">${nav}</nav></details></div></header>`;
  }
  function footer(l) {
    const t = content[l];
    return `<footer class="footer wrap"><div class="footer-top"><a class="brand" href="${link(l)}">Solpally</a><p>${escape(t.footer)}</p><nav aria-label="Footer"><a href="${link(l, "characters")}">${escape(t.navCharacters)}</a><a href="${link(l, "privacy")}">${escape(t.privacy)}</a><a href="${link(l, "terms")}">${escape(t.terms)}</a><a href="${link(l, "support")}">${escape(t.support)}</a><a href="${link(l, "sitemap")}">${escape(t.siteMapTitle)}</a><a href="mailto:${escape(config.supportEmail)}">${escape(config.supportEmail)}</a></nav></div><p class="disclosure">${escape(t.disclosure)}</p><small>© ${new Date(config.updatedAt).getUTCFullYear()} ${escape(config.operatorName)}</small></footer>`;
  }
  function getApp(l) {
    const t = content[l];
    return `<section class="get-app wrap" id="get-app" data-download-state="${config.appStoreUrl ? "live" : "coming-soon"}"><div class="download-panel"><img class="download-art" src="/assets/moonlight.webp" alt="" width="1536" height="660" loading="lazy"><div class="download-copy"><p class="eyebrow">Solpally · iPhone</p><h2>${lines(t.getTitle)}</h2><p>${escape(config.appStoreUrl ? t.live : t.pending)}</p>${config.appStoreUrl ? cta(t, true) : `<p class="status"><span aria-hidden="true"></span>${escape(t.available)}</p>`}<p class="small-note">${escape(t.platform)}</p>${config.appStoreUrl ? `<figure class="qr"><img src="/assets/app-store-qr.svg" alt="${escape(t.scan)}" width="152" height="152"><figcaption>${escape(t.scan)}</figcaption></figure>` : ""}</div></div></section>`;
  }
  function home(l) {
    const t = content[l],
      hero = selection.slice(0, 3),
      person = characters.find((c) => c.language === l) || characters[0],
      depth = characters.find((c) => c.id === "onodera-rin") || characters[0];
    return `<main id="main"><section class="hero wrap"><div class="hero-copy"><p class="eyebrow">${escape(t.eyebrow)}</p><h1>${lines(t.hero)}</h1><p class="lead">${escape(t.intro)}</p><div class="actions">${cta(t)}<a class="text-link" href="${link(l, "characters")}">${escape(t.explore)} <span aria-hidden="true">→</span></a></div><p class="small-note">${escape(t.aiNotice)}</p></div><div class="hero-pins">${hero.map((c, i) => `<div class="hero-pin pin-${i}">${card(l, c, i === 0)}</div>`).join("")}${!hero.length ? '<img src="/assets/brand-moon.webp" alt="" width="512" height="512">' : ""}</div></section>
 <section class="feature wrap" id="privacy"><div class="conversation-sample"><p class="sample-label">${escape(t.exampleNote)}</p><blockquote class="bubble user">${escape(t.privacyQuote)}</blockquote>${person ? `<div class="sample-person"><img src="${escape(person.avatar)}" alt="" width="40" height="40"><span lang="${person.language}">${escape(person.name)}</span></div>` : ""}<blockquote class="bubble friend">${escape(t.privacyReply)}</blockquote><span class="sample-end" aria-hidden="true">•••</span></div><div class="feature-copy"><p class="eyebrow">01 / Solpally</p><h2>${escape(t.privacyTitle)}</h2><p>${escape(t.privacyBody)}</p><a class="text-link" href="${link(l, "privacy")}">${escape(t.privacyLink)} →</a><p class="small-note">${escape(t.privacyNote)}</p></div></section>
 <section class="feature reverse wrap" id="experience"><div class="one-visual">${person ? `<img src="${escape(person.image)}" alt="${escape(person.name)}" width="768" height="1152" loading="lazy"><span class="one-name" lang="${person.language}">${escape(person.name)}</span>` : ""}<span class="one-number" aria-hidden="true">1:1</span></div><div class="feature-copy"><p class="eyebrow">02 / Solpally</p><h2>${lines(t.oneTitle)}</h2><p>${escape(t.oneBody)}</p><p class="small-note">${escape(t.oneNote)}</p>${cta(t)}</div></section>
 <section class="characters-section wrap" id="characters"><div class="section-heading"><div><p class="eyebrow">03 / Solpally</p><h2>${lines(t.characters)}</h2></div><div><p>${escape(t.characterIntro)}</p><a class="text-link" href="${link(l, "characters")}">${escape(t.allCharacters)} →</a></div></div><div class="character-grid home-grid">${selection.map((c) => card(l, c)).join("")}</div><div class="catalog-summary"><strong>${escape(count(t))}</strong><p>${escape(characters.length < config.characterTarget ? t.growth : t.characterIntro)}</p></div></section>
 <section class="feature depth wrap"><div class="depth-visual">${
   depth
     ? `<a href="${characterHref(l, depth)}" class="depth-portrait"><img src="${escape(depth.image)}" alt="${escape(depth.name)}" width="768" height="1152" loading="lazy"><span lang="${depth.language}">${escape(depth.name)}</span></a><div class="personality-note"><span>${escape(t.exampleLabel)}</span><p lang="${depth.language}">${escape(
         Array.from(
           depth.sections.find((s) => s.id === "core")?.body ||
             depth.introduction,
         )
           .slice(0, 220)
           .join(""),
       )}</p></div>`
     : ""
 }</div><div class="feature-copy"><p class="eyebrow">04 / Solpally</p><h2>${lines(t.depthTitle)}</h2><p>${escape(t.depthBody)}</p>${depth ? `<a class="text-link" href="${characterHref(l, depth)}">${escape(t.depthLink)} →</a>` : ""}</div></section>${getApp(l)}</main>`;
  }
  function pagination(l, page, total) {
    const t = content[l];
    if (total <= 1) return "";
    let last = 0;
    return `<nav class="pagination" aria-label="${escape(t.pagination)}">${page > 1 ? `<a rel="prev" href="${link(l, listPath(page - 1))}">${escape(t.previous)}</a>` : `<span aria-disabled="true">${escape(t.previous)}</span>`}${pageNumbers(
      page,
      total,
    )
      .map((n) => {
        const gap = n - last > 1 ? '<span aria-hidden="true">…</span>' : "";
        last = n;
        return (
          gap +
          (n === page
            ? `<span aria-current="page">${n}</span>`
            : `<a href="${link(l, listPath(n))}" aria-label="${escape(format(t.pageLabel, { page: n, pages: total }))}">${n}</a>`)
        );
      })
      .join(
        "",
      )}${page < total ? `<a rel="next" href="${link(l, listPath(page + 1))}">${escape(t.next)}</a>` : `<span aria-disabled="true">${escape(t.next)}</span>`}</nav>`;
  }
  function catalog(l, items, page, total) {
    const t = content[l];
    return `<main id="main"><section class="catalog wrap"><div class="catalog-heading"><p class="eyebrow">Solpally</p><h1>${lines(t.browseTitle)}</h1><p class="lead">${escape(t.browseIntro)}</p></div><div class="catalog-toolbar"><strong>${escape(format(t.countTotal, { count: characters.length }))}</strong><span>${escape(format(t.pageLabel, { page, pages: total }))}</span></div><div class="character-grid catalog-grid" data-page-size="${config.charactersPerPage}" data-page="${page}">${items.map((c, i) => card(l, c, i < 2, true)).join("") || `<p>${escape(t.empty)}</p>`}</div>${pagination(l, page, total)}<p class="small-note catalog-note">${escape(t.catalogNote)}</p><p class="small-note">${escape(t.nativeNote)}</p></section>${getApp(l)}</main>`;
  }
  function profile(l, c, index) {
    const t = content[l],
      back = listPath(Math.floor(index / config.charactersPerPage) + 1);
    return `<main id="main"><section class="profile wrap"><a class="text-link back-link" href="${link(l, back)}">← ${escape(t.backCatalog)}</a><div class="profile-layout"><div class="profile-image"><img src="${escape(c.image)}" alt="${escape(c.name)}" width="768" height="1152" fetchpriority="high"></div><div class="profile-copy"><p class="eyebrow">Solpally · ${escape(t.profileTitle)}</p><h1 lang="${c.language}">${escape(c.name)}</h1><p class="identity" lang="${c.language}">${c.age ? escape(c.language === "ja" ? c.age + "歳" : c.language === "zh-Hant" ? c.age + " 歲" : c.age + " years old") : ""}${c.occupation ? " · " + escape(c.occupation) : ""}</p><span class="language-pill">${escape(t.defaultLanguage)} · ${escape(t.languageLabels[c.language])}</span><p class="profile-intro" lang="${c.language}">${escape(c.introduction)}</p>${cta(t, false, t.profileDownload)}<p class="small-note">${escape(t.catalogNote)}</p></div></div><div class="biography" lang="${c.language}">${c.sections
      .map(
        (s) =>
          `<section id="${escape(s.id)}"><h2>${escape(s.title)}</h2>${s.body
            .split(/\n\s*\n/)
            .map((p) => `<p>${escape(p)}</p>`)
            .join("")}</section>`,
      )
      .join("")}</div></section>${getApp(l)}</main>`;
  }
  function legalBody(value) {
    const text = interpolate(value);
    let html = "",
      start = 0;
    for (const m of text.matchAll(/https:\/\/[^\s<>"']+/g)) {
      html += escape(text.slice(start, m.index));
      html += `<a href="${escape(m[0])}" rel="noreferrer">${escape(m[0])}</a>`;
      start = m.index + m[0].length;
    }
    return html + escape(text.slice(start));
  }
  function documentPage(l, p) {
    const t = content[l],
      date = p === "support" ? config.updatedAt : legal.updatedAt;
    return `<main id="main"><article class="document wrap"><a class="text-link" href="${link(l)}">← ${escape(t.back)}</a><header class="document-heading"><p class="eyebrow">Solpally Labs</p><h1>${escape(t[p])}</h1><p class="lead">${escape(interpolate(t[p + "Intro"]))}</p><p class="small-note">${escape(t.updated)}: <time datetime="${escape(date)}">${escape(date)}</time> · ${escape(t.operator)}: ${escape(config.operatorName)}</p>${p === "support" ? `<a class="button secondary" href="mailto:${escape(config.supportEmail)}">${escape(t.emailUs)} ↗</a>` : ""}</header><div class="document-body">${t[p + "Sections"].map(([title, body]) => `<section><h2>${escape(title)}</h2><p>${legalBody(body)}</p></section>`).join("")}${p === "terms" ? `<p><a class="text-link" href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/">${escape(t.appleEula)}</a></p>` : ""}${p === "support" ? `<div class="support-links"><a href="https://apps.apple.com/account/subscriptions">${escape(t.appleSubscriptions)}</a><a href="https://reportaproblem.apple.com/">${escape(t.appleRefund)}</a></div>` : ""}</div></article>${getApp(l)}</main>`;
  }
  function sitemapPage(l, totalPages) {
    const t = content[l];
    return `<main id="main"><article class="document wrap"><p class="eyebrow">Solpally</p><h1>${escape(t.siteMapTitle)}</h1><p class="lead">${escape(t.siteMapIntro)}</p><div class="document-body"><section><h2>${escape(t.siteMapPages)}</h2><ul class="sitemap-links">${[
      ["", t.home],
      ["characters", t.navCharacters],
      ["support", t.support],
      ["privacy", t.privacy],
      ["terms", t.terms],
    ]
      .map(
        ([p, name]) => `<li><a href="${link(l, p)}">${escape(name)}</a></li>`,
      )
      .join(
        "",
      )}</ul></section><section><h2>${escape(t.siteMapPagination)}</h2><ul class="sitemap-links">${Array.from({ length: totalPages }, (_, i) => `<li><a href="${link(l, listPath(i + 1))}">${escape(format(t.pageNumber, { page: i + 1 }))}</a></li>`).join("")}</ul></section><section><h2>${escape(t.siteMapCharacters)}</h2><ul class="sitemap-links">${characters.map((c) => `<li><a lang="${c.language}" href="${characterHref(l, c)}" target="_blank" rel="noopener noreferrer" aria-label="${escape(c.name + " (" + t.newTab + ")")}">${escape(c.name)}</a></li>`).join("")}</ul></section></div></article>${getApp(l)}</main>`;
  }
  function shell(l, p, body, { title, description, noindex = false } = {}) {
    const t = content[l],
      seo = pageSeo({
        config,
        content,
        characters,
        locale: l,
        path: p,
        title,
        description,
        noindex,
      });
    const verification = [
      ["google-site-verification", config.seo?.googleSiteVerification],
      ["msvalidate.01", config.seo?.bingSiteVerification],
    ]
      .filter(([, value]) => value)
      .map(
        ([name, value]) => `<meta name="${name}" content="${escape(value)}">`,
      )
      .join("");
    const breadcrumb = seo.breadcrumbs.length
      ? `<nav class="breadcrumbs wrap" aria-label="${escape(t.breadcrumbs)}"><ol>${seo.breadcrumbs.map((b, i) => `<li>${i === seo.breadcrumbs.length - 1 ? `<span aria-current="page">${escape(b.name)}</span>` : `<a href="${escape(b.url)}">${escape(b.name)}</a>`}</li>`).join("")}</ol></nav>`
      : "";
    const canonicals = noindex
      ? ""
      : `<link rel="canonical" href="${escape(seo.canonical)}">${seo.alternates.map((a) => `<link rel="alternate" hreflang="${a.language}" href="${escape(a.url)}">`).join("")}`;
    return `<!doctype html><html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(seo.title)}</title><meta name="description" content="${escape(seo.description)}"><meta name="robots" content="${noindex ? "noindex,follow" : "index,follow,max-image-preview:large"}">${canonicals}${verification}<meta property="og:type" content="website"><meta property="og:site_name" content="Solpally"><meta property="og:title" content="${escape(seo.title)}"><meta property="og:description" content="${escape(seo.description)}">${noindex ? "" : `<meta property="og:url" content="${escape(seo.canonical)}">`}<meta property="og:locale" content="${seo.ogLocale}">${locales
      .filter((code) => code !== l)
      .map(
        (code) =>
          `<meta property="og:locale:alternate" content="${{ en: "en_US", "zh-Hant": "zh_TW", ja: "ja_JP" }[code]}">`,
      )
      .join(
        "",
      )}<meta property="og:image" content="${escape(seo.image.url)}"><meta property="og:image:width" content="${seo.image.width}"><meta property="og:image:height" content="${seo.image.height}"><meta property="og:image:alt" content="${escape(seo.image.alt)}"><meta name="twitter:card" content="${seo.twitterCard}"><meta name="twitter:title" content="${escape(seo.title)}"><meta name="twitter:description" content="${escape(seo.description)}"><meta name="twitter:image" content="${escape(seo.image.url)}"><meta name="twitter:image:alt" content="${escape(seo.image.alt)}"><meta name="theme-color" content="#fbfbf9"><link rel="icon" href="/assets/solpally-icon.png" sizes="128x128" type="image/png"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png" sizes="180x180"><link rel="stylesheet" href="/styles.css">${seo.graph ? `<script type="application/ld+json">${jsonLd(seo.graph)}</script>` : ""}</head><body>${header(l, p)}${breadcrumb}${body}${footer(l)}</body></html>`;
  }
  return {
    home,
    catalog,
    profile,
    documentPage,
    shell,
    link,
    getApp,
    sitemapPage,
  };
}
