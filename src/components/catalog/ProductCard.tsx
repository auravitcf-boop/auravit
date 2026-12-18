import { Link, useNavigate } from "@tanstack/react-router";
import { Clock, Heart, ShoppingCart, X } from "lucide-react";
import { memo, useEffect, useRef, useState } from "react";

import { cartStorage } from "@/services/storage";
import { cartKey, effectivePrice, hasAmpouleVariant, stockHint, stockOf, stockRoom, type Product } from "@/types";

/** Pede à página para abrir o carrinho (a página que tem o carrinho escuta este evento). */
export const openCart = () => window.dispatchEvent(new CustomEvent("auravit:open-cart"));
import { brl } from "@/utils/format";
import { useAuth } from "@/hooks/useAuth";
import { useFavorites, useFavoriteMutations, useShowLowStock } from "@/hooks/useDb";
import { useCart } from "@/hooks/useCart";
import { regularListPrice } from "@/utils/catalog-sort";

export { regularListPrice };

function ProductCardComponent({ product, priority = false }: { product: Product; priority?: boolean }) {
  const navigate = useNavigate();
  const { session } = useAuth();
  const withAmpoule = hasAmpouleVariant(product);
  const boxOut = stockOf(product, "box") === 0;
  const unitOut = withAmpoule && stockOf(product, "unit") === 0;
  // Caixa e ampola à venda: o carrinho abre a escolha. Só uma delas: o carrinho já adiciona essa.
  const choose = withAmpoule && !boxOut && !unitOut;
  const variant: "unit" | "box" = withAmpoule && boxOut && !unitOut ? "unit" : "box";
  const [open, setOpen] = useState(false);
  const cart = useCart();
  const showLow = useShowLowStock();
  const boxPrice = effectivePrice(product.price, product.promoPrice);
  const unitPrice = withAmpoule ? effectivePrice(product.ampoulePrice, product.ampoulePromoPrice) : boxPrice;
  const activePrice = choose ? Math.min(boxPrice, unitPrice) : variant === "unit" ? unitPrice : boxPrice;
  const listPrice = regularListPrice(product, variant);

  const { data: favs = [] } = useFavorites();
  const { add: addFav, remove: rmFav } = useFavoriteMutations();
  const isFav = favs.some((f) => f.productId === product.id);

  const off = !choose && listPrice && listPrice > activePrice ? Math.round((1 - activePrice / listPrice) * 100) : 0;

  const variantUnavailable = stockOf(product, variant) === 0;
  const hint = choose ? "" : stockHint(product, variant, showLow);
  const soldOut = !product.available || variantUnavailable;
  const preorder = product.stock === "preorder";

  // Fecha a escolha ao tocar fora do cartão.
  const cardRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!cardRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const addVariant = (v: "unit" | "box") => {
    if (!product.available || stockOf(product, v) === 0) return;
    setOpen(false);
    if (stockRoom(product, cart, v) === 0) {
      // Sem aviso: abre a sacola, onde o cliente já vê o que colocou.
      openCart();
      return;
    }
    const c = { ...cartStorage.get() };
    const key = cartKey(product.id, v);
    c[key] = (c[key] ?? 0) + 1;
    cartStorage.set(c);
    // Sem animação nem aviso: só abre o carrinho e o cliente decide o que fazer.
    openCart();
  };

  const onCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (choose) setOpen((o) => !o);
    else addVariant(variant);
  };

  const pickAdd = (e: React.MouseEvent, v: "unit" | "box") => {
    e.preventDefault();
    e.stopPropagation();
    addVariant(v);
  };

  const toggleFav = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!session) {
      navigate({ to: "/auth" });
      return;
    }
    if (isFav) rmFav.mutate(product.id);
    else addFav.mutate(product.id);
  };

  // Linha acima do preço: "a partir de" (caixa e ampola), "Ampola" (só ampola) ou o "De R$" da promoção.
  const above = choose ? (
    <span className="block min-h-[15px] text-[11px] text-muted-foreground">a partir de</span>
  ) : variant === "unit" ? (
    <span className="block min-h-[15px] text-[11px] text-muted-foreground">Ampola</span>
  ) : (
    <s className="block min-h-[15px] text-[11px] tabular-nums text-muted-foreground">
      {off > 0 && !variantUnavailable ? `De ${brl(listPrice ?? 0)}` : ""}
    </s>
  );

  const options = [
    { v: "box" as const, label: "Caixa", price: boxPrice },
    { v: "unit" as const, label: "Ampola", price: unitPrice },
  ];

  return (
    // Todos os cartões da fileira têm a mesma altura: nome em 1 linha e disponibilidade + preço sempre no rodapé.
    <article ref={cardRef} className="@container group relative flex h-full flex-col rounded-2xl border border-border bg-card p-2.5">
      {off > 0 && !soldOut && (
        <span className="absolute left-5 top-5 z-10 rounded-full border border-primary/20 bg-card px-2.5 py-1.5 text-[11px] font-extrabold leading-none text-primary">
          −{off}%
        </span>
      )}
      <button
        onClick={toggleFav}
        aria-label={isFav ? "Remover dos favoritos" : "Adicionar aos favoritos"}
        aria-pressed={isFav}
        className={`absolute right-5 top-5 z-10 grid h-8 w-8 place-items-center rounded-full bg-card/80 transition hover:bg-card ${
          isFav ? "text-rose-500" : "text-muted-foreground"
        }`}
      >
        <Heart className={`h-4 w-4 ${isFav ? "fill-current" : ""}`} />
      </button>

      <Link to="/produto/$id" params={{ id: product.id }} className="flex flex-col">
        <span className="relative block h-[128px] overflow-hidden rounded-[18px] p-3 photo-soft sm:h-[188px] sm:rounded-[22px] sm:p-[18px]">
          <img
            src={product.image}
            alt={product.name}
            width={640}
            height={640}
            loading={priority ? "eager" : "lazy"}
            decoding="async"
            fetchPriority={priority ? "high" : "auto"}
            sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw"
            className={`h-full w-full object-contain mix-blend-multiply transition-transform duration-500 group-hover:scale-[1.05] ${
              soldOut ? "opacity-50 grayscale" : ""
            }`}
          />
          {soldOut && (
            <span className="absolute inset-x-0 bottom-2.5 mx-auto w-fit rounded-full bg-foreground/85 px-3 py-1 text-[11.5px] font-extrabold leading-none text-background">
              Esgotado
            </span>
          )}
        </span>
        <span className="block px-1 pt-2.5 sm:pt-3">
          <span className="block min-h-[13px] truncate text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-primary sm:text-[10.5px]">
            {product.category}
          </span>
          <h3
            title={product.name}
            className="mt-0.5 truncate text-sm font-extrabold leading-[1.35] tracking-tight text-foreground sm:text-base sm:leading-[1.3]"
          >
            {product.name}
          </h3>
        </span>
      </Link>

      <div className="flex flex-1 flex-col px-1">
        <div className="mb-1.5 mt-2 border-t border-border sm:mb-2 sm:mt-2.5" />
        <p
          className={`flex min-h-[17px] items-center gap-1.5 text-[11px] font-bold ${
            soldOut ? "text-muted-foreground" : hint ? "text-amber-700" : preorder ? "text-slate-600" : "text-success"
          }`}
        >
          {!soldOut && !hint && preorder && <Clock aria-hidden className="h-3.5 w-3.5" strokeWidth={2.25} />}
          {!soldOut && !hint && !preorder && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-success" />}
          {soldOut ? "Indisponível no momento" : hint || (preorder ? "Por encomenda" : "Em estoque")}
        </p>

        <div className="mt-auto flex items-end justify-between gap-2 pt-1">
          <p className="min-w-0">
            {above}
            <span className="text-[16px] font-extrabold leading-tight tracking-tight tabular-nums text-foreground sm:text-[21px]">
              {brl(activePrice)}
            </span>{" "}
            <span className="whitespace-nowrap text-[10px] text-muted-foreground sm:text-[11px]">no Pix</span>
          </p>
          <button
            onClick={onCart}
            disabled={soldOut}
            aria-expanded={choose ? open : undefined}
            aria-label={choose ? `Escolher caixa ou ampola de ${product.name}` : `Adicionar ${product.name} ao carrinho`}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-soft text-primary transition duration-200 hover:bg-primary hover:text-primary-foreground active:scale-90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground sm:h-11 sm:w-11"
          >
            <ShoppingCart className="h-[18px] w-[18px]" strokeWidth={2} />
          </button>
        </div>
      </div>

      {/* Caixa e ampola: o rodapé vira dois botões (lado a lado no cartão largo, um embaixo do outro no estreito). */}
      {open && choose && (
        <div className="absolute inset-x-3.5 bottom-2.5 z-20 flex flex-col gap-1.5 bg-card pt-1.5 @min-[250px]:flex-row @min-[250px]:gap-2 @min-[250px]:pt-0">
          {options.map((o) => (
            <button
              key={o.v}
              onClick={(e) => pickAdd(e, o.v)}
              aria-label={`Adicionar ${o.label.toLowerCase()} de ${product.name} ao carrinho`}
              className="flex h-11 min-w-0 items-center justify-between gap-2 rounded-xl bg-primary-soft px-3 text-primary transition hover:bg-[#d6e8f8] active:scale-[0.98] @min-[250px]:flex-1 @min-[250px]:flex-col @min-[250px]:items-start @min-[250px]:justify-center @min-[250px]:gap-1 @min-[250px]:rounded-2xl"
            >
              <span className="text-xs font-extrabold leading-none @min-[250px]:text-[11px] @min-[250px]:font-bold @min-[250px]:opacity-85">{o.label}</span>
              <span className="whitespace-nowrap text-[13px] font-extrabold leading-none tabular-nums @min-[250px]:text-sm">{brl(o.price)}</span>
            </button>
          ))}
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setOpen(false);
            }}
            aria-label="Fechar"
            className="absolute -top-9 right-0 grid h-8 w-8 place-items-center rounded-full bg-muted text-muted-foreground transition hover:text-foreground @min-[250px]:static @min-[250px]:h-11 @min-[250px]:w-9 @min-[250px]:shrink-0 @min-[250px]:rounded-2xl"
          >
            <X className="h-4 w-4" strokeWidth={2.4} />
          </button>
        </div>
      )}
    </article>
  );
}

export const ProductCard = memo(
  ProductCardComponent,
  (prev, next) =>
    prev.priority === next.priority &&
    prev.product.id === next.product.id &&
    prev.product.price === next.product.price &&
    prev.product.promoPrice === next.product.promoPrice &&
    prev.product.ampoulePromoPrice === next.product.ampoulePromoPrice &&
    prev.product.listPrice === next.product.listPrice &&
    prev.product.ampoulePrice === next.product.ampoulePrice &&
    prev.product.ampouleListPrice === next.product.ampouleListPrice &&
    prev.product.available === next.product.available &&
    prev.product.stock === next.product.stock &&
    prev.product.stockQuantity === next.product.stockQuantity &&
    prev.product.closedBoxes === next.product.closedBoxes &&
    prev.product.looseAmpoules === next.product.looseAmpoules &&
    prev.product.image === next.product.image &&
    prev.product.name === next.product.name &&
    prev.product.description === next.product.description,
);
