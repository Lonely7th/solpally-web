import { LANGUAGES } from "./catalog.mjs";

const cookieName = "solpally_locale";
const cookieMaxAge = 365 * 24 * 60 * 60;
const defaultLocales = new Map([
  ["CN", "zh-Hant"],
  ["TW", "zh-Hant"],
  ["HK", "zh-Hant"],
  ["MO", "zh-Hant"],
  ["JP", "ja"],
]);
const publicPage = /^(?:characters(?:\/[a-z][a-z0-9-]{1,35})?|privacy|terms|support|sitemap)?$/;
const noStore = { "Cache-Control": "private, no-store" };

export function localePath(locale, page = "") {
  const prefix = locale === "en" ? "" : `/${locale}`;
  return page ? `${prefix}/${page}` : prefix || "/";
}

export function languageChoiceUrl(locale, page) {
  const params = new URLSearchParams({ "set-language": locale });
  if (page) params.set("page", page);
  return `/?${params}`;
}

export function languageResponse(url, method, headers, filingMode) {
  if (filingMode || url.pathname !== "/" || (method !== "GET" && method !== "HEAD")) return;

  const choice = url.searchParams.get("set-language");
  if (choice !== null) {
    const page = url.searchParams.get("page") ?? "";
    if (!LANGUAGES.includes(choice) || !publicPage.test(page))
      return new Response(null, { status: 400, headers: noStore });

    const responseHeaders = new Headers({ ...noStore, Location: localePath(choice, page) });
    if (method === "GET") {
      const secure = url.protocol === "https:" ? "; Secure" : "";
      responseHeaders.set("Set-Cookie", `${cookieName}=${choice}; Max-Age=${cookieMaxAge}; Path=/; SameSite=Lax; HttpOnly${secure}`);
    }
    return new Response(null, { status: 303, headers: responseHeaders });
  }

  const saved = headers.get("cookie")?.split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1);
  const country = headers.get("x-vercel-ip-country")?.toUpperCase();
  const locale = LANGUAGES.includes(saved) ? saved : (defaultLocales.get(country) ?? "en");
  if (locale === "en") return;

  return new Response(null, {
    status: 302,
    headers: { ...noStore, Location: `${localePath(locale)}${url.search}` },
  });
}
