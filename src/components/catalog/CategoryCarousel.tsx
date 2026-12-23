import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { ProductCard } from "@/components/catalog/ProductCard";
import type { Product } from "@/types";

/**
 * Esgotado no fim do carrossel (prévia "3"): mesma moldura e altura dos outros cartões;
 * a foto ocupa o lugar das abas e do preço, e o nome e "Indisponível" ficam embaixo, no centro.
 */
function SoldOutCard({ product }: { product: Product }) {
  return (
    <article className="relative flex h-full flex-col rounded-2xl border border-border bg-card p-2.5">
      <span className="relative block min-h-[128px] flex-1 overflow-hidden rounded-[18px] p-3 photo-soft sm:min-h-[188px] sm:rounded-[22px] sm:p-[18px]">
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 m-auto h-full w-full object-contain p-3 opacity-50 mix-blend-multiply grayscale sm:p-[18px]"
        />
      </span>
      <div className="px-1 pb-1 pt-2.5 text-center sm:pt-3">
        <h3
          title={product.name}
          className="truncate text-sm font-extrabold leading-[1.35] tracking-tight text-muted-foreground sm:text-base sm:leading-[1.3]"
        >
          {product.name}
        </h3>
        <p className="text-[11px] font-bold text-muted-foreground sm:text-[12px]">Indisponível</p>
      </div>
    </article>
  );
}

/** Tempo entre um passo automático e outro, e a pausa depois que o cliente mexe. */
const STEP_MS = 3500;
const RESUME_MS = 5000;

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * Uma linha do catálogo por categoria. Quando os produtos não cabem na tela, a
 * lista é repetida três vezes e o rolo é recentrado na cópia do meio sempre que
 * para de rolar: assim, depois do último produto vem o primeiro de novo, sem fim.
 * Anda sozinho só enquanto está na tela, pausa quando o cliente toca, passa o
 * mouse ou usa as setas, e nunca anda para quem prefere menos movimento.
 */
