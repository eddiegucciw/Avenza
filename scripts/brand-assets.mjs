// Prepares AVENZA brand images. Runs before every build ("prebuild"), so Vercel and
// the Android build always have them.
// 1. public/logo.png (your logo, transparent background) -> header logo, bag mark and icons.
// 2. public/design.png (your design image) -> hero, promo, category and sample product photos.
import { existsSync, mkdirSync } from "node:fs";
import { LOGO, logoPieces } from "./logo-crops.mjs";

const SRC = "public/design.png";
const OUT = "public/brand";

let sharp;
try {
  sharp = (await import("sharp")).default;
} catch {
  console.warn("[avenza] sharp is not installed — skipping brand images.");
  process.exit(0);
}
mkdirSync(OUT, { recursive: true });

const logo = await logoPieces(sharp);
if (logo) {
  await sharp(logo.brand).resize({ height: 192 }).png().toFile(`${OUT}/logo.png`);
  await sharp(logo.mark).resize({ height: 192 }).png().toFile(`${OUT}/logo-mark.png`);
  // Square icon for the browser tab and home-screen shortcuts.
  for (const size of [192, 512]) {
    const inner = await sharp(logo.mark).resize({ width: Math.round(size * 0.8), height: Math.round(size * 0.8), fit: "inside" }).png().toBuffer();
    await sharp({ create: { width: size, height: size, channels: 4, background: "#0B0B0D" } })
      .composite([{ input: inner, gravity: "center" }]).png().toFile(`${OUT}/icon-${size}.png`);
  }
  console.log(`[avenza] Logo images written to ${OUT}/`);
} else {
  console.warn(`[avenza] ${LOGO} not found — using the built-in logo. Upload your logo there.`);
  for (const size of [192, 512]) {
    await sharp("public/favicon.svg", { density: 300 }).resize(size, size).png().toFile(`${OUT}/icon-${size}.png`);
  }
}

if (!existsSync(SRC)) {
  console.warn(`[avenza] ${SRC} not found — design photos will be missing. Upload your design image there.`);
  process.exit(0);
}

const meta = await sharp(SRC).metadata();
const k = (meta.width ?? 852) / 852; // coordinates below are for the 852 px wide design

// [left, top, width, height] in design pixels
const CROPS = {
  hero: [368, 284, 466, 372],
  woman: [20, 1497, 320, 188],
  bag: [452, 905, 170, 205],
  "sneaker-promo": [22, 905, 190, 205],
  "cat-mens": [22, 724, 116, 112],
  "cat-womens": [160, 724, 116, 112],
  "cat-kids": [299, 724, 116, 112],
  "cat-shoes": [437, 724, 116, 112],
  "cat-sneakers": [575, 724, 116, 112],
  "cat-accessories": [713, 724, 116, 112]
};
// Product photos from the "Trending" cards; the baked-in heart icon is painted over.
const PRODUCTS = {
  "sample-hoodie-black": 28,
  "sample-hi-top-sneakers": 236,
  "sample-track-jacket": 444,
  "sample-low-sneakers": 651
};

const box = ([l, t, w, h]) => ({
  left: Math.round(l * k), top: Math.round(t * k),
  width: Math.min(Math.round(w * k), (meta.width ?? 0) - Math.round(l * k)),
  height: Math.min(Math.round(h * k), (meta.height ?? 0) - Math.round(t * k))
});

for (const [name, rect] of Object.entries(CROPS)) {
  await sharp(SRC).extract(box(rect)).jpeg({ quality: 88, mozjpeg: true }).toFile(`${OUT}/${name}.jpg`);
}

for (const [name, left] of Object.entries(PRODUCTS)) {
  const area = box([left, 1212, 174, 180]);
  const base = sharp(SRC).extract(area);
  const { data, info } = await base.clone().raw().toBuffer({ resolveWithObject: true });
  // Background colour from the bottom-right corner (always plain studio backdrop).
  const i = ((info.height - 4) * info.width + (info.width - 4)) * info.channels;
  const pw = Math.round(48 * k), ph = Math.round(46 * k);
  const patch = Buffer.from(`<svg width="${pw}" height="${ph}"><rect width="${pw}" height="${ph}" fill="rgb(${data[i]},${data[i + 1]},${data[i + 2]})"/></svg>`);
  await base.composite([{ input: patch, left: info.width - pw, top: 0 }]).jpeg({ quality: 90 }).toFile(`${OUT}/${name}.jpg`);
}

console.log(`[avenza] Design photos written to ${OUT}/`);
