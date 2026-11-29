// Cuts the pieces of the AVENZA logo that the app uses.
// Shared by brand-assets.mjs (website) and android-assets.mjs (app icons and splash).
//
// Accepts either:
//   public/logo.png  — the logo on a transparent background, or
//   public/logo.jpg  — the logo on a white background (the white is removed automatically).
import { existsSync } from "node:fs";

const PNG = "public/logo.png";
const JPG = "public/logo.jpg";
export const LOGO = existsSync(PNG) ? PNG : JPG;

/** Removes the white background from an RGB image: white connected to the edges, plus the white inside the bag handles. */
export function whiteToAlpha(rgb, width, height) {
  const n = width * height;
  const out = Buffer.alloc(n * 4);
  const isBg = (i) => {
    const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
    const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
    return mn >= 236 && mx - mn < 14;
  };
  const bg = new Uint8Array(n);
  for (let i = 0; i < n; i++) bg[i] = isBg(i) ? 1 : 0;

  // 1. Flood-fill the background from the image edges.
  const clear = new Uint8Array(n);
  const stack = [];
  const push = (i) => { if (bg[i] && !clear[i]) { clear[i] = 1; stack.push(i); } };
  for (let x = 0; x < width; x++) { push(x); push((height - 1) * width + x); }
  for (let y = 0; y < height; y++) { push(y * width); push(y * width + width - 1); }
  const fill = () => {
    while (stack.length) {
      const i = stack.pop(), x = i % width, y = (i - x) / width;
      if (x > 0) push(i - 1);
      if (x < width - 1) push(i + 1);
      if (y > 0) push(i - width);
      if (y < height - 1) push(i + width);
    }
  };
  fill();

  // 2. White pockets enclosed by the bag handles (top quarter of the image) are background too;
  //    the white letters of "AVENZA" lower down are kept.
  const seen = new Uint8Array(n);
  for (let start = 0; start < n; start++) {
    if (!bg[start] || clear[start] || seen[start]) continue;
    const comp = [start];
    seen[start] = 1;
    let maxY = 0;
    for (let k = 0; k < comp.length; k++) {
      const i = comp[k], x = i % width, y = (i - x) / width;
      if (y > maxY) maxY = y;
      for (const j of [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, y > 0 ? i - width : -1, y < height - 1 ? i + width : -1]) {
        if (j >= 0 && bg[j] && !clear[j] && !seen[j]) { seen[j] = 1; comp.push(j); }
      }
    }
    if (maxY < height * 0.25) for (const i of comp) clear[i] = 1;
  }

  for (let i = 0; i < n; i++) {
    out[i * 4] = rgb[i * 3]; out[i * 4 + 1] = rgb[i * 3 + 1]; out[i * 4 + 2] = rgb[i * 3 + 2];
    out[i * 4 + 3] = clear[i] ? 0 : 255;
  }
  return out;
}

/** Bounding box of visible pixels (alpha > 60) between two rows, ignoring faint glow. */
export function visibleBox(rgba, width, top, bottom) {
  let left = width, right = -1, t = bottom, b = -1;
  for (let y = top; y < bottom; y++) {
    for (let x = 0; x < width; x++) {
      if (rgba[(y * width + x) * 4 + 3] > 60) {
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < t) t = y;
        b = y;
      }
    }
  }
  return right < 0 ? null : { left, top: t, width: right - left + 1, height: b - t + 1 };
}

/** Returns { mark, brand } PNG buffers (bag only; bag + "AVENZA"), or null when no logo has been uploaded. */
export async function logoPieces(sharp) {
  if (!existsSync(LOGO)) return null;
  const { data, info } = await sharp(LOGO).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width, height } = info;
  let rgba, markEnd, brandTop, brandEnd;

  if (LOGO === PNG) {
    // Transparent PNG of the full logo (bag, AVENZA, tagline, cart line).
    rgba = (await sharp(LOGO).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
    brandTop = 0;
    markEnd = Math.round(height * 0.52);   // bag ends just above "AVENZA"
    brandEnd = Math.round(height * 0.709); // "AVENZA" ends just above the tagline
  } else {
    // White-background JPG of bag + "AVENZA" (the tagline is cut off at the bottom).
    // Skip any dark bar at the top left over from a screenshot.
    let y0 = 0;
    while (y0 < height * 0.1) {
      let dark = 0;
      for (let x = 0; x < width; x++) {
        const i = (y0 * width + x) * 3;
        if (Math.max(data[i], data[i + 1], data[i + 2]) < 40) dark++;
      }
      if (dark < width * 0.5) break;
      y0++;
    }
    const h = height - y0;
    const body = data.subarray(y0 * width * 3);
    rgba = whiteToAlpha(body, width, h);
    // Rows are relative to the trimmed image from here on.
    brandTop = 0;
    markEnd = Math.round(h * 0.728);  // bag ends just above "AVENZA"
    brandEnd = Math.round(h * 0.96);  // stop above the cut-off tagline
    return crop(sharp, rgba, width, h, brandTop, markEnd, brandEnd);
  }
  return crop(sharp, rgba, width, height, brandTop, markEnd, brandEnd);
}

async function crop(sharp, rgba, width, height, top, markEnd, brandEnd) {
  const raw = { raw: { width, height, channels: 4 } };
  const cut = async (bottom) => {
    const box = visibleBox(rgba, width, top, bottom);
    if (!box) throw new Error("The logo image looks empty.");
    return sharp(rgba, raw).extract(box).png().toBuffer();
  };
  return { mark: await cut(markEnd), brand: await cut(brandEnd) };
}
