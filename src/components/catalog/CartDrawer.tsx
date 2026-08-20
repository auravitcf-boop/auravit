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
    <div className="fixed inset-0 z-50 flex justify-end bg-black/20">
      <div className="w-full max-w-md bg-background border-l h-full flex flex-col">
        <header className="p-4 border-b flex items-center justify-between">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <ShoppingBag size={20} /> Carrinho
          </h2>
          <button onClick={onClose}><X size={20} /></button>
        </header>
        <div className="flex-1 overflow-auto p-4 space-y-4">
          {lines.length === 0 ? <p>Seu carrinho está vazio.</p> : (
            lines.map((l: any) => (
              <div key={l.key} className="flex gap-3 border-b pb-4">
                <img src={l.product.image} className="w-16 h-16 object-cover" />
                <div className="flex-1">
                  <p className="font-bold">{l.name}</p>
                  <p className="text-sm">{brl(l.price)}</p>
                  <div className="flex items-center gap-2 mt-2">
                    <button onClick={() => setQty(l.key, l.qty - 1)}>-</button>
                    <span>{l.qty}</span>
                    <button onClick={() => setQty(l.key, l.qty + 1)}>+</button>
                  </div>
                </div>
                <p className="font-bold">{brl(l.price * l.qty)}</p>
              </div>
            ))
          )}
        </div>
        {lines.length > 0 && (
          <footer className="p-4 border-t space-y-4">
            <div className="flex justify-between font-bold">
              <span>Total</span>
              <span>{brl(total)}</span>
            </div>
            <Button className="w-full" onClick={() => { onClose(); navigate({ to: "/checkout" }); }}>
              Finalizar Pedido
            </Button>
          </footer>
        )}
      </div>
    </div>
  );
}
