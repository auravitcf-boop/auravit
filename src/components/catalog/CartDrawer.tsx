import { useEffect, useMemo, useState } from "react";
import { ShoppingBag, X } from "lucide-react";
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

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const cart = useCart();
  const navigate = useNavigate();
  const { data: products = [] } = useProducts(true);

  const lines = useMemo(() => {
    return Object.entries(cart).map(([key, qty]) => {
      const { productId, variant } = parseCartKey(key);
      const product = products.find((x) => x.id === productId);
      if (!product) return null;
      const price = variant === "unit" ? (product.ampoulePrice || 0) : product.price;
      return { key, product, qty, price, name: variant === "unit" ? `${product.name} (Ampola)` : `${product.name} (Caixa)` };
    }).filter(Boolean);
  }, [cart, products]);

  const total = lines.reduce((s, l: any) => s + l.price * l.qty, 0);

  const setQty = (key: string, qty: number) => {
    const c = { ...cartStorage.get() };
    if (qty <= 0) delete c[key]; else c[key] = qty;
    cartStorage.set(c);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[60] flex justify-end bg-slate-900/25 backdrop-blur-[3px] transition-all duration-300">
      <div className="glass-strong flex h-full w-full max-w-md flex-col !rounded-none !border-y-0 !border-r-0 animate-in slide-in-from-right duration-300">
        <header className="flex items-center justify-between border-b border-white/50 p-5">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
            <ShoppingBag size={20} className="text-primary" /> Seu carrinho
          </h2>
          <button
            onClick={onClose}
            aria-label="Fechar carrinho"
            className="rounded-full p-2 text-muted-foreground transition hover:bg-white/70 hover:text-foreground"
          >
            <X size={20} />
          </button>
        </header>
        <div className="flex-1 space-y-3 overflow-auto p-4">
          {lines.length === 0 ? (
            <p className="py-16 text-center text-sm text-muted-foreground">Seu carrinho está vazio.</p>
          ) : (
            lines.map((l: any) => (
              <div key={l.key} className="glass-surface flex gap-4 rounded-2xl p-3">
                <img src={l.product.image} alt={l.name} className="h-16 w-16 rounded-xl object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-foreground">{l.name}</p>
                  <p className="text-xs text-muted-foreground">{brl(l.price)} cada</p>
                  <div className="mt-2 flex items-center gap-2">
                    <button
                      onClick={() => setQty(l.key, l.qty - 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-white/70 transition hover:bg-white"
                    >
                      −
                    </button>
                    <span className="w-6 text-center text-xs font-bold tabular-nums">{l.qty}</span>
                    <button
                      onClick={() => setQty(l.key, l.qty + 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-white/70 transition hover:bg-white"
                    >
                      +
                    </button>
                  </div>
                </div>
                <p className="text-sm font-bold tabular-nums text-foreground">{brl(l.price * l.qty)}</p>
              </div>
            ))
          )}
        </div>
        {lines.length > 0 && (
          <footer className="space-y-4 border-t border-white/50 p-6">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-muted-foreground">Subtotal</span>
              <span className="font-display text-xl font-bold tabular-nums text-foreground">{brl(total)}</span>
            </div>
            <p className="text-[11px] text-muted-foreground">Frete e seguro são calculados no checkout.</p>
            <Button
              className="h-12 w-full rounded-full text-base font-bold shadow-[0_16px_34px_-18px_rgba(8,112,201,0.95)]"
              onClick={() => {
                onClose();
                navigate({ to: "/checkout" });
              }}
            >
              Finalizar pedido
            </Button>
          </footer>
        )}
      </div>
    </div>
  );
}

