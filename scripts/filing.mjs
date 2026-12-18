import { escape } from "./site.mjs";

export const filingMessage = "网站备案中，暂未开放访问";
const head = (title, language) => `<!doctype html><html lang="${language}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>${escape(title)}</title><link rel="stylesheet" href="/filing.css"></head>`;

export function filingPage() {
  return `${head(filingMessage, "zh-CN")}<body class="filing"><main><h1>${filingMessage}</h1></main></body></html>`;
}

export function filingDocument(locale, page, body, content, config) {
  const prefix = (l) => l === "en" ? "" : `/${l}`;
  // Omit the shared marketing download section, retaining the full article.
  const article = body.slice(0, body.indexOf("</article>") + "</article>".length) + "</main>";
  const nav = Object.keys(content).map(l => `<a lang="${l}" href="${prefix(l)}/${page}">${escape(content[l].language)}</a>`).join(" ");
  const links = ["privacy", "terms", "support"].map(p => `<a href="${prefix(locale)}/${p}">${escape(content[locale][p])}</a>`).join(" ");
  return `${head(content[locale][page] + " — Solpally", locale)}<body><nav aria-label="Language">${nav}</nav>${article}<footer>${links}<p>${escape(config.operatorName)} · <a href="mailto:${escape(config.supportEmail)}">${escape(config.supportEmail)}</a></p></footer></body></html>`;
}
