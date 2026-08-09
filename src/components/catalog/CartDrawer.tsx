import { useEffect, useMemo, useState } from "react";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";

import { cartStorage } from "@/services/storage";
import { parseCartKey, type Product } from "@/types";
import { brl } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { useProducts } from "@/hooks/useDb";

type Line = {
  key: string; product: Product; variant: "unit" | "box";
  qty: number; unitPrice: number; displayName: string;
};

function useCart(): Record<string, number> {
  const [cart, setCart] = useState<Record<string, number>>({});
  useEffect(() => {
    setCart(cartStorage.get());
    const handler = () => setCart(cartStorage.get());
    window.addEventListener("auravit:auravit:cart", handler as EventListener);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("auravit:auravit:cart", handler as EventListener);
      window.removeEventListener("storage", handler);
    };
  }, []);
  return cart;
}

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const cart = useCart();
  const navigate = useNavigate();
  const { data: products = [] } = useProducts(true);

  const lines: Line[] = useMemo(() => {
    return Object.entries(cart).map(([key, qty]) => {
      const { productId, variant } = parseCartKey(key);
      const product = products.find((x) => x.id === productId);
      if (!product) return null;
      const isAmpoule = variant === "unit" && !!product.ampoulePrice;
      const unitPrice = isAmpoule ? (product.ampoulePrice ?? 0) : product.price;
      return {
        key, product, variant: isAmpoule ? "unit" : "box", qty, unitPrice,
        displayName: isAmpoule ? `${product.name} · Ampola` : `${product.name} · Caixa`,
      } as Line;
    }).filter(Boolean) as Line[];
  }, [cart, products]);

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);

  const setQty = (key: string, qty: number) => {
    const c = { ...cartStorage.get() };
    if (qty <= 0) delete c[key]; else c[key] = qty;
    cartStorage.set(c);
  };

  const clear = () => cartStorage.set({});

  const goCheckout = () => {
    onClose();
    navigate({ to: "/checkout" });
  };

  return (
    <>
      <div className={`fixed inset-0 z-40 bg-foreground/30 backdrop-blur-sm transition-opacity ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={onClose} />
      <aside className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col glass-strong transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`}>
        <header className="flex items-center justify-between border-b border-border/60 p-5">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-primary" />
            <h2 className="font-display text-lg">Seu carrinho</h2>
          </div>
          <button aria-label="Fechar" onClick={onClose}
            className="rounded-full p-2 text-muted-foreground hover:bg-white/70">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5">
          {lines.length === 0 ? (
            <div className="mt-16 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-primary">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <p className="mt-4 font-display text-lg">Carrinho vazio</p>
              <p className="mt-1 text-sm text-muted-foreground">Adicione produtos do catálogo.</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {lines.map((l) => (
                <li key={l.key} className="glass flex gap-3 rounded-2xl p-3 animate-fade-in">
                  <img src={l.product.image} alt={l.displayName} loading="lazy" decoding="async"
                    className="h-16 w-16 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{l.displayName}</div>
                    <div className="text-xs font-medium tabular-nums text-muted-foreground">{brl(l.unitPrice)}</div>
                    <div className="mt-2 flex items-center gap-2">
                      <button className="rounded-full border border-border bg-white/70 p-1 hover:bg-white"
                        onClick={() => setQty(l.key, l.qty - 1)} aria-label="Diminuir">
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-sm font-semibold tabular-nums">{l.qty}</span>
                      <button className="rounded-full border border-border bg-white/70 p-1 hover:bg-white"
                        onClick={() => setQty(l.key, l.qty + 1)} aria-label="Aumentar">
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button className="ml-auto rounded-full p-1 text-muted-foreground hover:text-destructive"
                        onClick={() => setQty(l.key, 0)} aria-label="Remover">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="text-right font-display text-sm font-semibold tabular-nums">{brl(l.unitPrice * l.qty)}</div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 && (
          <div className="border-t border-border/60 p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Subtotal</span>
              <span className="font-display text-lg font-bold tabular-nums">{brl(subtotal)}</span>
            </div>
            <p className="mt-1 text-[11px] text-muted-foreground">Frete e seguro são calculados no checkout.</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={clear}>Esvaziar</Button>
              <Button onClick={goCheckout} className="gradient-brand text-primary-foreground shadow-md">Finalizar</Button>
            </div>
          </div>
        )}
      </aside>
    </>
  );
}
