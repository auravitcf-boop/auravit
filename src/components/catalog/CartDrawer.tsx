import { useEffect, useMemo, useState } from "react";
import { Lock, Minus, Plus, ShieldCheck, ShoppingBag, Truck, X } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { cartStorage } from "@/services/storage";
import { effectivePrice, parseCartKey, stockRoom, variantLabel, type Product } from "@/types";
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

type Line = {
  key: string;
  product: Product;
  qty: number;
  price: number;
  name: string;
  variantLabel: string;
  room: number | null;
};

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
          variantLabel: variantLabel(product, variant),
          room: stockRoom(product, cart, variant),
        };
      })
      .filter(Boolean) as Line[];
  }, [cart, products]);

  const total = lines.reduce((s, l) => s + l.price * l.qty, 0);

  const setQty = (key: string, qty: number) => {
    const c = { ...cartStorage.get() };
    if (qty <= 0) delete c[key];
    else c[key] = qty;
    cartStorage.set(c);
  };

  useEffect(() => {
    if (!open) return;
    window.dispatchEvent(new Event("auravit:cart-opened"));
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
        className="absolute inset-0 bg-foreground/45 animate-in fade-in duration-300"
        aria-hidden
      />
      <aside
        role="dialog"
        aria-label="Carrinho de compras"
        className="relative flex h-full w-full max-w-[400px] flex-col bg-card animate-in slide-in-from-right duration-300"
      >
        <header className="flex items-center justify-between gap-4 px-[22px] pb-1 pt-5">
          <h2 className="text-lg font-extrabold text-foreground">Carrinho</h2>
          <button
            onClick={onClose}
            aria-label="Fechar carrinho"
            className="-mr-2 rounded-full p-2 text-muted-foreground transition hover:bg-muted hover:text-foreground"
          >
            <X size={22} />
          </button>
        </header>
        {lines.length > 0 && (
          <ol
            aria-label="Etapas da compra"
            className="mx-[22px] mt-2 flex items-center gap-1.5 text-[11.5px] font-bold text-muted-foreground"
          >
            <li className="rounded-full bg-primary px-3 py-1.5 text-primary-foreground">1 · Carrinho</li>
            <li aria-hidden className="h-px flex-1 bg-border" />
            <li className="rounded-full bg-secondary px-3 py-1.5">2 · Dados</li>
            <li aria-hidden className="h-px flex-1 bg-border" />
            <li className="rounded-full bg-secondary px-3 py-1.5">3 · Confirmação</li>
          </ol>
        )}

        <div className="custom-scrollbar flex-1 overflow-auto px-[22px]">
          {lines.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-20 text-center">
              <div className="mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-primary/5 ring-1 ring-primary/10">
                <ShoppingBag className="h-9 w-9 text-primary/40" />
              </div>
              <p className="font-display text-base font-bold text-foreground">Seu carrinho está vazio</p>
              <p className="mt-1 text-sm text-muted-foreground">Explore o catálogo e adicione seus produtos.</p>
              <Button
                variant="outline"
                onClick={onClose}
                className="mt-6 h-12 rounded-full px-6 font-extrabold shadow-none"
              >
                Ver catálogo
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {lines.map((l) => (
                <li key={l.key} className="py-[18px]">
                  <div className="flex items-center gap-3">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[12px] bg-primary-soft p-1">
                      <img
                        src={l.product.image}
                        alt={l.name}
                        loading="lazy"
                        className="h-full w-full object-contain mix-blend-multiply"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-bold leading-snug text-foreground">{l.name}</p>
                      <p className="mt-0.5 text-[12.5px] text-muted-foreground">
                        {l.variantLabel ? `${l.variantLabel} · ` : ""}
                        {l.qty}x
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-extrabold tabular-nums text-foreground">
                      {brl(l.price * l.qty)}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center gap-4">
                    <div className="inline-flex h-10 items-center rounded-full border border-border">
                      <button
                        onClick={() => setQty(l.key, l.qty - 1)}
                        aria-label="Diminuir quantidade"
                        className="grid h-full w-10 place-items-center text-foreground transition hover:text-primary"
                      >
                        <Minus size={14} />
                      </button>
                      <span className="w-6 text-center text-sm font-bold tabular-nums text-foreground">{l.qty}</span>
                      <button
                        onClick={() => setQty(l.key, l.qty + 1)}
                        disabled={l.room === 0}
                        aria-label="Aumentar quantidade"
                        className="grid h-full w-10 place-items-center text-foreground transition hover:text-primary disabled:cursor-not-allowed disabled:opacity-30"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                    {l.room === 0 && (
                      <span className="text-[12px] font-semibold text-amber-700">
                        {l.qty === 1 ? "Só tem 1" : `Só tem ${l.qty}`}
                      </span>
                    )}
                    <button
                      onClick={() => setQty(l.key, 0)}
                      aria-label={`Remover ${l.name}`}
                      className="ml-auto text-[13px] font-bold text-muted-foreground transition hover:text-destructive"
                    >
                      Remover
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 && (
          <footer className="border-t border-border px-[22px] pb-[22px] pt-4">
            <div className="rounded-[18px] bg-primary-soft p-4">
              <div className="flex justify-between text-sm text-muted-foreground">
                Subtotal <b className="tabular-nums text-foreground">{brl(total)}</b>
              </div>
              <div className="mt-3 flex justify-between text-lg font-extrabold text-primary">
                Total <span className="tabular-nums">{brl(total)}</span>
              </div>
            </div>
            <Button
              className="mt-3.5 h-12 w-full rounded-full text-[15px] font-extrabold shadow-none"
              onClick={() => {
                onClose();
                navigate({ to: "/checkout" });
              }}
            >
              Finalizar pedido
            </Button>
            <Button
              variant="outline"
              onClick={onClose}
              className="mt-2.5 h-12 w-full rounded-full text-sm font-extrabold shadow-none"
            >
              Escolher mais produtos
            </Button>
            <p className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11.5px] font-bold text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" /> Produto lacrado
              </span>
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3.5 w-3.5 text-primary" /> Pix seguro
              </span>
              <span className="inline-flex items-center gap-1">
                <Truck className="h-3.5 w-3.5 text-primary" /> Frete pelo CEP
              </span>
            </p>
          </footer>
        )}
      </aside>
    </div>
  );
}
