import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, ShieldCheck, ShoppingBag, Trash2, Truck, X } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { cartStorage } from "@/services/storage";
import { parseCartKey, type Product } from "@/types";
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
        const price = variant === "unit" ? product.ampoulePrice || 0 : product.price;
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
        className="absolute inset-0 bg-slate-950/35 backdrop-blur-[4px] animate-in fade-in duration-300"
        aria-hidden
      />
      <aside
        role="dialog"
        aria-label="Carrinho de compras"
        className="glass-strong relative flex h-full w-full max-w-md flex-col !rounded-none !border-y-0 !border-r-0 animate-in slide-in-from-right duration-300"
      >
        <header className="relative overflow-hidden border-b border-white/50 px-6 py-5">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(520px_180px_at_10%_-40%,rgba(8,112,201,0.18),transparent_70%)]" />
          <div className="relative flex items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/10 text-primary ring-1 ring-primary/15">
                <ShoppingBag size={20} />
              </span>
              <div>
                <h2 className="font-display text-lg font-bold leading-tight text-foreground">Seu carrinho</h2>
                <p className="text-xs text-muted-foreground">
                  {itemCount === 0 ? "Nenhum item adicionado" : `${itemCount} ${itemCount === 1 ? "item" : "itens"} selecionados`}
                </p>
              </div>
            </div>
            <button
              onClick={onClose}
              aria-label="Fechar carrinho"
              className="rounded-full border border-white/60 bg-white/60 p-2 text-muted-foreground transition hover:bg-white hover:text-foreground"
            >
              <X size={18} />
            </button>
          </div>
        </header>

        <div className="custom-scrollbar flex-1 space-y-3 overflow-auto px-5 py-5">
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
                className="mt-6 h-11 rounded-full border-white/70 bg-white/60 px-6 font-semibold backdrop-blur hover:bg-white"
              >
                Ver catálogo
              </Button>
            </div>
          ) : (
            lines.map((l) => (
              <div
                key={l.key}
                className="glass-surface group relative flex gap-4 rounded-2xl p-3 transition duration-300 hover:shadow-[var(--glass-shadow-lg)]"
              >
                <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white/70 ring-1 ring-white/60">
                  <img src={l.product.image} alt={l.name} loading="lazy" className="h-full w-full object-cover" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <p className="truncate text-sm font-bold leading-tight text-foreground">{l.name}</p>
                    <button
                      onClick={() => setQty(l.key, 0)}
                      aria-label={`Remover ${l.name}`}
                      className="shrink-0 rounded-full p-1.5 text-muted-foreground/60 opacity-0 transition hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100 focus-visible:opacity-100"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                  <span className="mt-1 inline-flex items-center rounded-full bg-primary/8 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary ring-1 ring-primary/12">
                    {l.variantLabel}
                  </span>
                  <div className="mt-2.5 flex items-center justify-between gap-2">
                    <div className="inline-flex items-center gap-1 rounded-full border border-white/70 bg-white/70 p-0.5">
                      <button
                        onClick={() => setQty(l.key, l.qty - 1)}
                        aria-label="Diminuir quantidade"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition hover:bg-primary/10 hover:text-primary"
                      >
                        <Minus size={13} />
                      </button>
                      <span className="w-6 text-center text-xs font-bold tabular-nums text-foreground">{l.qty}</span>
                      <button
                        onClick={() => setQty(l.key, l.qty + 1)}
                        aria-label="Aumentar quantidade"
                        className="flex h-7 w-7 items-center justify-center rounded-full text-muted-foreground transition hover:bg-primary/10 hover:text-primary"
                      >
                        <Plus size={13} />
                      </button>
                    </div>
                    <div className="text-right">
                      <p className="font-display text-sm font-bold tabular-nums text-foreground">{brl(l.price * l.qty)}</p>
                      {l.qty > 1 && <p className="text-[10px] text-muted-foreground">{brl(l.price)} cada</p>}
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {lines.length > 0 && (
          <footer className="space-y-4 border-t border-white/50 bg-white/40 p-6 backdrop-blur-xl">
            <div className="space-y-1.5 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="font-display text-xl font-bold tabular-nums text-foreground">{brl(total)}</span>
              </div>
              <p className="text-[11px] text-muted-foreground">Frete e seguro são calculados no checkout.</p>
            </div>

            <Button
              className="h-12 w-full rounded-full text-base font-bold shadow-[0_16px_34px_-18px_rgba(8,112,201,0.95)] transition hover:scale-[1.01] active:scale-[0.99]"
              onClick={() => {
                onClose();
                navigate({ to: "/checkout" });
              }}
            >
              Finalizar pedido
            </Button>

            <div className="flex items-center justify-center gap-5 text-[11px] font-medium text-muted-foreground">
              <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3.5 w-3.5 text-primary/70" /> Compra segura</span>
              <span className="inline-flex items-center gap-1.5"><Truck className="h-3.5 w-3.5 text-primary/70" /> Rastreio em 48h</span>
            </div>
          </footer>
        )}
      </aside>
    </div>
  );
}
