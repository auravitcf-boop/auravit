import { useEffect, useRef } from "react";
import type { LucideIcon } from "lucide-react";
import { TRUST_POINTS } from "@/components/brand/Logo";
import { useAutoAdvance } from "@/hooks/useAutoAdvance";

export type TrustPoint = { icon: LucideIcon; title: string; text: string };

/** Garantias em pílulas separadas; no celular aparece uma por vez, em carrossel. */
export function TrustPills({ points = TRUST_POINTS }: { points?: readonly TrustPoint[] }) {
  const { index, go, stop, setIndex } = useAutoAdvance(points.length, 3500);
  const listRef = useRef<HTMLUListElement>(null);
  // Só o arrasto do dedo atualiza o índice; a rolagem feita pelo código não.
  const dragging = useRef(false);
  const startDrag = () => {
    dragging.current = true;
    stop();
  };

  useEffect(() => {
    const list = listRef.current;
    const item = list?.children[index] as HTMLElement | undefined;
    if (dragging.current || !list || !item || list.scrollWidth <= list.clientWidth) return;
    list.scrollTo({ left: item.offsetLeft - list.offsetLeft, behavior: "smooth" });
  }, [index]);

  const syncFromScroll = () => {
    const list = listRef.current;
    if (!dragging.current || !list || list.scrollWidth <= list.clientWidth) return;
    const step = list.scrollWidth / points.length;
    setIndex(Math.min(points.length - 1, Math.round(list.scrollLeft / step)));
  };

  return (
    <section className="relative z-10 mx-auto -mt-[44px] max-w-[1200px] sm:-mt-[52px] sm:px-6" aria-label="Garantias da loja">
      <ul
        ref={listRef}
        onPointerDown={startDrag}
        onTouchStart={startDrag}
        onScroll={syncFromScroll}
        className="flex snap-x snap-mandatory overflow-x-auto pb-3 pt-1 [scrollbar-width:none] sm:grid sm:grid-cols-2 sm:gap-3 sm:overflow-visible sm:pb-0 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden"
      >
        {points.map(({ icon: Icon, title, text }) => (
          <li key={title} className="w-full shrink-0 snap-center px-4 sm:w-auto sm:px-0">
            <div className="flex h-full items-center gap-3 rounded-full border border-primary/20 bg-card py-2.5 pl-2.5 pr-5 shadow-[var(--shadow-soft)]">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 text-[13.5px] font-bold leading-tight text-foreground">
                {title}
                <span className="mt-0.5 block text-[12px] font-medium leading-snug text-muted-foreground">{text}</span>
              </span>
            </div>
          </li>
        ))}
      </ul>
      <div className="flex justify-center gap-1.5 sm:hidden">
        {points.map(({ title }, i) => (
          <button
            key={title}
            type="button"
            onClick={() => {
              dragging.current = false;
              go(i);
            }}
            aria-label={`Mostrar: ${title}`}
            aria-current={i === index}
            className="tap tap-y grid h-6 place-items-center"
          >
            <span
              className={`block h-[7px] rounded-full transition-all ${i === index ? "w-[22px] bg-primary" : "w-[7px] bg-border"}`}
            />
          </button>
        ))}
      </div>
    </section>
  );
}
