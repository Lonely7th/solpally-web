import { LANGUAGES } from "./catalog.mjs";
export const plainText = (value) =>
  String(value ?? "")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
export const jsonLd = (value) =>
  JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
export const pagePath = (l, p = "") =>
  (l === "en" ? "" : "/" + l) + (p ? "/" + p : l === "en" ? "/" : "");
export const absolute = (config, l, p = "") =>
  new URL(pagePath(l, p), config.siteUrl).href;
export function pageSeo({
  config,
  content,
  characters,
  locale,
  path = "",
  title,
  description,
  noindex = false,
}) {
  const t = content[locale],
    root = new URL("/", config.siteUrl).href;
  const canonical = absolute(config, locale, path);
  title = plainText(title || `Solpally — ${t.title}`);
  description = plainText(description || t.description);
  const role =
    path.startsWith("characters/") && !path.startsWith("characters/page/")
      ? characters.find((c) => path === "characters/" + c.id)
      : null;
  const image = {
    url: new URL(
      role ? role.avatar : "/assets/social-preview.jpg",
      config.siteUrl,
    ).href,
    width: role ? 512 : 1200,
    height: role ? 512 : 630,
    alt: role ? role.name : "Solpally",
  };
  const alternates = LANGUAGES.map((language) => ({
    language,
    url: absolute(config, language, path),
  }));
  alternates.push({ language: "x-default", url: absolute(config, "en", path) });
  const breadcrumbs =
    path && !noindex ? [{ name: t.home, url: absolute(config, locale) }] : [];
  if (path === "characters" || path.startsWith("characters/")) {
    breadcrumbs.push({
      name: t.navCharacters,
      url: absolute(config, locale, "characters"),
    });
    if (role) breadcrumbs.push({ name: role.name, url: canonical });
    else if (path.startsWith("characters/page/"))
      breadcrumbs.push({
        name: t.pageNumber.replace("{page}", path.split("/").at(-1)),
        url: canonical,
      });
  } else if (path && !noindex)
    breadcrumbs.push({
      name: path === "sitemap" ? t.siteMapTitle : t[path] || title,
      url: canonical,
    });
  const graph = [
    {
      "@type": "Organization",
      "@id": root + "#organization",
      name: config.operatorName,
      url: root,
      email: config.supportEmail,
      logo: {
        "@type": "ImageObject",
        url: new URL("/assets/brand-moon.webp", root).href,
        width: 512,
        height: 512,
      },
    },
    {
      "@type": "WebSite",
      "@id": root + "#website",
      url: root,
      name: "Solpally",
      inLanguage: LANGUAGES,
      publisher: { "@id": root + "#organization" },
    },
    {
      "@type":
        path === "characters" || path.startsWith("characters/page/")
          ? "CollectionPage"
          : "WebPage",
      "@id": canonical + "#webpage",
      url: canonical,
      name: title,
      description,
      inLanguage: locale,
      isPartOf: { "@id": root + "#website" },
      publisher: { "@id": root + "#organization" },
      primaryImageOfPage: {
        "@type": "ImageObject",
        url: image.url,
        width: image.width,
        height: image.height,
      },
      ...(breadcrumbs.length
        ? { breadcrumb: { "@id": canonical + "#breadcrumbs" } }
        : {}),
      ...(role
        ? {
            about: {
              "@type": "Thing",
              name: role.name,
              description: role.introduction,
              image: new URL(role.image, root).href,
            },
          }
        : {}),
    },
  ];
  if (breadcrumbs.length)
    graph.push({
      "@type": "BreadcrumbList",
      "@id": canonical + "#breadcrumbs",
      itemListElement: breadcrumbs.map((b, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: b.name,
        item: b.url,
      })),
    });
  if (path === "characters" || path.startsWith("characters/page/")) {
    const n = path === "characters" ? 1 : Number(path.split("/").at(-1)),
      items = characters.slice(
        (n - 1) * config.charactersPerPage,
        n * config.charactersPerPage,
      );
    graph[2].mainEntity = { "@id": canonical + "#characters" };
    graph.push({
      "@type": "ItemList",
      "@id": canonical + "#characters",
      numberOfItems: items.length,
      itemListElement: items.map((c, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: c.name,
        url: absolute(config, locale, "characters/" + c.id),
      })),
    });
  }
  return {
    title,
    description,
    canonical,
    alternates,
    image,
    breadcrumbs,
    graph: noindex
      ? null
      : { "@context": "https://schema.org", "@graph": graph },
    ogLocale: { en: "en_US", "zh-Hant": "zh_TW", ja: "ja_JP" }[locale],
    twitterCard: role ? "summary" : "summary_large_image",
  };
}
const xml = (value) =>
  String(value).replace(
    /[&<>"']/g,
    (c) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&apos;",
      })[c],
  );
export function sitemapXml(entries, config, characters) {
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${entries
    .map(({ locale, path, lastmod }) => {
      const role = characters.find((c) => path === "characters/" + c.id);
      return `<url><loc>${xml(absolute(config, locale, path))}</loc>${lastmod ? `<lastmod>${xml(lastmod)}</lastmod>` : ""}${[...LANGUAGES, "x-default"].map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${xml(absolute(config, l === "x-default" ? "en" : l, path))}"/>`).join("")}${role ? `<image:image><image:loc>${xml(new URL(role.image, config.siteUrl).href)}</image:loc></image:image>` : ""}</url>`;
    })
    .join("")}</urlset>`;
}
