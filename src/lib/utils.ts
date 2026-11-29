/** Formats Kenyan shillings the way the design shows them: "KSh 2,999". */
export const kes = (n: number) => `KSh ${Math.round(Number(n) || 0).toLocaleString("en-KE")}`;

export const slugify = (s: string) =>
  s.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/\s+/g, "-");

export const normalizePhone = (raw: string): string => {
  let p = raw.replace(/\s|-|\(|\)/g, "");
  if (p.startsWith("+")) p = p.slice(1);
  if (p.startsWith("0")) p = "254" + p.slice(1);
  if (p.startsWith("7") || p.startsWith("1")) p = "254" + p;
  return p;
};

/** Link that opens a pinned point in Google Maps (directions on phones). */
export function mapsLink(p: { lat: number; lng: number }) {
  return `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
}
