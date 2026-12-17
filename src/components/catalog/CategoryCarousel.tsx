import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { ProductCard } from "@/components/catalog/ProductCard";
import type { Product } from "@/types";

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
  const headRef = useRef<HTMLDivElement>(null);
  const [loop, setLoop] = useState(false);
  // A linha ocupa a tela toda; este recuo faz o primeiro cartão começar alinhado com o título.
  const [pad, setPad] = useState<number | null>(null);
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
      const h = headRef.current;
      const s = sizes();
      const first = t.children[0] as HTMLElement | undefined;
      const gap = s && first ? s.step - first.offsetWidth : 0;
      // Quando a janela já mostra 5 cartões inteiros, eles a preenchem de ponta a ponta (sem recuo);
      // em telas menores, o primeiro cartão começa alinhado com o título.
      const fitsFive = !!s && t.clientWidth >= 5 * s.step - gap - 2;
      if (h) setPad(fitsFive ? 0 : Math.max(0, Math.round(h.getBoundingClientRect().left - t.getBoundingClientRect().left)));
      if (!s) return setLoop(false);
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
    // Cartões inteiros que aparecem depois do recuo do título.
    const cards = Math.max(1, Math.floor((t.clientWidth - (pad ?? 0)) / s.step));
    // Parte do cartão encaixado, para o passo não variar com a rolagem ainda em andamento.
    const from = Math.round(t.scrollLeft / s.step) * s.step;
    t.scrollTo({ left: from + dir * cards * s.step, behavior: "smooth" });
  };

  const copies = loop ? [0, 1, 2] : [1];

  return (
    <section className="mt-7 first:mt-3 sm:mt-9 sm:first:mt-4" aria-label={title}>
      <div ref={headRef} className="flex items-center gap-2.5">
        <h3 className="min-w-0 truncate text-[19px] font-extrabold tracking-tight text-foreground sm:text-[22px]">
          {title}
        </h3>
        {onSeeAll && (
          <button
            type="button"
            onClick={onSeeAll}
            className="ml-auto inline-flex shrink-0 items-center gap-1.5 text-[14px] font-extrabold text-primary hover:underline"
          >
            Ver todos <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        )}
      </div>

      {/* A linha sai do limite da página: em telas grandes vira uma janela centralizada com 5 cartões
          inteiros no tamanho da grade; em telas menores, vai de uma ponta à outra da tela. */}
      <div className="mx-[calc(50%-50vw)] mt-3">
      <div
        className="relative mx-auto lg:max-w-[calc((min(100vw,1200px)-102px)*1.25+72px)]"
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
        {/* Com sobra de tela, as setas ficam do lado de fora dos cartões; sem sobra, na borda. */}
        {loop && (
          <button
            type="button"
            onClick={() => page(-1)}
            aria-label={`Produtos anteriores de ${title}`}
            className="absolute left-3 top-[34%] min-[1560px]:left-[calc((100%-100vw)/4-22px)] z-20 hidden h-11 w-11 place-items-center rounded-full bg-card text-foreground shadow-[var(--shadow-float)] transition hover:text-primary sm:grid"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
        )}
        <div
          ref={trackRef}
          style={pad === null ? undefined : { paddingLeft: pad, paddingRight: pad, scrollPaddingLeft: pad }}
          className="relative flex snap-x snap-mandatory scroll-pl-4 gap-2.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:scroll-pl-6 sm:gap-[18px] sm:px-6 [&::-webkit-scrollbar]:hidden"
        >
          {copies.map((copy) =>
            products.map((p, i) => (
              <div
                key={`${copy}-${p.id}`}
                aria-hidden={copy !== 1 || undefined}
                // Mesmo tamanho dos cartões da grade (2, 3 ou 4 por linha na largura da página);
                // os que não cabem seguem para o lado.
                className="w-[calc((100vw-32px)*0.46)] shrink-0 snap-start sm:w-[calc((100vw-84px)/3)] lg:w-[calc((min(100vw,1200px)-102px)/4)]"
              >
                <ProductCard product={p} priority={priority && copy === 1 && i < 2} />
              </div>
            )),
          )}
        </div>
        {loop && (
          <button
            type="button"
            onClick={() => page(1)}
            aria-label={`Próximos produtos de ${title}`}
            className="absolute right-3 top-[34%] min-[1560px]:right-[calc((100%-100vw)/4-22px)] z-20 hidden h-11 w-11 place-items-center rounded-full bg-card text-foreground shadow-[var(--shadow-float)] transition hover:text-primary sm:grid"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        )}
      </div>
      </div>
    </section>
  );
}
