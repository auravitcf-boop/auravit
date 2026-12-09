import { useEffect, useRef, useState } from "react";
import { Check, Pause, Play, QrCode, Search, Truck } from "lucide-react";

const STEPS = [
  { title: "Escolha", text: "Encontre o produto no catálogo e adicione ao carrinho.", Icon: Search },
  { title: "Pague", text: "Pix com QR Code ou copia e cola.", Icon: QrCode },
  { title: "Receba", text: "Por transportadora, com frete calculado pelo CEP e rastreio.", Icon: Truck },
] as const;
const STEP_MS = 4000;

/**
 * "Como funciona" em linha do tempo: um passo fica em destaque por vez e avança sozinho
 * enquanto a seção está na tela. Escolher um passo ou tocar em "Pausar" encerra o avanço;
 * quem prefere menos movimento vê o primeiro passo parado.
 */
export function HowItWorks() {
  const ref = useRef<HTMLElement>(null);
  const [index, setIndex] = useState(0);
  const [wanted, setWanted] = useState(false);
  const [visible, setVisible] = useState(false);
  const playing = wanted && visible;

  useEffect(() => {
    setWanted(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const io = new IntersectionObserver(([entry]) => setVisible(!!entry?.isIntersecting), {
      threshold: 0.35,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!playing) return;
    const id = setTimeout(() => setIndex((i) => (i + 1) % STEPS.length), STEP_MS);
    return () => clearTimeout(id);
  }, [playing, index]);

  const pick = (i: number) => {
    setWanted(false);
    setIndex(i);
  };

  return (
    <section
      ref={ref}
      className="mx-auto max-w-[1200px] px-4 pt-12 sm:px-6 sm:pt-16"
      aria-labelledby="como-funciona"
    >
      <div className="text-center">
        <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.18em] text-primary">
          Simples do início ao fim
        </p>
        <h2
          id="como-funciona"
          className="text-[25px] font-extrabold tracking-tight text-foreground sm:text-[32px]"
        >
          Como funciona
        </h2>
        <div className="mt-4 flex items-center justify-center gap-2">
          <div aria-hidden className="flex gap-2">
            {STEPS.map((s, i) => (
              <span key={s.title} className="h-1.5 w-11 overflow-hidden rounded-full bg-primary/15">
                <span
                  key={`${index}-${playing}`}
                  className={`block h-full rounded-full bg-primary ${
                    i < index
                      ? "w-full"
                      : i > index
                        ? "w-0"
                        : playing
                          ? "how-progress"
                          : "w-full"
                  }`}
                  style={{ animationDuration: `${STEP_MS}ms` }}
                />
              </span>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setWanted((w) => !w)}
            aria-label={wanted ? "Pausar a animação dos passos" : "Reproduzir a animação dos passos"}
            className="grid h-8 w-8 place-items-center rounded-full text-primary transition hover:bg-primary-soft"
          >
            {wanted ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>

      <ol className="mt-5 flex flex-col gap-3 md:h-[250px] md:flex-row md:gap-4">
        {STEPS.map(({ title, text, Icon }, i) => {
          const active = i === index;
          return (
            <li
              key={title}
              className={`min-w-0 transition-[flex-grow] duration-500 ease-out md:basis-0 ${active ? "md:grow-[2.5]" : "md:grow"}`}
            >
              <button
                type="button"
                aria-pressed={active}
                onClick={() => pick(i)}
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse" && !active) pick(i);
                }}
                className={`relative flex h-full w-full flex-col justify-start overflow-hidden rounded-[26px] p-5 text-left transition-[background-color,color,box-shadow] duration-500 md:p-7 ${
                  active
                    ? "bg-primary text-primary-foreground shadow-[var(--shadow-float)]"
                    : "bg-card text-foreground shadow-[var(--shadow-soft)]"
                }`}
              >
                <span
                  aria-hidden
                  className="pointer-events-none absolute right-5 top-0 font-display text-[84px] font-extrabold leading-none tracking-tighter opacity-10 md:text-[120px]"
                >
                  {i + 1}
                </span>
                <span className="flex items-center gap-4 md:block">
                  <span
                    className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-primary transition-colors duration-500 md:h-14 md:w-14 ${active ? "bg-card" : "bg-primary-soft"}`}
                  >
                    <Icon className="h-[22px] w-[22px]" strokeWidth={1.9} />
                  </span>
                  <span className="block text-[20px] font-extrabold tracking-tight md:mt-5 md:text-[24px]">
                    {title}
                  </span>
                </span>
                <span
                  className={`grid transition-[grid-template-rows,opacity] duration-500 ease-out md:mt-2 md:block ${
                    active ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0"
                  }`}
                >
                  <span className="block overflow-hidden">
                    <span className="block pt-3 text-[15px] leading-relaxed md:w-[290px] md:pt-0 lg:w-[360px]">
                      {text}
                    </span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <p className="mx-auto mt-5 flex w-fit items-start gap-2.5 rounded-[20px] bg-primary-soft px-5 py-3 text-[13px] font-bold leading-relaxed text-foreground sm:items-center sm:rounded-full">
        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary sm:mt-0" strokeWidth={2.5} />
        Pedido confirmado pela nossa equipe antes de seguir para a transportadora.
      </p>
    </section>
  );
}
