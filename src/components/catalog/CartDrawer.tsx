import { useEffect, useMemo, useState } from "react";
import { Check, Loader2, LocateFixed, Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";
import { cartStorage } from "@/services/storage";
import { effectivePrice, parseCartKey, type Product } from "@/types";
import { brl } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { useProducts } from "@/hooks/useDb";

function useCart(): Record<string, number> {
  const [cart, setCart] = useState<Record<string, number>>({});
  useEffect(() => {
    setCart(cartStorage.get());
    const handler = () => setCart(cartStorage.get());
    window.addEventListener("auravit:auravit:cart", handler as EventListener);
    return () => window.removeEventListener("auravit:auravit:cart", handler as EventListener);
  }, []);
  return cart;
}

type Line = { key: string; product: Product; qty: number; price: number; name: string; variantLabel: string };

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const cart = useCart();
  const navigate = useNavigate();
  const { data: products = [] } = useProducts(true);

  const lines = useMemo<Line[]>(() => {
    return Object.entries(cart)
      .map(([key, qty]) => {
        const { productId, variant } = parseCartKey(key);
        const product = products.find((x) => x.id === productId);
        if (!product) return null;
        const price =
          variant === "unit"
            ? effectivePrice(product.ampoulePrice, product.ampoulePromoPrice)
            : effectivePrice(product.price, product.promoPrice);
        return {
          key,
          product,
          qty,
          price,
          name: product.name,
          variantLabel: variant === "unit" ? "Ampola" : "Caixa",
        };
      })
      .filter(Boolean) as Line[];
  }, [cart, products]);

  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
  const itemCount = lines.reduce((s, l) => s + l.qty, 0);

  const setQty = (key: string, qty: number) => {
    const c = { ...cartStorage.get() };
    if (qty <= 0) delete c[key];
    else c[key] = qty;
    cartStorage.set(c);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex justify-end">
      <div
        onClick={onClose}
        className="absolute inset-0 bg-foreground/35 backdrop-blur-[4px] animate-in fade-in duration-300"
        aria-hidden
      />
      <aside
        role="dialog"
        aria-label="Carrinho de compras"
        className="relative flex bg-background h-full w-full max-w-md flex-col !rounded-none !border-y-0 !border-r-0 animate-in slide-in-from-right duration-300"
      >
        <header className="flex items-center justify-between gap-4 px-6 pb-4 pt-6">
          <div className="flex items-center gap-3">
            <h2 className="font-display text-2xl font-bold leading-tight text-foreground">Seu carrinho</h2>
            {itemCount > 0 && (
              <span className="rounded-lg bg-primary/10 px-2.5 py-0.5 text-sm font-bold tabular-nums text-primary">
                {itemCount}
              </span>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar carrinho"
            className="rounded-full p-2 text-foreground transition hover:bg-muted"
          >
            <X size={22} />
          </button>
        </header>

        <div className="custom-scrollbar flex-1 overflow-auto px-6">
          {lines.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
              <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-primary/5 ring-1 ring-primary/10">
                <ShoppingBag className="h-9 w-9 text-primary/40" />
              </div>
              <p className="font-display text-base font-bold text-foreground">Seu carrinho está vazio</p>
              <p className="mt-1 text-sm text-muted-foreground">Explore o catálogo e adicione seus produtos.</p>
              <Button variant="outline" onClick={onClose} className="mt-6 h-11 rounded-full px-6 font-semibold">
                Ver catálogo
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border border-b border-border">
              {lines.map((l) => (
                <li key={l.key} className="flex gap-4 py-5">
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-muted">
                    <img src={l.product.image} alt={l.name} loading="lazy" className="h-full w-full object-cover" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <p className="truncate text-base font-bold leading-tight text-foreground">{l.name}</p>
                      <button
                        onClick={() => setQty(l.key, 0)}
                        aria-label={`Remover ${l.name}`}
                        className="shrink-0 rounded-full p-1 text-foreground/70 transition hover:bg-destructive/10 hover:text-destructive"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {l.variantLabel} · {brl(l.price)} cada
                    </p>
                    <div className="mt-3 flex items-center justify-between gap-2">
                      <div className="inline-flex items-center rounded-full bg-muted p-0.5">
                        <button
                          onClick={() => setQty(l.key, l.qty - 1)}
                          aria-label="Diminuir quantidade"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-foreground transition hover:bg-background"
                        >
                          <Minus size={14} />
                        </button>
                        <span className="w-7 text-center text-sm font-bold tabular-nums text-foreground">{l.qty}</span>
                        <button
                          onClick={() => setQty(l.key, l.qty + 1)}
                          aria-label="Aumentar quantidade"
                          className="flex h-8 w-8 items-center justify-center rounded-full text-foreground transition hover:bg-background"
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      <p className="font-display text-base font-bold tabular-nums text-foreground">
                        {brl(l.price * l.qty)}
                      </p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 && (
          <footer className="p-3 sm:p-4">
            <div className="relative overflow-hidden rounded-2xl brand-gradient p-5 text-primary-foreground shadow-none">
              <div
                className="pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-30"
                style={{
                  backgroundImage: "radial-gradient(currentColor 1px, transparent 1px)",
                  backgroundSize: "12px 12px",
                  maskImage: "linear-gradient(to left, black, transparent)",
                }}
              />
              <div className="relative flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-sm opacity-90">Total</p>
                  <p className="truncate font-display text-2xl font-bold tabular-nums sm:text-3xl">{brl(total)}</p>
                </div>
                <Button
                  variant="secondary"
                  className="h-12 shrink-0 rounded-xl bg-background px-5 text-base font-bold text-primary shadow-none hover:bg-background/90"
                  onClick={() => {
                    onClose();
                    navigate({ to: "/checkout" });
                  }}
                >
                  Finalizar pedido
                </Button>
              </div>
            </div>
          </footer>
        )}
      </aside>
    </div>
  );
}

/* ---------- Botão de localização (checkout e link do pedido) ---------- */

export type GeoPoint = { lat: number; lng: number; accuracy: number };

export type GeoAddress = {
  cep?: string;
  street?: string;
  number?: string;
  district?: string;
  city?: string;
  state?: string;
};

const UF: Record<string, string> = {
  acre: "AC",
  alagoas: "AL",
  amapá: "AP",
  amazonas: "AM",
  bahia: "BA",
  ceará: "CE",
  "distrito federal": "DF",
  "espírito santo": "ES",
  goiás: "GO",
  maranhão: "MA",
  "mato grosso": "MT",
  "mato grosso do sul": "MS",
  "minas gerais": "MG",
  pará: "PA",
  paraíba: "PB",
  paraná: "PR",
  pernambuco: "PE",
  piauí: "PI",
  "rio de janeiro": "RJ",
  "rio grande do norte": "RN",
  "rio grande do sul": "RS",
  rondônia: "RO",
  roraima: "RR",
  "santa catarina": "SC",
  "são paulo": "SP",
  sergipe: "SE",
  tocantins: "TO",
};

export function mapsPointLink(lat: number, lng: number) {
  return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
}

/** Converte coordenadas em endereço (OpenStreetMap). Falha em silêncio. */
async function reverseGeocode(lat: number, lng: number): Promise<GeoAddress> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1&accept-language=pt-BR`,
    );
    if (!res.ok) return {};
    const a = ((await res.json()) as { address?: Record<string, string> }).address ?? {};
    const stateCode = (a["ISO3166-2-lvl4"] ?? "").split("-")[1] || UF[(a.state ?? "").toLowerCase()] || "";
    return {
      cep: (a.postcode ?? "").replace(/\D/g, "").length === 8 ? a.postcode : undefined,
      street: a.road || a.pedestrian || a.residential || undefined,
      number: a.house_number || undefined,
      district: a.suburb || a.neighbourhood || a.quarter || a.city_district || undefined,
      city: a.city || a.town || a.village || a.municipality || undefined,
      state: stateCode || undefined,
    };
  } catch {
    return {};
  }
}

/**
 * Botão "Usar minha localização atual": pega o GPS com alta precisão (como o WhatsApp),
 * devolve as coordenadas e tenta preencher o endereço.
 */
export function UseLocationButton({
  point,
  onLocated,
}: {
  point: GeoPoint | null;
  onLocated: (p: GeoPoint, addr: GeoAddress) => void;
}) {
  const [loading, setLoading] = useState(false);

  const locate = () => {
    if (!("geolocation" in navigator)) {
      toast.error("Seu navegador não permite usar a localização.");
      return;
    }
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: Math.round(pos.coords.accuracy) };
        const addr = await reverseGeocode(p.lat, p.lng);
        onLocated(p, addr);
        setLoading(false);
        toast.success("Localização salva. Confira o número e o complemento.");
      },
      (err) => {
        setLoading(false);
        toast.error(
          err.code === err.PERMISSION_DENIED
            ? "Permita o acesso à localização nas configurações do navegador."
            : "Não foi possível obter sua localização. Tente novamente.",
        );
      },
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 },
    );
  };

  return (
    <div className="rounded-2xl border border-primary/30 bg-primary/5 p-3">
      <Button
        type="button"
        variant="outline"
        onClick={locate}
        disabled={loading}
        className="h-11 w-full rounded-xl border-primary/40 font-semibold text-primary"
      >
        {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LocateFixed className="mr-2 h-4 w-4" />}
        {point ? "Atualizar minha localização" : "Usar minha localização atual"}
      </Button>
      {point ? (
        <p className="mt-2 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <Check className="h-3.5 w-3.5 text-emerald-500" />
          <span>Localização salva{point.accuracy > 0 ? ` (precisão de ~${point.accuracy} m)` : ""}</span>
          <a
            href={mapsPointLink(point.lat, point.lng)}
            target="_blank"
            rel="noreferrer"
            className="font-semibold text-primary underline"
          >
            Ver no mapa
          </a>
        </p>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">
          Esteja no local da entrega. Ajuda o entregador a chegar no ponto exato.
        </p>
      )}
    </div>
  );
}