export function CategoryCarousel({
  title,
  products,
  onSeeAll,
  priority = false,
}: {
  title: string;
  products: Product[];
  onSeeAll?: () => void;
  priority?: boolean;
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [loop, setLoop] = useState(false);
  const hovering = useRef(false);
  const pausedUntil = useRef(0);
  const onScreen = useRef(false);
  const n = products.length;

  /** Distância de um cartão (com o espaço) e de uma cópia inteira da lista. */
  const sizes = useCallback(() => {
    const t = trackRef.current;
    const kids = t?.children;
    if (!t || !kids || kids.length < 2) return null;
    const first = kids[0] as HTMLElement;
    const step = (kids[1] as HTMLElement).offsetLeft - first.offsetLeft;
    const set = kids.length >= n * 3 ? (kids[n] as HTMLElement).offsetLeft - first.offsetLeft : t.scrollWidth;
    return { step, set };
  }, [n]);

  // Liga o looping só quando a lista não cabe na largura da linha.
  useIsoLayoutEffect(() => {
    const t = trackRef.current;
    if (!t) return;
    const check = () => {
      const s = sizes();
      if (!s) return setLoop(false);
      const gap = s.step - (t.children[0] as HTMLElement).offsetWidth;
      setLoop(s.set - gap > t.clientWidth + 4);
    };
    check();
    const ro = new ResizeObserver(check);
    ro.observe(t);
    return () => ro.disconnect();
  }, [sizes, n]);

  // Ao ligar o looping, começa na cópia do meio.
  useIsoLayoutEffect(() => {
    const t = trackRef.current;
    const s = sizes();
    if (loop && t && s) t.scrollLeft = s.set;
  }, [loop, sizes]);

  // Quando para de rolar, volta para a cópia do meio sem o cliente perceber.
  useEffect(() => {
    const t = trackRef.current;
    if (!t || !loop) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = () => {
      const s = sizes();
      if (!s) return;
      if (t.scrollLeft < s.set * 0.5) t.scrollLeft += s.set;
      else if (t.scrollLeft >= s.set * 1.5) t.scrollLeft -= s.set;
    };
    const onScroll = () => {
      clearTimeout(timer);
      timer = setTimeout(settle, 140);
    };
    t.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      clearTimeout(timer);
      t.removeEventListener("scroll", onScroll);
    };
  }, [loop, sizes]);

  // Só anda enquanto a linha aparece na tela.
  useEffect(() => {
    const t = trackRef.current;
    if (!t || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => (onScreen.current = e.isIntersecting), { threshold: 0.4 });
    io.observe(t);
    return () => io.disconnect();
  }, []);

  // Passo automático.
  useEffect(() => {
    if (!loop || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      const t = trackRef.current;
      const s = sizes();
      if (!t || !s || !onScreen.current || hovering.current || document.hidden) return;
      if (Date.now() < pausedUntil.current) return;
      t.scrollBy({ left: s.step, behavior: "smooth" });
    }, STEP_MS);
    return () => clearInterval(id);
  }, [loop, sizes]);

  const pause = () => {
    pausedUntil.current = Date.now() + RESUME_MS;
  };

  const page = (dir: 1 | -1) => {
    const t = trackRef.current;
    const s = sizes();
    if (!t || !s) return;
    pause();
    // Cartões que aparecem na linha (2, 3 ou 4, sempre inteiros).
    const cards = Math.max(1, Math.round((t.clientWidth + s.step - (t.children[0] as HTMLElement).offsetWidth) / s.step));
    // Parte do cartão encaixado, para o passo não variar com a rolagem ainda em andamento.
    const from = Math.round(t.scrollLeft / s.step) * s.step;
    t.scrollTo({ left: from + dir * cards * s.step, behavior: "smooth" });
  };

  const copies = loop ? [0, 1, 2] : [1];

  return (
    <section className="mt-7 first:mt-3 sm:mt-9 sm:first:mt-4" aria-label={title}>
      <div className="flex items-center gap-2.5">
        <h3 className="min-w-0 truncate text-[19px] font-extrabold tracking-tight text-foreground sm:text-[22px]">
          {title}
        </h3>
        {onSeeAll && (
          <button
            type="button"
            onClick={onSeeAll}
            className="tap ml-auto inline-flex shrink-0 items-center gap-1.5 text-[14px] font-extrabold text-primary hover:underline"
          >
            Ver todos <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>

      {/* A linha tem a largura da página e mostra só cartões inteiros: 2 no celular, 3 no tablet, 4 no computador. */}
      <div
        className="relative mt-3"
        onMouseEnter={() => (hovering.current = true)}
        onMouseLeave={() => {
          hovering.current = false;
          pause();
        }}
        onPointerDown={pause}
        onTouchStart={pause}
        onWheel={pause}
        onFocus={pause}
      >
        {/* Com sobra de tela, as setas ficam do lado de fora dos cartões; sem sobra, metade na borda. */}
        {loop && (
          <button
            type="button"
            onClick={() => page(-1)}
            aria-label={`Produtos anteriores de ${title}`}
            className="absolute -left-5 top-[34%] min-[1320px]:-left-16 z-20 hidden h-11 w-11 place-items-center rounded-full bg-card text-foreground shadow-[var(--shadow-float)] transition hover:text-primary sm:grid"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        <div
          ref={trackRef}
          className="relative flex snap-x snap-mandatory gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none] sm:gap-[18px] [&::-webkit-scrollbar]:hidden"
        >
          {copies.map((copy) =>
            products.map((p, i) => (
              <div
                key={`${copy}-${p.id}`}
                aria-hidden={copy !== 1 || undefined}
                // Mesmo tamanho dos cartões da grade; os que não cabem inteiros ficam escondidos ao lado.
                className="w-[calc((100%-10px)/2)] shrink-0 snap-start sm:w-[calc((100%-36px)/3)] lg:w-[calc((100%-54px)/4)]"
              >
                {p.available ? (
                  <ProductCard product={p} priority={priority && copy === 1 && i < 2} />
                ) : (
                  <SoldOutCard product={p} />
                )}
              </div>
            )),
          )}
        </div>
        {loop && (
          <button
            type="button"
            onClick={() => page(1)}
            aria-label={`Próximos produtos de ${title}`}
            className="absolute -right-5 top-[34%] min-[1320px]:-right-16 z-20 hidden h-11 w-11 place-items-center rounded-full bg-card text-foreground shadow-[var(--shadow-float)] transition hover:text-primary sm:grid"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>
    </section>
  );
}
