import { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { LocateFixed } from "lucide-react";

export type LatLng = { lat: number; lng: number };
const NAIROBI: LatLng = { lat: -1.2864, lng: 36.8172 };

/** Map where the buyer taps (or uses GPS) to pin their delivery / drop-off point. OpenStreetMap — no API key. */
export function LocationPicker({ value, onChange }: { value: LatLng | null; onChange: (v: LatLng) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const pin = useRef<L.CircleMarker | null>(null);
  const [locating, setLocating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  function place(p: LatLng, zoom?: number) {
    if (!map.current) return;
    if (!pin.current) {
      pin.current = L.circleMarker([p.lat, p.lng], { radius: 10, color: "#0B0B0D", weight: 3, fillColor: "#F5B52E", fillOpacity: 1 }).addTo(map.current);
    } else {
      pin.current.setLatLng([p.lat, p.lng]);
    }
    if (zoom) map.current.setView([p.lat, p.lng], zoom);
  }

  useEffect(() => {
    if (!box.current || map.current) return;
    const start = value ?? NAIROBI;
    map.current = L.map(box.current, { zoomControl: true }).setView([start.lat, start.lng], value ? 16 : 12);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: "&copy; OpenStreetMap contributors"
    }).addTo(map.current);
    if (value) place(value);
    map.current.on("click", (e: L.LeafletMouseEvent) => {
      const p = { lat: e.latlng.lat, lng: e.latlng.lng };
      place(p);
      onChange(p);
    });
    return () => { map.current?.remove(); map.current = null; pin.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function useMyLocation() {
    if (!navigator.geolocation) { setMsg("Location isn't available on this device. Tap the map instead."); return; }
    setLocating(true); setMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        place(p, 17);
        onChange(p);
        setLocating(false);
      },
      () => { setMsg("Couldn't get your location. Allow location access, or tap the map."); setLocating(false); },
      { enableHighAccuracy: true, timeout: 15000 }
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm text-stone">Pin your delivery location — tap the map</span>
        <button type="button" onClick={useMyLocation} disabled={locating}
          className="flex items-center gap-1.5 text-sm text-gold disabled:opacity-60">
          <LocateFixed className="w-4 h-4" /> {locating ? "Finding…" : "Use my location"}
        </button>
      </div>
      <div ref={box} className="h-64 w-full rounded-2xl overflow-hidden border border-obsidian/15 z-0" />
      <p className="mt-2 text-xs text-stone">
        {value ? `Pinned: ${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}` : "No location pinned yet."}
        {msg ? ` ${msg}` : ""}
      </p>
    </div>
  );
}
