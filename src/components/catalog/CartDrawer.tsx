import { useEffect, useMemo, useState } from "react";
import { ArrowRight, Minus, Plus, ShoppingBag, X } from "lucide-react";
import { useNavigate } from "@tanstack/react-router";
import { cartStorage } from "@/services/storage";
import { effectivePrice, parseCartKey, stockRoom, variantLabel, type Product } from "@/types";
import { brl } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { useShopProducts } from "@/hooks/useDb";
import { toast } from "sonner";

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
  const { data: products = [] } = useShopProducts();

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

  // Remover tira o item na hora e dá alguns segundos para desfazer, sem perguntar antes.
  const removeLine = (l: Line) => {
    setQty(l.key, 0);
    toast(`${l.name} removido da sacola`, {
      action: { label: "Desfazer", onClick: () => setQty(l.key, (cartStorage.get()[l.key] ?? 0) + l.qty) },
      duration: 5000,
    });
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
        className="absolute inset-0 bg-foreground/45"
        aria-hidden
      />
      <aside
        role="dialog"
        aria-label="Carrinho de compras"
        aria-modal="true"
        className="relative flex h-full w-full max-w-[460px] flex-col bg-card"
      >
        <header className="flex shrink-0 items-center gap-3 px-6 pb-3 pt-6">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary" aria-hidden>
            <ShoppingBag size={20} strokeWidth={1.6} />
          </span>
          <div className="min-w-0">
            <h2 className="text-[23px] font-extrabold leading-tight text-foreground">Sua sacola</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {lines.length} {lines.length === 1 ? "produto" : "produtos"}
            </p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            onClick={onClose}
            aria-label="Fechar carrinho"
            className="ml-auto h-9 w-9 shrink-0 rounded-full bg-secondary text-foreground"
          >
            <X size={20} />
          </Button>
        </header>

        <div className="custom-scrollbar min-h-0 flex-1 overflow-auto px-6">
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
                <li key={l.key} className="grid grid-cols-[92px_minmax(0,1fr)] gap-[18px] py-6">
                    <div className="h-[125px] w-[92px] self-start overflow-hidden">
                      <img
                        src={l.product.image}
                        alt={l.name}
                        loading="lazy"
                        className="h-full w-full object-contain mix-blend-multiply"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-start gap-2">
                        <p className="line-clamp-2 flex-1 text-base font-extrabold leading-snug text-foreground">
                          {l.name}
                        </p>
                        <button
                          type="button"
                          onClick={() => removeLine(l)}
                          aria-label={`Remover ${l.name}`}
                          title="Remover"
                          className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-secondary text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
                        >
                          <X size={14} strokeWidth={2.4} />
                        </button>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {l.variantLabel ? `${l.variantLabel} · ` : ""}
                        {l.qty}x
                      </p>
                      <div className="mt-3.5 flex items-center justify-between gap-2">
                        <p className="text-[17px] font-extrabold tabular-nums text-foreground">{brl(l.price * l.qty)}</p>
                        <div className="inline-flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setQty(l.key, l.qty - 1)}
                            disabled={l.qty <= 1}
                            aria-label="Diminuir quantidade"
                            className="grid h-[34px] w-[34px] place-items-center rounded-[10px] border-[1.5px] border-[#d4e1ef] text-foreground transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-[#d4e1ef] disabled:hover:text-foreground"
                          >
                            <Minus size={15} strokeWidth={2.2} />
                          </button>
                          <span className="w-[22px] text-center text-[15px] font-extrabold tabular-nums text-foreground">
                            {l.qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => setQty(l.key, l.qty + 1)}
                            disabled={l.room === 0}
                            aria-label="Aumentar quantidade"
                            className="grid h-[34px] w-[34px] place-items-center rounded-[10px] border-[1.5px] border-[#d4e1ef] text-foreground transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-[#d4e1ef] disabled:hover:text-foreground"
                          >
                            <Plus size={15} strokeWidth={2.2} />
                          </button>
                        </div>
                      </div>
                      {l.room === 0 && (
                        <p className="mt-1.5 text-right text-xs font-semibold text-muted-foreground">
                          {l.qty === 1 ? "Só tem 1" : `Só tem ${l.qty}`}
                        </p>
                      )}
                    </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 && (
          <footer className="shrink-0 px-6 pb-6 pt-5">
            <div className="mb-[18px] flex flex-wrap items-center justify-between gap-2 border-t border-border pt-[18px]">
              <span className="text-sm text-muted-foreground">Total dos produtos</span>
              <strong className="text-[25px] font-extrabold tabular-nums text-foreground">{brl(total)}</strong>
            </div>
            <Button
              className="h-[52px] w-full justify-between rounded-full px-[22px] text-[15px] font-extrabold shadow-none"
              onClick={() => {
                onClose();
                navigate({ to: "/checkout" });
              }}
            >
              Ir para o carrinho
              <ArrowRight size={18} />
            </Button>
            <Button
              variant="outline"
              onClick={onClose}
              className="mt-2.5 h-12 w-full rounded-full text-[14px] font-extrabold shadow-none"
            >
              Escolher mais produtos
            </Button>
            <p className="mt-3 text-center text-[11px] text-muted-foreground">
              Pix · Frete calculado pelo CEP
            </p>
          </footer>
        )}
      </aside>
    </div>
  );
}
