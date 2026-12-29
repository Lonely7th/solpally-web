import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

export async function buildCharacterImages(characters, publicDir, put) {
  const sizes = new Map();
  for (const { image, avatar } of characters) {
    sizes.set(image, [260, 384, 576, 768]);
    sizes.set(avatar, [80, 128]);
  }

  const sources = await Promise.all(
    [...sizes].map(async ([url, widths]) => {
      const input = await readFile(path.join(publicDir, url.slice(1)));
      const source = sharp(input);
      const { width: originalWidth } = await source.metadata();
      const candidates = await Promise.all(
        widths.filter((width) => width <= originalWidth).map(async (width) => {
          const bytes = await source.clone().resize(width).webp({ quality: 78 }).toBuffer();
          if (bytes.length >= input.length)
            return width === originalWidth ? `${url} ${width}w` : null;
          const digest = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
          const name = `${url.slice(1, -5)}-${width}w-${digest}.webp`;
          await put(name, bytes);
          return `/${name} ${width}w`;
        }),
      );
      return [url, candidates.filter(Boolean).join(", ")];
    }),
  );
  return new Map(sources);
}
