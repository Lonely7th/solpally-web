import { readFile } from "node:fs/promises";
const config = JSON.parse(await readFile(new URL("../site.config.json", import.meta.url), "utf8"));
if (config.filingMode) {
  await import("./filing.test.mjs");
} else {
  await import("./check.mjs");
}
