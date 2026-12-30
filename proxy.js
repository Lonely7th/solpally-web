import { next } from "@vercel/functions";
import config from "./site.config.json" with { type: "json" };
import { languageResponse } from "./scripts/language-routing.mjs";

export default function proxy(request) {
  return languageResponse(new URL(request.url), request.method, request.headers, config.filingMode) ?? next();
}
