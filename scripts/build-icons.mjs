import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

// Keep every variant on the same 16-pixel grid, without interpolated edges.
const publicDir = new URL("../public/", import.meta.url);
const source = await sharp(await readFile(new URL("favicon.svg", publicDir)))
  .resize(16, 16)
  .png()
  .toBuffer();

const faviconImages = [];
for (const size of [16, 32]) {
  const png = await sharp(source)
    .resize(size, size, { kernel: "nearest" })
    .png()
    .toBuffer();
  await writeFile(new URL(`favicon-${size}x${size}.png`, publicDir), png);
  faviconImages.push({ size, png });
}

// ICO directory with a PNG image for each native favicon size.
const header = Buffer.alloc(6 + 16 * faviconImages.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(faviconImages.length, 4);
let offset = header.length;
for (const [index, { size, png }] of faviconImages.entries()) {
  const entry = 6 + index * 16;
  header[entry] = size;
  header[entry + 1] = size;
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(png.length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += png.length;
}
await writeFile(
  new URL("favicon.ico", publicDir),
  Buffer.concat([header, ...faviconImages.map(({ png }) => png)]),
);

// Opaque parchment background for home screens; let the OS apply its own mask.
for (const [filename, size] of [
  ["apple-touch-icon.png", 180],
  ["icon-192.png", 192],
  ["icon-512.png", 512],
]) {
  const artworkSize = Math.floor(size / 18) * 16;
  const inset = (size - artworkSize) / 2;
  const artwork = await sharp(source)
    .resize(artworkSize, artworkSize, { kernel: "nearest" })
    .png()
    .toBuffer();
  const png = await sharp({
    create: { width: size, height: size, channels: 3, background: "#f6d99c" },
  })
    .composite([{ input: artwork, left: inset, top: inset }])
    .removeAlpha()
    .png()
    .toBuffer();
  await writeFile(new URL(filename, publicDir), png);
}

console.log("Generated SVG-based favicons (16/32), ICO and home-screen icons (180/192/512).");
