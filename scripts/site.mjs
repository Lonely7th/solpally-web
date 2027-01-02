import { pageSeo, jsonLd } from "./seo.mjs";
import { languageChoiceUrl, localePath as link } from "./language-routing.mjs";

const socialPlatforms = [
  ["youtube", "YouTube"],
  ["instagram", "Instagram"],
  ["x", "X (Twitter)"],
  ["douyin", "Douyin (抖音)"],
  ["kuaishou", "Kuaishou (快手)"],
];

const portraitSizes = {
  hero: "(max-width: 430px) calc(53vw - 21px), (max-width: 700px) calc(53vw - 25px), (max-width: 1344px) calc(26.5vw - 29px), 323px",
  catalog: "(max-width: 360px) calc(100vw - 40px), (max-width: 700px) calc(50vw - 24px), (max-width: 980px) calc(33.33vw - 35px), (max-width: 1180px) calc(25vw - 29px), (max-width: 1344px) calc(20vw - 26px), 244px",
  profile: "(max-width: 430px) calc(100vw - 40px), (max-width: 700px) calc(100vw - 48px), (max-width: 980px) calc(50vw - 58px), (max-width: 1344px) calc(50vw - 72px), 600px",
  feature: "(max-width: 700px) 90vw, 40vw",
};

export const escape = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
export function renderer(config, content, characters, legal, imageSources) {
  const locales = Object.keys(content);
  const format = (s, values) =>
    Object.entries(values).reduce(
      (s, [k, v]) => s.replaceAll("{" + k + "}", v),
      s,
    );
  const lines = (s) => escape(s).replaceAll("&lt;br&gt;", "<br>");
  const interpolate = (s) =>
    format(s, { operator: config.operatorName, email: config.supportEmail });
  const featured = (config.featuredCharacterIds || [])
    .map((id) => characters.find((c) => c.id === id))
    .filter(Boolean);
  const selection = featured.length ? featured : characters.slice(0, 6);
  const cta = (t, primary = false, label) =>
    `<a class="button ${primary ? "primary" : "secondary"}" href="${escape(config.appStoreUrl || "#get-app")}">${escape(config.appStoreUrl ? (label || t.download) : t.reservation.button)}<span aria-hidden="true">↗</span></a>`;
  const characterHref = (l, c) => link(l, "characters/" + c.id);
  function responsiveImage(url, alt, width, height, sizes, priority = false) {
    const srcset = imageSources.get(url);
    const responsive = srcset ? ` srcset="${escape(srcset)}" sizes="${priority ? "" : "auto, "}${sizes}"` : "";
    return `<img src="${escape(url)}"${responsive} alt="${escape(alt)}" width="${width}" height="${height}" ${priority ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`;
  }
  function portrait(c, sizes, priority = false) {
    return responsiveImage(c.image, c.name, 768, 1152, sizes, priority);
  }
  function card(l, c, sizes, priority = false, summary = false) {
    const t = content[l];
    return `<a class="character-card" href="${characterHref(l, c)}" ${summary ? 'target="_blank" rel="noopener noreferrer"' : ""} aria-label="${escape(format(t.detailsLink, { name: c.name }) + (summary ? " (" + t.newTab + ")" : ""))}">${portrait(c, sizes, priority)}<div class="pin-meta"><strong lang="${c.language}">${escape(c.name)}</strong><span>${escape(t.languageLabels[c.language])}</span>${summary ? `<p class="pin-description" lang="${c.language}">${escape(c.introduction)}</p>` : ""}</div></a>`;
  }
  function socialLinks(l, placement) {
    const t = content[l];
    const links = socialPlatforms.map(([id, name]) => {
      const label = `${name} (${t.newTab})`;
      return `<a href="${escape(config.socialLinks[id])}" target="_blank" rel="noopener noreferrer" aria-label="${escape(label)}" title="${escape(name)}"><span class="social-icon"><img src="/assets/social/${id}.svg" alt="" width="18" height="18"></span></a>`;
    });
    return `<nav class="social-links social-links-${placement}" aria-label="${escape(t.socialMedia)}">${links.join("")}</nav>`;
  }
  function languageMenu(l, p) {
    const t = content[l];
    const choices = locales.map((code) =>
      `<a lang="${code}" rel="nofollow" href="${escape(languageChoiceUrl(code, p))}"${code === l ? ' aria-current="true"' : ""}>${escape(content[code].language)}</a>`,
    );
    return `<details class="language-menu" name="header-menu"><summary aria-label="${escape(`${t.languageMenu} (${t.language})`)}">${escape(t.language)}</summary><nav class="language-options" aria-label="${escape(t.languageMenu)}">${choices.join("")}</nav></details>`;
  }
  function header(l, p) {
    const t = content[l];
    const nav = `<a href="${link(l)}" ${!p ? 'aria-current="page"' : ""}>${escape(t.home)}</a><a href="${link(l, "characters")}" ${p.startsWith("characters") ? 'aria-current="page"' : ""}>${escape(t.navCharacters)}</a><a href="${link(l)}#experience">${escape(t.navHow)}</a><a href="${link(l, "support")}" ${p === "support" ? 'aria-current="page"' : ""}>${escape(t.support)}</a>`;
    return `<a class="skip" href="#main">${escape(t.skip)}</a><header class="header"><div class="nav-wrap"><a class="brand" href="${link(l)}"><img src="/assets/solpally-logo-128.png" alt="" width="42" height="42">Solpally</a><nav class="desktop-nav" aria-label="${escape(t.menu)}">${nav}</nav><div class="nav-actions">${socialLinks(l, "desktop")}${languageMenu(l, p)}</div><div class="mobile-header">${socialLinks(l, "mobile")}<details class="mobile-nav" name="header-menu"><summary aria-label="${escape(t.menu)}"><span aria-hidden="true"></span></summary><nav aria-label="${escape(t.menu)}">${nav}</nav></details></div></div></header>`;
  }
  function footer(l) {
    const t = content[l];
    return `<footer class="footer wrap"><div class="footer-top"><div class="footer-brand"><a class="brand" href="${link(l)}">Solpally</a><p>${escape(t.footer)}</p>${socialLinks(l, "footer")}</div><nav class="footer-links" aria-label="Footer"><a href="${link(l, "characters")}">${escape(t.navCharacters)}</a><a href="${link(l, "privacy")}">${escape(t.privacy)}</a><a href="${link(l, "terms")}">${escape(t.terms)}</a><a href="${link(l, "support")}">${escape(t.support)}</a><a href="${link(l, "sitemap")}">${escape(t.siteMapTitle)}</a><a href="mailto:${escape(config.supportEmail)}">${escape(config.supportEmail)}</a></nav></div><p class="disclosure">${escape(t.disclosure)}</p><small>© ${new Date(config.updatedAt).getUTCFullYear()} ${escape(config.operatorName)}</small></footer>`;
  }
  function reservationForm(l) {
    const t = content[l].reservation;
    const messages = ["sending", "success", "limited", "invalid", "error"]
      .map((key) => `data-${key}="${escape(t[key])}"`).join(" ");
    return `<form class="launch-form" method="post" action="/api/launch-notify" data-launch-notify data-platform-missing="${escape(t.platformMissing)}" ${messages}>
      ${config.appStoreUrl
        ? '<input type="hidden" name="platform" value="android">'
        : `<fieldset class="launch-platforms">
          <legend>${escape(t.platform)}</legend>
          <div class="launch-platform-options">
            <label class="launch-platform-option"><span>iOS</span><input type="checkbox" name="platform" value="ios"></label>
            <label class="launch-platform-option"><span>Android</span><input type="checkbox" name="platform" value="android"></label>
          </div>
        </fieldset>`}
      <label for="launch-email">${escape(t.email)}</label>
      <input id="launch-email" name="email" type="email" autocomplete="email" maxlength="254" aria-describedby="launch-purpose" required>
      <p id="launch-purpose">${escape(t.purpose)} <a href="${link(l, "privacy")}#launch-notifications">${escape(content[l].privacy)}</a></p>
      <button class="button primary" type="submit" disabled>${escape(config.appStoreUrl ? t.androidButton : t.button)}</button>
      <p role="status" aria-live="polite"></p>
      <noscript><p>${escape(t.noscript)}</p></noscript>
    </form>`;
  }
  function reservationPrivacy(l) {
    const t = content[l].reservation;
    const email = escape(config.supportEmail);
    return `<section id="launch-notifications"><h2>${escape(t.privacyTitle)}</h2><p>${escape(t.privacyBody)} <a href="mailto:${email}">${email}</a></p></section>`;
  }
  function getApp(l) {
    const t = content[l];
    return `<section class="get-app wrap" id="get-app" data-download-state="${config.appStoreUrl ? "live" : "coming-soon"}"><div class="download-panel"><img class="download-art" src="/assets/launch-sunlight-640.webp" srcset="/assets/launch-sunlight-640.webp 640w, /assets/launch-sunlight-1254.webp 1254w" sizes="auto, (max-width: 900px) 100vw, (max-width: 1344px) 50vw, 632px" alt="" width="640" height="640" loading="lazy" decoding="async"><div class="download-copy"><p class="eyebrow">Solpally · iOS / Android</p><h2>${lines(t.getTitle)}</h2><p>${escape(config.appStoreUrl ? t.live : t.reservation.pending)}</p>${config.appStoreUrl ? cta(t, true) : ""}${reservationForm(l)}${config.appStoreUrl ? `<figure class="qr"><img src="/assets/app-store-qr.svg" alt="${escape(t.scan)}" width="152" height="152"><figcaption>${escape(t.scan)}</figcaption></figure>` : ""}</div></div></section>`;
  }
  function home(l) {
    const t = content[l],
      hero = selection.slice(0, 3),
      person = characters.find((c) => c.language === l) || characters[0],
      depth = characters.find((c) => c.id === "onodera-rin") || characters[0];
    return `<main id="main"><section class="hero wrap"><div class="hero-copy"><p class="eyebrow">${escape(t.eyebrow)}</p><h1>${lines(t.hero)}</h1><p class="lead">${escape(t.intro)}</p><div class="actions">${cta(t)}<a class="text-link" href="${link(l, "characters")}">${escape(t.explore)} <span aria-hidden="true">→</span></a></div><p class="small-note">${escape(t.aiNotice)}</p></div><div class="hero-pins">${hero.map((c, i) => `<div class="hero-pin pin-${i}">${card(l, c, portraitSizes.hero, i === 0)}</div>`).join("")}${!hero.length ? '<img src="/assets/solpally-logo-512.webp" alt="" width="512" height="512">' : ""}</div></section>
 <section class="feature wrap" id="privacy"><div class="conversation-sample"><p class="sample-label">${escape(t.exampleNote)}</p><blockquote class="bubble user">${escape(t.privacyQuote)}</blockquote>${person ? `<div class="sample-person">${responsiveImage(person.avatar, "", 40, 40, "40px")}<span lang="${person.language}">${escape(person.name)}</span></div>` : ""}<blockquote class="bubble friend">${escape(t.privacyReply)}</blockquote><span class="sample-end" aria-hidden="true">•••</span></div><div class="feature-copy"><p class="eyebrow">01 / Solpally</p><h2>${escape(t.privacyTitle)}</h2><p>${escape(t.privacyBody)}</p><a class="text-link" href="${link(l, "privacy")}">${escape(t.privacyLink)} →</a><p class="small-note">${escape(t.privacyNote)}</p></div></section>
 <section class="feature reverse wrap" id="experience"><div class="one-visual">${person ? `${portrait(person, portraitSizes.feature)}<span class="one-name" lang="${person.language}">${escape(person.name)}</span>` : ""}<span class="one-number" aria-hidden="true">1:1</span></div><div class="feature-copy"><p class="eyebrow">02 / Solpally</p><h2>${lines(t.oneTitle)}</h2><p>${escape(t.oneBody)}</p><p class="small-note">${escape(t.oneNote)}</p>${cta(t)}</div></section>
 <section class="characters-section wrap" id="characters"><div class="section-heading"><div><p class="eyebrow">03 / Solpally</p><h2>${lines(t.characters)}</h2></div><div><p>${escape(t.characterIntro)}</p><a class="text-link" href="${link(l, "characters")}">${escape(t.allCharacters)} →</a></div></div><div class="character-grid home-grid">${selection.map((c) => card(l, c, "(max-width: 700px) 50vw, 410px")).join("")}</div>${showcaseCta(t)}</section>
 <section class="feature depth wrap"><div class="depth-visual">${
   depth
     ? `<a href="${characterHref(l, depth)}" class="depth-portrait">${portrait(depth, portraitSizes.feature)}<span lang="${depth.language}">${escape(depth.name)}</span></a><div class="personality-note"><span>${escape(t.exampleLabel)}</span><p lang="${depth.language}">${escape(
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
  function showcaseCta(t) {
    return `<div class="showcase-cta"><div><h2>${escape(t.showcaseTitle)}</h2><p>${escape(t.showcaseBody)}</p></div>${cta(t, true, t.exploreMore)}</div>`;
  }
  function catalog(l) {
    const t = content[l];
    return `<main id="main"><section class="catalog wrap"><div class="catalog-heading"><p class="eyebrow">Solpally</p><h1>${lines(t.browseTitle)}</h1><p class="lead">${escape(t.browseIntro)}</p></div><div class="character-grid catalog-grid">${characters.map((c, i) => card(l, c, portraitSizes.catalog, i < 2, true)).join("") || `<p>${escape(t.empty)}</p>`}</div>${showcaseCta(t)}<p class="small-note catalog-note">${escape(t.catalogNote)}</p><p class="small-note">${escape(t.nativeNote)}</p></section>${getApp(l)}</main>`;
  }
  function profile(l, c) {
    const t = content[l],
      back = "characters";
    return `<main id="main"><section class="profile wrap"><a class="text-link back-link" href="${link(l, back)}">← ${escape(t.backCatalog)}</a><div class="profile-layout"><div class="profile-image">${portrait(c, portraitSizes.profile, true)}</div><div class="profile-copy"><p class="eyebrow">Solpally · ${escape(t.profileTitle)}</p><h1 lang="${c.language}">${escape(c.name)}</h1><p class="identity" lang="${c.language}">${c.age ? escape(c.language === "ja" ? c.age + "歳" : c.language === "zh-Hant" ? c.age + " 歲" : c.age + " years old") : ""}${c.occupation ? " · " + escape(c.occupation) : ""}</p><span class="language-pill">${escape(t.defaultLanguage)} · ${escape(t.languageLabels[c.language])}</span><p class="profile-intro" lang="${c.language}">${escape(c.introduction)}</p>${cta(t, false, t.profileDownload)}<p class="small-note">${escape(t.catalogNote)}</p></div></div><div class="biography" lang="${c.language}">${c.sections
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
    return `<main id="main"><article class="document wrap"><a class="text-link" href="${link(l)}">← ${escape(t.back)}</a><header class="document-heading"><p class="eyebrow">Solpally Labs</p><h1>${escape(t[p])}</h1><p class="lead">${escape(interpolate(t[p + "Intro"]))}</p><p class="small-note">${escape(t.updated)}: <time datetime="${escape(date)}">${escape(date)}</time> · ${escape(t.operator)}: ${escape(config.operatorName)}</p>${p === "support" ? `<a class="button secondary" href="mailto:${escape(config.supportEmail)}">${escape(t.emailUs)} ↗</a>` : ""}</header><div class="document-body">${t[p + "Sections"].map(([title, body]) => `<section><h2>${escape(title)}</h2><p>${legalBody(body)}</p></section>`).join("")}${p === "privacy" ? reservationPrivacy(l) : ""}${p === "terms" ? `<p><a class="text-link" href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/">${escape(t.appleEula)}</a></p>` : ""}${p === "support" ? `<div class="support-links"><a href="https://apps.apple.com/account/subscriptions">${escape(t.appleSubscriptions)}</a><a href="https://reportaproblem.apple.com/">${escape(t.appleRefund)}</a></div>` : ""}</div></article>${getApp(l)}</main>`;
  }
  function sitemapPage(l) {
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
      )}</ul></section><section><h2>${escape(t.siteMapCharacters)}</h2><ul class="sitemap-links">${characters.map((c) => `<li><a lang="${c.language}" href="${characterHref(l, c)}" target="_blank" rel="noopener noreferrer" aria-label="${escape(c.name + " (" + t.newTab + ")")}">${escape(c.name)}</a></li>`).join("")}</ul></section></div></article>${getApp(l)}</main>`;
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
      )}<meta property="og:image" content="${escape(seo.image.url)}"><meta property="og:image:width" content="${seo.image.width}"><meta property="og:image:height" content="${seo.image.height}"><meta property="og:image:alt" content="${escape(seo.image.alt)}"><meta name="twitter:card" content="${seo.twitterCard}"><meta name="twitter:title" content="${escape(seo.title)}"><meta name="twitter:description" content="${escape(seo.description)}"><meta name="twitter:image" content="${escape(seo.image.url)}"><meta name="twitter:image:alt" content="${escape(seo.image.alt)}"><meta name="theme-color" content="#fbfbf9"><link rel="icon" href="/assets/solpally-logo-128.png" sizes="128x128" type="image/png"><link rel="apple-touch-icon" href="/assets/solpally-logo-180.png" sizes="180x180"><link rel="stylesheet" href="/styles.css">${seo.graph ? `<script type="application/ld+json">${jsonLd(seo.graph)}</script>` : ""}</head><body>${header(l, p)}${breadcrumb}${body}${footer(l)}<script src="/launch-notify.js" defer></script></body></html>`;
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
