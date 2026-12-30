import assert from "node:assert/strict";
import { test } from "node:test";
import proxy from "../proxy.js";
import { languageChoiceUrl, languageResponse } from "./language-routing.mjs";

const origin = "https://www.solpally.com";
const route = (path, headers, method = "GET", filingMode = false) =>
  languageResponse(new URL(path, origin), method, new Headers(headers), filingMode);

test("the homepage defaults to Traditional Chinese, Japanese or English by region", () => {
  for (const [country, locale] of Object.entries({
    CN: "zh-Hant", TW: "zh-Hant", HK: "zh-Hant", MO: "zh-Hant", JP: "ja",
  })) {
    const response = proxy(new Request(origin + "/?utm_source=example", {
      headers: { "x-vercel-ip-country": country },
    }));
    assert.equal(response.status, 302, country);
    assert.equal(response.headers.get("location"), `/${locale}?utm_source=example`, country);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    assert.equal(response.headers.get("set-cookie"), null);
  }
  for (const country of ["US", "CA", "SG", "MY", "XX", ""]) {
    assert.equal(route("/", { "x-vercel-ip-country": country }), undefined, country);
  }
  assert.equal(route("/", { "accept-language": "ja" }), undefined);
});

test("manual selection keeps the page, remembers the preference for a year and overrides IP", () => {
  for (const [locale, expected] of [["en", undefined], ["zh-Hant", "/zh-Hant"], ["ja", "/ja"]]) {
    const response = route(languageChoiceUrl(locale, "characters/noah"), {
      cookie: "solpally_locale=zh-Hant", "x-vercel-ip-country": "CN",
    });
    assert.equal(response.status, 303);
    assert.equal(response.headers.get("location"), `${expected ?? ""}/characters/noah`);
    assert.equal(response.headers.get("cache-control"), "private, no-store");
    const cookie = response.headers.get("set-cookie");
    assert.equal(cookie, `solpally_locale=${locale}; Max-Age=31536000; Path=/; SameSite=Lax; HttpOnly; Secure`);

    const nextVisit = route("/", {
      cookie: `other=value; ${cookie.split(";")[0]}`,
      "x-vercel-ip-country": "JP",
    });
    assert.equal(nextVisit?.headers.get("location"), expected);
  }
});

test("direct links keep their language and invalid return targets cannot redirect", () => {
  const headers = { cookie: "solpally_locale=en", "x-vercel-ip-country": "JP" };
  for (const path of ["/zh-Hant", "/ja", "/zh-Hant/characters/noah", "/ja/support", "/characters", "/admin", "/android/privacy"]) {
    assert.equal(route(path, headers), undefined, path);
  }
  for (const choice of ["de", ""]) assert.equal(route(languageChoiceUrl(choice), headers).status, 400);
  for (const target of ["//example.org", "https://example.org", "../admin", "admin"]) {
    const invalid = route(languageChoiceUrl("en", target), headers);
    assert.equal(invalid.status, 400, target);
    assert.equal(invalid.headers.get("location"), null);
    assert.equal(invalid.headers.get("set-cookie"), null);
  }
  assert.equal(route("/", { ...headers, cookie: "solpally_locale=de" }).headers.get("location"), "/ja");
  assert.equal(route("/", { "x-vercel-ip-country": "JP" }, "GET", true), undefined);
});
