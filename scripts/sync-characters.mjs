import {
  readFile,
  writeFile,
  mkdir,
  access,
  copyFile,
  readdir,
  unlink,
} from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { selectShowcase } from "./catalog.mjs";
const root = fileURLToPath(new URL("../", import.meta.url));
export async function syncCharacters(
  appRoot = path.resolve(root, "../luna-ai"),
  { required = false, check = false } = {},
) {
  const pkgPath = path.join(
    appRoot,
    "content/characters/catalog.generated.json",
  );
  try {
    await access(pkgPath);
  } catch (error) {
    if (required || error.code !== "ENOENT") throw error;
    return false;
  }
  const pkg = JSON.parse(await readFile(pkgPath, "utf8"));
  const profiles = JSON.parse(
    await readFile(
      path.join(appRoot, "content/characters/public.generated.json"),
      "utf8",
    ),
  );
  const sourceAssets = path.resolve(appRoot, "content/assets");
  const transfers = [];
  const imageFor = (id, assetId, kind) => {
    const a = pkg.assets.find((a) => a.id === assetId);
    if (!a || a.mime !== "image/webp")
      throw Error("Missing public WebP asset: " + id);
    const source = path.resolve(sourceAssets, a.key);
    if (!source.startsWith(sourceAssets + path.sep))
      throw Error("Asset outside content root");
    const file = `${id}-${kind}-${a.digest.slice(0, 12)}.webp`;
    transfers.push({
      source,
      destination: path.join(root, "public/assets/characters", file),
      digest: a.digest,
    });
    return "/assets/characters/" + file;
  };
  const config = JSON.parse(
    await readFile(path.join(root, "site.config.json"), "utf8"),
  );
  const wanted = new Set(config.showcaseCharacterIds);
  const items = pkg.entries
    .filter((e) => e.status === "published" && wanted.has(e.id))
    .map((e) => {
      const c = e.character,
        p = profiles[e.id];
      if (!p || p.language !== c.characterLanguage)
        throw Error("Missing matching public profile: " + e.id);
      const outfit = c.visual.outfits.find(
        (o) => o.id === c.visual.defaultOutfitId,
      );
      return {
        id: e.id,
        name: c.name,
        language: c.characterLanguage,
        ...(p.age ? { age: p.age } : {}),
        ...(p.occupation ? { occupation: p.occupation } : {}),
        introduction: c.introduction,
        image: imageFor(
          e.id,
          outfit.expressions[outfit.defaultExpression].assetId,
          "portrait",
        ),
        avatar: imageFor(e.id, c.visual.avatarAssetId, "avatar"),
        sections: p.sections
          .filter((s) => s.title.trim() && s.body.trim())
          .map((s) => ({ id: s.id, title: s.title, body: s.body })),
      };
    });
  const catalog = { schemaVersion: 1, items };
  catalog.items = selectShowcase(catalog, config.showcaseCharacterIds);
  const result = JSON.stringify(catalog, null, 2) + "\n";
  // Validate every source before updating the committed public snapshot.
  for (const t of transfers) {
    const bytes = await readFile(t.source);
    if (createHash("sha256").update(bytes).digest("hex") !== t.digest)
      throw Error("Asset checksum mismatch");
  }
  if (check) {
    if ((await readFile(path.join(root, "characters.json"), "utf8")) !== result)
      throw Error("Website characters differ from the app");
    for (const t of transfers) {
      const b = await readFile(t.destination);
      if (createHash("sha256").update(b).digest("hex") !== t.digest)
        throw Error("Website image differs from the app");
    }
    return true;
  }
  await mkdir(path.join(root, "public/assets/characters"), { recursive: true });
  for (const t of transfers) await copyFile(t.source, t.destination);
  await writeFile(path.join(root, "characters.json"), result);
  const keep = new Set(transfers.map((t) => path.basename(t.destination)));
  for (const name of await readdir(
    path.join(root, "public/assets/characters"),
  )) {
    if (/^[a-z0-9-]+\.webp$/.test(name) && !keep.has(name))
      await unlink(path.join(root, "public/assets/characters", name));
  }
  console.log(
    `Synced ${items.length} published public characters (${transfers.length} verified images).`,
  );
  return true;
}
if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const index = process.argv.indexOf("--app-root");
  await syncCharacters(
    index >= 0 ? path.resolve(process.argv[index + 1]) : undefined,
    { required: true, check: process.argv.includes("--check") },
  );
}
