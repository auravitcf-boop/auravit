import type { ReactNode } from "react";
import { Logo, LogoMark } from "@/components/brand/Logo";

/**
 * Tela de acesso dividida (/admin e /rotas): faixa azul com o símbolo da Auravit de um lado
 * e o formulário do outro. No celular a faixa fica em cima.
 */
export function AccessShell({
  title,
  text,
  action,
  children,
}: {
  title: string;
  text: string;
  /** Botão no canto do formulário (ex.: tema claro/escuro). */
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col bg-background font-sans text-foreground lg:flex-row">
      <section className="hero-blue relative isolate overflow-hidden px-5 pb-16 pt-6 sm:px-8 lg:w-1/2 lg:rounded-r-[34px] lg:px-14 lg:py-11">
        <LogoMark
          onBlue
          className="pointer-events-none absolute -bottom-3 -right-11 -z-10 h-[230px] w-[230px] opacity-[0.13] lg:-bottom-14 lg:-right-20 lg:h-[540px] lg:w-[540px]"
        />
        <Logo size={40} onBlue className="text-lg" />
        <p className="mt-8 max-w-[230px] font-display text-[25px] font-extrabold leading-tight tracking-tight sm:max-w-md lg:mt-14 lg:text-[40px]">
          {title}
        </p>
        <p className="mt-2 max-w-[230px] text-sm leading-relaxed text-primary-foreground/85 sm:max-w-md lg:mt-3 lg:text-base">
          {text}
        </p>
      </section>
      <main className="relative -mt-7 flex flex-1 justify-center rounded-t-[28px] bg-background px-5 pb-10 pt-8 lg:mt-0 lg:items-center lg:rounded-none lg:px-8 lg:py-10">
        {action && <div className="absolute right-4 top-6 lg:right-6">{action}</div>}
        <div className="w-full max-w-[400px]">{children}</div>
      </main>
    </div>
  );
}
