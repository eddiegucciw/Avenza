// The AVENZA logo pieces the build uses (gold and black with an amber glow).
// Shared by brand-assets.mjs (website icons) and android-assets.mjs (app icons and splash).
// The logo is drawn as vector files in src/assets/, so it stays sharp and has no white background.
import { existsSync, readFileSync } from "node:fs";

export const LOGO = "src/assets/avenza-logo.svg";
const MARK = "src/assets/avenza-mark.svg";

/** Returns PNG buffers: `mark` (bag only) and `brand` (bag + AVENZA + tagline), both transparent. */
export async function logoPieces(sharp) {
  if (!existsSync(MARK) || !existsSync(LOGO)) return null;
  const render = (file, width) => sharp(readFileSync(file), { density: 300 }).resize({ width }).png().toBuffer();
  return { mark: await render(MARK, 1024), brand: await render(LOGO, 1400) };
}
