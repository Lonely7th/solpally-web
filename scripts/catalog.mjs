export const LANGUAGES = ["en", "zh-Hant", "ja"];
export function validateCatalog(value) {
  if (value.schemaVersion !== 1 || !Array.isArray(value.items))
    throw Error("Invalid public character catalog");
  const seen = new Set();
  for (const c of value.items) {
    if (
      !/^[a-z][a-z0-9-]{1,35}$/.test(c.id) ||
      seen.has(c.id) ||
      ["index", "page"].includes(c.id)
    )
      throw Error("Duplicate or invalid character ID");
    seen.add(c.id);
    if (!LANGUAGES.includes(c.language) || !c.name || !c.introduction)
      throw Error("Missing character identity: " + c.id);
    for (const image of [c.image, c.avatar])
      if (!/^\/assets\/characters\/[a-z0-9-]+\.webp$/.test(image))
        throw Error("Invalid public image path");
    if (
      !Array.isArray(c.sections) ||
      c.sections.some((s) => !s.id || !s.title || !s.body)
    )
      throw Error("Invalid public biography");
    if (
      Object.keys(c).some(
        (k) =>
          ![
            "id",
            "name",
            "language",
            "age",
            "occupation",
            "introduction",
            "image",
            "avatar",
            "sections",
          ].includes(k),
      )
    )
      throw Error("Unexpected public character field");
  }
  return [...value.items].sort((a, b) => a.id.localeCompare(b.id, "en"));
}
export function selectShowcase(catalog, ids) {
  const characters = validateCatalog(catalog);
  if (
    !Array.isArray(ids) ||
    ids.length > 10 ||
    new Set(ids).size !== ids.length
  )
    throw Error("Showcase must contain at most ten unique character IDs");
  return ids.map((id) => {
    const character = characters.find((c) => c.id === id);
    if (!character) throw Error("Missing showcased character: " + id);
    return character;
  });
}
