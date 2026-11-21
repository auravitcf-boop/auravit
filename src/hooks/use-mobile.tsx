import * as React from "react";
import { pointStatus, fmtDistance, type PickupPoint } from "@/utils/tracking";

const MOBILE_BREAKPOINT = 768;

export function useIsMobile() {
  const [isMobile, setIsMobile] = React.useState<boolean | undefined>(undefined);

  React.useEffect(() => {
    const mql = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const onChange = () => {
      setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    };
    mql.addEventListener("change", onChange);
    setIsMobile(window.innerWidth < MOBILE_BREAKPOINT);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  return !!isMobile;
}

/* ---------------------------------------------------------------------------
 * Pontos de retirada: mapa e linha da lista, usados no checkout e em /pontos.
 * Ficam aqui porque o editor do Lovable não cria arquivos novos; este arquivo
 * só depende do React, então não pesa nas outras páginas.
 * ------------------------------------------------------------------------- */

const LEAFLET = "https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/";
let leafletPromise: Promise<any> | null = null;

/** Carrega o Leaflet (mapa) só quando um mapa aparece na tela. */
export function loadLeaflet(): Promise<any> {
  const w = window as any;
  if (w.L?.map) return Promise.resolve(w.L);
  if (!leafletPromise)
    leafletPromise = new Promise((resolve, reject) => {
      const css = document.createElement("link");
      css.rel = "stylesheet";
      css.href = `${LEAFLET}leaflet.min.css`;
      document.head.appendChild(css);
      const js = document.createElement("script");
      js.src = `${LEAFLET}leaflet.min.js`;
      js.async = true;
      js.onload = () => resolve(w.L);
      js.onerror = () => {
        leafletPromise = null;
        reject(new Error("leaflet"));
      };
      document.head.appendChild(js);
    });
  return leafletPromise;
}

/* ---- Google Maps: usado quando o segredo GOOGLE_MAPS_KEY existe; senão, o mapa aberto (Leaflet). ---- */

let mapsKeyPromise: Promise<string | null> | null = null;
/** Busca a chave uma vez por visita (null = sem Google, usa o mapa aberto). */
export function getMapsKey(): Promise<string | null> {
  if (!mapsKeyPromise)
    mapsKeyPromise = import("@/lib/tracking.functions")
      .then((m) => m.pickupMapsKey())
      .then((r) => r?.key ?? null)
      .catch(() => null);
  return mapsKeyPromise;
}

let googlePromise: Promise<any> | null = null;
const GMAPS_FAILED = "auravit-gmaps-failed";
/** Carrega o Google Maps só quando um mapa ou busca de endereço precisa dele. */
export function loadGoogleMaps(key: string): Promise<any> {
  const w = window as any;
  if (w.__gmapsBroken) return Promise.reject(new Error("google"));
  if (w.google?.maps?.Map) return Promise.resolve(w.google.maps);
  if (!googlePromise)
    googlePromise = new Promise((resolve, reject) => {
      w.__auravitGmaps = () => resolve(w.google.maps);
      // Chave recusada pelo Google (site não liberado, cobrança desligada…): volta ao mapa aberto.
      w.gm_authFailure = () => {
        w.__gmapsBroken = true;
        window.dispatchEvent(new Event(GMAPS_FAILED));
      };
      const js = document.createElement("script");
      js.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&language=pt-BR&region=BR&callback=__auravitGmaps`;
      js.async = true;
      js.onerror = () => {
        googlePromise = null;
        reject(new Error("google"));
      };
      document.head.appendChild(js);
    });
  return googlePromise;
}

/** Latitude e longitude de um endereço com número pelo Google (null se não houver chave ou não achar). */
export async function geocodeAddress(address: string): Promise<{ lat: number; lng: number } | null> {
  const key = await getMapsKey();
  if (!key) return null;
  try {
    const g = await loadGoogleMaps(key);
    const { results } = await new g.Geocoder().geocode({
      address,
      region: "br",
      componentRestrictions: { country: "BR" },
    });
    const loc = results?.[0]?.geometry?.location;
    return loc ? { lat: loc.lat(), lng: loc.lng() } : null;
  } catch {
    return null;
  }
}

const PRIMARY = "#0870c9";
/** Pino numerado em SVG (mesmo desenho do mapa aberto). */
const pinIcon = (g: any, n: number, on: boolean) => ({
  url:
    "data:image/svg+xml;charset=UTF-8," +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="40" viewBox="0 0 32 40"><path d="M16 38.5S29.5 24.5 29.5 15A13.5 13.5 0 1 0 2.5 15C2.5 24.5 16 38.5 16 38.5Z" fill="${on ? PRIMARY : "#fff"}" stroke="${PRIMARY}" stroke-width="2.5"/><text x="16" y="19.5" text-anchor="middle" font-family="Manrope,Arial,sans-serif" font-size="13" font-weight="800" fill="${on ? "#fff" : PRIMARY}">${n}</text></svg>`,
    ),
  scaledSize: new g.Size(on ? 36 : 32, on ? 45 : 40),
  anchor: new g.Point(on ? 18 : 16, on ? 45 : 40),
});

type MapProps = {
  points: PickupPoint[];
  origin: { lat: number; lng: number } | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  className?: string;
};

/** Mapa com os pontos numerados: Google Maps quando há chave; senão, o mapa aberto. */
export function PickupMap(props: MapProps) {
  const [engine, setEngine] = React.useState<"google" | "leaflet" | null>(null);
  React.useEffect(() => {
    let alive = true;
    void getMapsKey().then((k) => alive && setEngine(k && !(window as any).__gmapsBroken ? "google" : "leaflet"));
    const fail = () => setEngine("leaflet");
    window.addEventListener(GMAPS_FAILED, fail);
    return () => {
      alive = false;
      window.removeEventListener(GMAPS_FAILED, fail);
    };
  }, []);
  if (engine === "google") return <GooglePickupMap {...props} onFail={() => setEngine("leaflet")} />;
  if (engine === "leaflet") return <LeafletPickupMap {...props} />;
  return <div className={`relative z-0 bg-[#e8eef5] ${props.className ?? ""}`} />;
}

function GooglePickupMap({
  points,
  origin,
  selectedId,
  onSelect,
  onFail,
  className = "",
}: MapProps & { onFail: () => void }) {
  const box = React.useRef<HTMLDivElement>(null);
  const map = React.useRef<any>(null);
  const marks = React.useRef(new Map<string, any>());
  const you = React.useRef<any>(null);
  const select = React.useRef(onSelect);
  select.current = onSelect;
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    getMapsKey()
      .then((k) => (k ? loadGoogleMaps(k) : Promise.reject(new Error("sem chave"))))
      .then((g) => {
        if (!alive || !box.current || map.current) return;
        map.current = new g.Map(box.current, {
          center: { lat: -22.9, lng: -43.1 },
          zoom: 10,
          disableDefaultUI: true,
          zoomControl: true,
          clickableIcons: false,
          gestureHandling: "greedy",
          styles: [{ featureType: "poi.business", stylers: [{ visibility: "off" }] }],
        });
        setReady(true);
      })
      .catch(() => alive && onFail());
    const all = marks.current;
    return () => {
      alive = false;
      all.forEach((m) => m.setMap(null));
      all.clear();
      you.current?.setMap(null);
      map.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Desenha os pinos de novo quando a lista muda.
  React.useEffect(() => {
    const m = map.current;
    const g = (window as any).google?.maps;
    if (!ready || !m || !g) return;
    marks.current.forEach((mk) => mk.setMap(null));
    marks.current.clear();
    you.current?.setMap(null);
    you.current = origin
      ? new g.Marker({
          map: m,
          position: origin,
          title: "Você está aqui",
          zIndex: 5,
          icon: {
            path: g.SymbolPath.CIRCLE,
            scale: 8,
            fillColor: PRIMARY,
            fillOpacity: 1,
            strokeColor: "#fff",
            strokeWeight: 3,
          },
        })
      : null;
    points.forEach((p, i) => {
      const mk = new g.Marker({
        map: m,
        position: { lat: p.lat, lng: p.lng },
        title: p.nome,
        icon: pinIcon(g, i + 1, p.id === selectedId),
        zIndex: 10,
      });
      mk.addListener("click", () => select.current(p.id));
      marks.current.set(p.id, mk);
    });
    const pts = points.map((p) => ({ lat: p.lat, lng: p.lng }));
    if (origin) pts.push(origin);
    if (pts.length > 1) {
      const b = new g.LatLngBounds();
      pts.forEach((p) => b.extend(p));
      m.fitBounds(b, 48);
      g.event.addListenerOnce(m, "idle", () => m.getZoom() > 16 && m.setZoom(16));
    } else if (pts.length === 1) {
      m.setCenter(pts[0]);
      m.setZoom(15);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, points, origin]);

  // Destaca o ponto escolhido e leva o mapa até ele.
  React.useEffect(() => {
    const m = map.current;
    const g = (window as any).google?.maps;
    if (!ready || !m || !g) return;
    points.forEach((p, i) => {
      const mk = marks.current.get(p.id);
      mk?.setIcon(pinIcon(g, i + 1, p.id === selectedId));
      mk?.setZIndex(p.id === selectedId ? 100 : 10);
    });
    const sel = points.find((p) => p.id === selectedId);
    if (sel) {
      m.panTo({ lat: sel.lat, lng: sel.lng });
      if (m.getZoom() < 15) m.setZoom(15);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, selectedId]);

  return (
    <div className={`relative z-0 bg-[#e8eef5] ${className}`}>
      <div ref={box} className="absolute inset-0" />
    </div>
  );
}

const pinHtml = (n: number, on: boolean) =>
  `<div class="grid h-[30px] w-[30px] -rotate-45 place-items-center rounded-[50%_50%_50%_4px] border-2 border-primary shadow-[0_4px_12px_rgba(15,39,64,0.25)] ${on ? "scale-110 bg-primary" : "bg-white"}"><span class="rotate-45 text-[12px] font-extrabold ${on ? "text-white" : "text-primary"}">${n}</span></div>`;
const YOU_HTML =
  '<div class="h-4 w-4 rounded-full border-[3px] border-white bg-primary shadow-[0_0_0_6px_rgba(8,112,201,0.2)]"></div>';
const DEFAULT_CENTER: [number, number] = [-22.9, -43.1];

/** Mapa aberto (OpenStreetMap), usado quando não há chave do Google. */
function LeafletPickupMap({
  points,
  origin,
  selectedId,
  onSelect,
  className = "",
}: {
  points: PickupPoint[];
  origin: { lat: number; lng: number } | null;
  selectedId: string | null;
  onSelect: (id: string) => void;
  className?: string;
}) {
  const box = React.useRef<HTMLDivElement>(null);
  const map = React.useRef<any>(null);
  const layer = React.useRef<any>(null);
  const marks = React.useRef(new Map<string, any>());
  const select = React.useRef(onSelect);
  select.current = onSelect;
  const [ready, setReady] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    let ro: ResizeObserver | null = null;
    loadLeaflet()
      .then((L) => {
        if (!alive || !box.current || map.current) return;
        const m = L.map(box.current, { zoomControl: false }).setView(DEFAULT_CENTER, 10);
        L.control.zoom({ position: "bottomright" }).addTo(m);
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "© OpenStreetMap",
        }).addTo(m);
        layer.current = L.layerGroup().addTo(m);
        map.current = m;
        ro = new ResizeObserver(() => m.invalidateSize());
        ro.observe(box.current);
        setReady(true);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      ro?.disconnect();
      map.current?.remove();
      map.current = null;
      marks.current.clear();
    };
  }, []);

  // Desenha os pinos de novo quando a lista muda.
  React.useEffect(() => {
    const m = map.current;
    const L = (window as any).L;
    if (!ready || !m || !L) return;
    layer.current.clearLayers();
    marks.current.clear();
    if (origin)
      L.marker([origin.lat, origin.lng], {
        icon: L.divIcon({ className: "", html: YOU_HTML, iconSize: [16, 16], iconAnchor: [8, 8] }),
        keyboard: false,
      })
        .bindTooltip("Você está aqui")
        .addTo(layer.current);
    points.forEach((p, i) => {
      const mk = L.marker([p.lat, p.lng], {
        title: p.nome,
        icon: L.divIcon({
          className: "",
          html: pinHtml(i + 1, p.id === selectedId),
          iconSize: [30, 30],
          iconAnchor: [15, 30],
        }),
      })
        .on("click", () => select.current(p.id))
        .addTo(layer.current);
      marks.current.set(p.id, mk);
    });
    const pts = points.map((p) => [p.lat, p.lng] as [number, number]);
    if (origin) pts.push([origin.lat, origin.lng]);
    m.invalidateSize();
    if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { padding: [40, 40], maxZoom: 16 });
    else if (pts.length === 1) m.setView(pts[0], 15);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, points, origin]);

  // Destaca o ponto escolhido e leva o mapa até ele.
  React.useEffect(() => {
    const m = map.current;
    const L = (window as any).L;
    if (!ready || !m || !L) return;
    points.forEach((p, i) =>
      marks.current
        .get(p.id)
        ?.setIcon(
          L.divIcon({
            className: "",
            html: pinHtml(i + 1, p.id === selectedId),
            iconSize: [30, 30],
            iconAnchor: [15, 30],
          }),
        )
        .setZIndexOffset(p.id === selectedId ? 1000 : 0),
    );
    const sel = points.find((p) => p.id === selectedId);
    if (sel) m.flyTo([sel.lat, sel.lng], Math.max(m.getZoom(), 15), { duration: 0.5 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, selectedId]);

  return (
    <div className={`relative z-0 bg-[#e8eef5] ${className}`}>
      <div ref={box} className="absolute inset-0" />
      {failed && (
        <p className="absolute inset-0 grid place-items-center p-6 text-center text-sm text-muted-foreground">
          Não foi possível carregar o mapa.
        </p>
      )}
    </div>
  );
}

/** "Aberto · fecha às 18:00" (verde) ou "Fechado · abre amanhã às 09:00" (laranja). */
export function PickupStatus({ point, className = "" }: { point: PickupPoint; className?: string }) {
  const s = pointStatus(point.horas);
  return (
    <span
      className={`inline-flex items-center gap-1.5 text-[12px] font-bold ${s.open ? "text-emerald-600" : "text-amber-700"} ${className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {s.label}
      {s.detail && <span className="font-semibold text-muted-foreground">· {s.detail}</span>}
    </span>
  );
}

/** Linha da lista: número (igual ao do pino), nome, endereço, situação e distância. */
export function PickupRow({
  point,
  n,
  selected,
  onClick,
}: {
  point: PickupPoint;
  n: number;
  selected: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`grid w-full grid-cols-[28px_minmax(0,1fr)_auto] items-start gap-3 border-b border-border px-5 py-3.5 text-left transition-colors ${
        selected ? "bg-primary/[0.06] shadow-[inset_3px_0_0_var(--primary)]" : "hover:bg-secondary/60"
      }`}
    >
      <span
        className={`mt-px grid h-[26px] w-[26px] place-items-center rounded-full border-[1.5px] border-primary text-[12px] font-extrabold ${
          selected ? "bg-primary text-primary-foreground" : "text-primary"
        }`}
      >
        {n}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-[14.5px] font-bold text-foreground">{point.nome}</span>
        <span className="mt-0.5 block truncate text-[13px] text-muted-foreground">
          {point.rua}, {point.bairro.split(",")[0]}
        </span>
        <PickupStatus point={point} className="mt-1.5" />
      </span>
      <span className="mt-0.5 whitespace-nowrap text-[13px] font-bold text-foreground">
        {fmtDistance(point.distancia)}
      </span>
    </button>
  );
}
