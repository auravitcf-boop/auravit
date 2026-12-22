import { QrCode, Search, Truck } from "lucide-react";

const STEPS = [
  { title: "Escolha", text: "Busque pelo nome ou pela categoria e adicione ao carrinho.", Icon: Search },
  { title: "Pague", text: "Informe seu CEP, confira o total e finalize o pedido.", Icon: QrCode },
  { title: "Receba", text: "Nossa equipe confirma o pedido e envia para o seu endereço.", Icon: Truck },
] as const;

/** "Como funciona": três passos ligados por uma linha (deitada no computador, em pé no celular). */
export function HowItWorks() {
  return (
    <section
      className="mx-auto max-w-[1200px] px-4 pt-11 sm:px-6 sm:pt-[60px]"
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
      </div>

      <ol className="mt-5 md:mt-6 md:grid md:grid-cols-3 md:gap-7">
        {STEPS.map(({ title, text, Icon }, i) => (
          <li
            key={title}
            className="relative flex gap-4 pb-6 last:pb-0 md:block md:px-4 md:pb-0 md:text-center"
          >
            {i < STEPS.length - 1 && (
              <span
                aria-hidden
                className="absolute bottom-0 left-[22px] top-[46px] w-0.5 bg-primary/20 md:bottom-auto md:left-[calc(50%+42px)] md:top-[29px] md:h-0.5 md:w-[calc(100%-56px)]"
              />
            )}
            <span className="grid h-[46px] w-[46px] shrink-0 place-items-center rounded-full bg-primary text-primary-foreground md:mx-auto md:h-[60px] md:w-[60px]">
              <Icon className="h-[22px] w-[22px]" strokeWidth={1.9} />
            </span>
            <div className="min-w-0 md:mt-3.5">
              <h3 className="text-lg font-extrabold tracking-tight text-foreground md:text-xl">{title}</h3>
              <p className="mt-1 text-balance text-sm leading-normal text-muted-foreground md:text-[14.5px]">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
