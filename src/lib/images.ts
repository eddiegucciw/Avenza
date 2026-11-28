// Images are stored inside Firestore documents as compressed JPEG data URLs
// (no Firebase Storage). Firestore allows at most 1 MiB per document, so every
// image is resized and squeezed under a byte budget before it is saved.

/** Approximate Firestore size of a data-URL string (1 byte per character). */
export const sizeOf = (dataUrl: string) => dataUrl.length;

export const LIMITS = {
  gallery: { maxSide: 1100, maxBytes: 150_000 }, // full-size product photos
  cover: { maxSide: 640, maxBytes: 70_000 },     // shown on product cards
  thumb: { maxSide: 160, maxBytes: 9_000 },      // cart, orders, lists
  logo: { maxSide: 320, maxBytes: 30_000 },
  storeCover: { maxSide: 1400, maxBytes: 180_000 },
  maxGalleryPhotos: 6,
  galleryDocBudget: 900_000 // keeps productImages/{id} safely under 1 MiB
};

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("This image couldn't be read. Try a JPG or PNG photo."));
    img.src = src;
  });
}

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(new Error("Couldn't read the file."));
    r.readAsDataURL(file);
  });
}

/** Resizes and re-encodes an image (File or data URL) as a JPEG data URL under maxBytes. */
export async function compressImage(source: File | string, opts: { maxSide: number; maxBytes: number }): Promise<string> {
  if (source instanceof File && !source.type.startsWith("image/")) {
    throw new Error("Please choose an image file.");
  }
  const img = await loadImage(typeof source === "string" ? source : await readFile(source));
  let side = Math.min(opts.maxSide, Math.max(img.naturalWidth, img.naturalHeight));

  for (let attempt = 0; attempt < 6; attempt++) {
    const scale = side / Math.max(img.naturalWidth, img.naturalHeight);
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser can't process images.");
    ctx.fillStyle = "#FFFFFF"; // transparent PNGs become white, not black
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);

    for (const q of [0.82, 0.72, 0.62, 0.52]) {
      const out = canvas.toDataURL("image/jpeg", q);
      if (sizeOf(out) <= opts.maxBytes) return out;
    }
    side = Math.round(side * 0.8);
  }
  throw new Error("This image is too detailed to store. Please try a different photo.");
}
