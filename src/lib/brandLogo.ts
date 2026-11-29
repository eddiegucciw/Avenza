// Builds the header logo (bag + "AVENZA") in the browser from /logo.jpg, the white-background
// logo in /public, in case the build step didn't produce /brand/logo.png. Same steps as
// scripts/logo-crops.mjs: drop the dark screenshot bar, remove the white background
// (including inside the bag handles), keep the white "AVENZA" letters, crop off the tagline.
const CACHE_KEY = "avz-logo-v1";
let pending: Promise<string> | null = null;

function process(img: HTMLImageElement): string {
  const W = img.naturalWidth, H = img.naturalHeight;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(img, 0, 0);
  const src = ctx.getImageData(0, 0, W, H).data;

  // Skip a dark bar at the top (screenshot leftovers).
  let y0 = 0;
  while (y0 < H * 0.1) {
    let dark = 0;
    for (let x = 0; x < W; x++) {
      const i = (y0 * W + x) * 4;
      if (Math.max(src[i], src[i + 1], src[i + 2]) < 40) dark++;
    }
    if (dark < W * 0.5) break;
    y0++;
  }
  const h = H - y0, n = W * h;
  const px = (i: number) => (y0 * W + i) * 4;
  const bg = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const p = px(i), r = src[p], g = src[p + 1], b = src[p + 2];
    const mn = Math.min(r, g, b), mx = Math.max(r, g, b);
    bg[i] = mn >= 236 && mx - mn < 14 ? 1 : 0;
  }

  // Flood-fill the white background from the edges.
  const clear = new Uint8Array(n);
  const stack: number[] = [];
  const push = (i: number) => { if (bg[i] && !clear[i]) { clear[i] = 1; stack.push(i); } };
  for (let x = 0; x < W; x++) { push(x); push((h - 1) * W + x); }
  for (let y = 0; y < h; y++) { push(y * W); push(y * W + W - 1); }
  while (stack.length) {
    const i = stack.pop()!, x = i % W, y = (i - x) / W;
    if (x > 0) push(i - 1);
    if (x < W - 1) push(i + 1);
    if (y > 0) push(i - W);
    if (y < h - 1) push(i + W);
  }
  // White pockets inside the bag handles (top quarter) are background too.
  const seen = new Uint8Array(n);
  for (let s = 0; s < n; s++) {
    if (!bg[s] || clear[s] || seen[s]) continue;
    const comp = [s]; seen[s] = 1; let maxY = 0;
    for (let k = 0; k < comp.length; k++) {
      const i = comp[k], x = i % W, y = (i - x) / W;
      if (y > maxY) maxY = y;
      const nb = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < h - 1 ? i + W : -1];
      for (const j of nb) if (j >= 0 && bg[j] && !clear[j] && !seen[j]) { seen[j] = 1; comp.push(j); }
    }
    if (maxY < h * 0.25) for (const i of comp) clear[i] = 1;
  }

  // Crop: bag + "AVENZA" (stop above the cut-off tagline).
  const bottom = Math.round(h * 0.96);
  let left = W, right = -1, top = bottom, bot = -1;
  for (let y = 0; y < bottom; y++) for (let x = 0; x < W; x++) {
    if (!clear[y * W + x]) { if (x < left) left = x; if (x > right) right = x; if (y < top) top = y; bot = y; }
  }
  if (right < 0) throw new Error("empty logo");
  const cw = right - left + 1, ch = bot - top + 1;
  const out = document.createElement("canvas");
  out.width = cw; out.height = ch;
  const octx = out.getContext("2d")!;
  const data = octx.createImageData(cw, ch);
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = (top + y) * W + (left + x), p = px(i), o = (y * cw + x) * 4;
    data.data[o] = src[p]; data.data[o + 1] = src[p + 1]; data.data[o + 2] = src[p + 2];
    data.data[o + 3] = clear[i] ? 0 : 255;
  }
  octx.putImageData(data, 0, 0);
  // Keep it small: the header shows it at most ~64px tall.
  const scale = Math.min(1, 192 / ch);
  const fin = document.createElement("canvas");
  fin.width = Math.round(cw * scale); fin.height = Math.round(ch * scale);
  fin.getContext("2d")!.drawImage(out, 0, 0, fin.width, fin.height);
  return fin.toDataURL("image/png");
}

/** Data URL of the processed logo, cached on the device. */
export function brandLogo(): Promise<string> {
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) return Promise.resolve(cached);
  } catch { /* storage unavailable */ }
  pending ??= new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const url = process(img);
        try { localStorage.setItem(CACHE_KEY, url); } catch { /* full or unavailable */ }
        resolve(url);
      } catch (e) { reject(e); }
    };
    img.onerror = () => reject(new Error("no logo"));
    img.src = "/logo.jpg";
  });
  return pending;
}
