// Generates the AVENZA launcher icons and splash screens for the Android project.
// Runs automatically after `npx cap sync android` (package.json "capacitor:sync:after").
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { logoPieces } from "./logo-crops.mjs";

const RES = "android/app/src/main/res";
if (!existsSync(RES)) {
  console.log("[avenza] No Android project yet — skipping icons.");
  process.exit(0);
}

let sharp;
try {
  sharp = (await import("sharp")).default;
} catch {
  console.warn("[avenza] sharp is not installed — skipping icons.");
  process.exit(0);
}

const BG = "#0B0B0D";
const MARK = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 448 304">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD36B"/><stop offset=".5" stop-color="#F5B52E"/><stop offset="1" stop-color="#C98A12"/></linearGradient></defs>
<path fill="url(#g)" d="M0 300 L185 22 L238 98 L150 232 L262 205 L215 250 L120 272 L100 300 Z"/>
<path fill="url(#g)" d="M185 22 L290 22 L448 300 L345 300 Z"/>
<path fill="#000" opacity=".18" d="M264 160 L368 160 L448 300 L345 300 Z"/></svg>`);

// Your uploaded logo (public/logo.png) is used when present; otherwise the built-in "A" mark.
const pieces = await logoPieces(sharp);
const markSrc = pieces?.mark ?? null, fullSrc = pieces?.brand ?? null;

async function canvas(w, h, logoWidth, background, full = false) {
  const src = (full && fullSrc) || markSrc;
  const logo = src
    ? await sharp(src).resize({ width: Math.round(logoWidth), height: Math.round(logoWidth), fit: "inside" }).png().toBuffer()
    : await sharp(MARK, { density: 600 }).resize({ width: Math.round(logoWidth) }).png().toBuffer();
  const meta = await sharp(logo).metadata();
  return sharp({ create: { width: w, height: h, channels: 4, background } })
    .composite([{ input: logo, left: Math.round((w - meta.width) / 2), top: Math.round((h - meta.height) / 2) }])
    .png();
}

async function roundIcon(size) {
  const img = await (await canvas(size, size, size * 0.6, BG)).toBuffer();
  const mask = Buffer.from(`<svg width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}"/></svg>`);
  return sharp(img).composite([{ input: mask, blend: "dest-in" }]).png().toBuffer();
}

const DENSITIES = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
for (const [d, m] of Object.entries(DENSITIES)) {
  const dir = join(RES, `mipmap-${d}`);
  if (!existsSync(dir)) continue;
  const s = Math.round(48 * m), f = Math.round(108 * m);
  await (await canvas(s, s, s * 0.62, BG)).toFile(join(dir, "ic_launcher.png"));
  writeFileSync(join(dir, "ic_launcher_round.png"), await roundIcon(s));
  await (await canvas(f, f, f * 0.5, { r: 0, g: 0, b: 0, alpha: 0 })).toFile(join(dir, "ic_launcher_foreground.png"));
}

const bgXml = join(RES, "values", "ic_launcher_background.xml");
if (existsSync(join(RES, "values"))) {
  writeFileSync(bgXml, `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${BG}</color>\n</resources>\n`);
}

// Replace every splash.png Capacitor generated, keeping each one's size.
for (const dir of readdirSync(RES).filter((n) => n.startsWith("drawable"))) {
  const file = join(RES, dir, "splash.png");
  if (!existsSync(file)) continue;
  const { width = 480, height = 800 } = await sharp(file).metadata();
  const buf = await (await canvas(width, height, Math.min(width, height) * (fullSrc ? 0.7 : 0.32), BG, true)).toBuffer();
  writeFileSync(file, buf);
}

// Let the map at checkout use the phone's GPS ("Use my location").
const MANIFEST = "android/app/src/main/AndroidManifest.xml";
if (existsSync(MANIFEST)) {
  let xml = readFileSync(MANIFEST, "utf8");
  for (const perm of ["ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION"]) {
    if (!xml.includes(`android.permission.${perm}`)) {
      xml = xml.replace("</manifest>", `    <uses-permission android:name="android.permission.${perm}" />\n</manifest>`);
    }
  }
  writeFileSync(MANIFEST, xml);
}

console.log("[avenza] Android icons, splash screens and permissions updated.");
