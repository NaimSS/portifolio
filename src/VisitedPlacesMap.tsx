import { useEffect, useMemo, useRef } from "react";
import { MapContainer, TileLayer, Marker, Tooltip, useMap } from "react-leaflet";
import L, { type LatLngExpression } from "leaflet";

const createCustomIcon = (_index: number, theme: "dark" | "light") => {
  const isDark = theme === "dark";
  return L.divIcon({
    className: "custom-marker-pin",
    html: `<div style="
      width: 16px;
      height: 16px;
      background: ${isDark ? "#00ff9c" : "#007a4d"};
      border: 2px solid ${isDark ? "#0a0f0b" : "#fbf9f4"};
      border-radius: 50%;
      box-shadow: ${isDark ? "0 0 10px rgba(0,255,156,0.8)" : "0 1px 3px rgba(0,0,0,0.3)"};
      position: relative;
      z-index: 1000;
    "></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10],
  });
};

type Visit = { city: string; country: string; date: string; lat: number; lng: number };

const VISITS: Visit[] = [
  { city: "Gramado",          country: "Brazil",      date: "2021", lat: -29.4,     lng: -50.867 },
  { city: "Campo Grande",     country: "Brazil",      date: "2022", lat: -20.469,   lng: -54.62 },
  { city: "Dhaka",            country: "Bangladesh",  date: "2022", lat: 23.8103,   lng: 90.4125 },
  { city: "Luxor",            country: "Egypt",       date: "2024", lat: 25.6872,   lng: 32.6396 },
  { city: "Chapecó",          country: "Brazil",      date: "2023", lat: -27.1,     lng: -52.615 },
  { city: "Guadalajara",      country: "Mexico",      date: "2024", lat: 20.67667,  lng: -103.34750 },
  { city: "Astana",           country: "Kazakhstan",  date: "2024", lat: 51.1694,   lng: 71.4491 },
  { city: "Salvador",         country: "Brazil",      date: "2025", lat: -12.9777,  lng: -38.5016 },
  { city: "João Pessoa",      country: "Brazil",      date: "2024", lat: -7.1195,   lng: -34.845 },
  { city: "Baku",             country: "Azerbaijan",  date: "2025", lat: 40.4093,   lng: 49.8671 },
  { city: "Washington, D.C.", country: "USA",         date: "2024", lat: 38.9072,   lng: -77.0369 },
  { city: "Campinas",         country: "Brazil",      date: "2020", lat: -22.9056,  lng: -47.0608 },
  { city: "Santiago",         country: "Chile",       date: "2026", lat: -33.4489,  lng: -70.6693 },
];

function FitToMarkers({ points }: { points: Visit[] }) {
  const map = useMap();
  useEffect(() => {
    if (!points.length) return;
    const bounds = L.latLngBounds(points.map((p) => [p.lat, p.lng] as [number, number]));
    map.fitBounds(bounds, { padding: [20, 20], maxZoom: 6 });
  }, [map, points]);
  return null;
}

function AutoResize() {
  const map = useMap();
  const containerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    containerRef.current = map.getContainer();
    const ro = new ResizeObserver(() => map.invalidateSize({ animate: false }));
    if (containerRef.current) ro.observe(containerRef.current);

    const t1 = setTimeout(() => map.invalidateSize(false), 0);
    const t2 = setTimeout(() => map.invalidateSize(false), 250);
    const onWin = () => map.invalidateSize(false);
    window.addEventListener("resize", onWin);

    return () => {
      window.removeEventListener("resize", onWin);
      clearTimeout(t1);
      clearTimeout(t2);
      ro.disconnect();
    };
  }, [map]);

  return null;
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="flex items-center justify-between rounded-lg bg-[var(--surface-2)] border border-[var(--border)] p-3 text-sm">
      <span className="text-[var(--muted)]">{label}</span>
      <span className="font-semibold text-[var(--text)]">{value}</span>
    </div>
  );
}

export default function CuriosityMap({ theme }: { theme: "dark" | "light" }) {
  const stats = useMemo(() => {
    const cities = VISITS.length;
    const countries = new Set(VISITS.map((v) => v.country)).size;
    const years = VISITS.map((v) => Number(v.date)).filter((n) => !Number.isNaN(n));
    const first = Math.min(...years);
    const last = Math.max(...years);
    return { cities, countries, first, last };
  }, []);

  const center: LatLngExpression = [15, 0];

  return (
    <div>
      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <Stat label="Countries" value={stats.countries} />
        <Stat label="Cities"    value={stats.cities} />
        <Stat label="First trip" value={stats.first} />
        <Stat label="Latest trip" value={stats.last} />
      </div>

      <div className="overflow-hidden rounded-lg border border-[var(--border)]">
        <MapContainer
          className="h-[420px] w-full"
          center={center}
          zoom={2}
          minZoom={1}
          maxZoom={10}
          scrollWheelZoom={false}
          worldCopyJump={false}
          maxBounds={[[-90, -180], [90, 180]]}
          maxBoundsViscosity={1.0}
        >
          <TileLayer
            key={theme}
            url={
              theme === "dark"
                ? "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"
                : "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}"
            }
            attribution='Tiles &copy; <a href="https://www.esri.com">Esri</a> &mdash; Esri, HERE, Garmin, &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          />
          <AutoResize />
          <FitToMarkers points={VISITS} />
          {VISITS.map((v, index) => (
            <Marker
              key={`${v.city}-${v.date}`}
              position={[v.lat, v.lng]}
              icon={createCustomIcon(index, theme)}
            >
              <Tooltip direction="top" offset={[0, -8]} opacity={0.95}>
                <div className="text-sm">
                  <div className="font-semibold">{v.city}</div>
                  <div className="text-xs" style={{ color: "var(--muted)" }}>
                    {v.country} · {v.date}
                  </div>
                </div>
              </Tooltip>
            </Marker>
          ))}
        </MapContainer>
      </div>
    </div>
  );
}
