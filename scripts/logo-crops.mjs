// Cuts the pieces of the AVENZA logo (public/logo.png, transparent background) that the app uses.
// Shared by brand-assets.mjs (website) and android-assets.mjs (app icons and splash).
import { existsSync } from "node:fs";

export const LOGO = "public/logo.png";

// Fractions of the logo's height: the bag mark ends just above "AVENZA",
// and "AVENZA" ends just above the "FASHION • STYLE • YOU" line.
const MARK_END = 0.52;
const BRAND_END = 0.709;

/** Crops to the visible pixels (alpha > 60) within the top part of the image, ignoring the faint glow. */
async function cropVisible(sharp, yFraction) {
  const { data, info } = await sharp(LOGO).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const maxY = Math.round(info.height * yFraction);
  let left = info.width, top = maxY, right = -1, bottom = -1;
  for (let y = 0; y < maxY; y++) {
    for (let x = 0; x < info.width; x++) {
      if (data[(y * info.width + x) * 4 + 3] > 60) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        bottom = y;
      }
    }
  }
  if (right < 0) throw new Error("public/logo.png looks empty");
  return sharp(LOGO).extract({ left, top, width: right - left + 1, height: bottom - top + 1 }).png().toBuffer();
}

/** Returns { mark, brand } PNG buffers, or null when no logo has been uploaded. */
export async function logoPieces(sharp) {
  if (!existsSync(LOGO)) return null;
  return {
    mark: await cropVisible(sharp, MARK_END),   // bag "A" only — for square icons
    brand: await cropVisible(sharp, BRAND_END)  // bag + "AVENZA" — for the header, splash and sign-in
  };
}
