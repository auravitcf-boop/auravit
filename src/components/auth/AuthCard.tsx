import type { ElementType, ReactNode } from "react";
import { Check, ShieldCheck } from "lucide-react";
import logoAsset from "@/assets/auravit-logo-transparent.png.asset.json";
import heroGirlImg from "@/assets/login-hero-girl.webp";

/** Boneca estática usada na tela de entrada. */
export function HeroGirl({ className = "" }: { className?: string }) {
  return <img src={heroGirlImg} alt="" width={712} height={996} className={`w-auto object-contain ${className}`} />;
}

export function AuthShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden px-4 py-10 font-sans text-foreground sm:px-6">
      <div className="pointer-events-none absolute -left-40 -top-24 h-[26rem] w-[26rem] rounded-full bg-primary/10 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-[26rem] w-[26rem] rounded-full bg-primary-glow/15 blur-[130px]" />
      <div className="pointer-events-none absolute left-[8%] top-[18%] h-24 w-24 rotate-12 rounded-[28px] border border-primary/15 bg-card/40 backdrop-blur-md" />
      <div className="pointer-events-none absolute bottom-[14%] right-[10%] h-16 w-16 rounded-full border border-primary/20 bg-card/40 backdrop-blur-md" />
      <div className={`relative z-10 w-full ${wide ? "max-w-[1060px]" : "max-w-[480px]"}`}>{children}</div>
    </div>
  );
}

export function AuthCard({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  if (aside) {
    return (
      <div className="glass-strong relative overflow-hidden rounded-[36px] p-3 sm:p-4 lg:grid lg:grid-cols-[minmax(0,42%)_minmax(0,1fr)] lg:gap-4">
        <div className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-primary/40 to-transparent" />
        {aside}
        <div className="relative flex flex-col justify-center rounded-[28px] bg-card/70 px-5 py-7 sm:px-9 sm:py-9">
          {children}
        </div>
      </div>
    );
  }

  return (
    <div className="glass-strong relative overflow-hidden rounded-[32px] p-7 sm:p-10">
      <div className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-primary/40 to-transparent" />
      {children}
    </div>
  );
}

/** Painel azul da tela de entrada: mascote + vantagens (no celular vira uma faixa baixa). */
export function AuthPromo() {
  return (
    <aside className="flex items-end gap-2 bg-[linear-gradient(135deg,#0870c9,#1a8fe0)] px-[18px] pt-[18px] text-white md:flex-col md:items-stretch md:gap-0 md:px-8 md:pt-[34px]">
      <div className="min-w-0 flex-1 pb-4 md:flex-none md:pb-0">
        <h2 className="font-display text-[19px] font-extrabold leading-tight tracking-tight md:text-[26px]">
          Sua conta Auravit
        </h2>
        <ul className="mt-4 hidden flex-col gap-2.5 text-sm font-semibold text-white/90 md:flex">
          <li className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" /> Acompanhe seus pedidos
          </li>
          <li className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" /> Finalize compras mais rápido
          </li>
          <li className="flex items-center gap-2">
            <Check className="h-4 w-4 shrink-0" /> Rastreio de cada entrega
          </li>
        </ul>
      </div>
      <HeroGirl className="h-[134px] shrink-0 md:mx-auto md:mt-auto md:h-[320px] md:pt-6" />
    </aside>
  );
}
export function BrandMark() {
  return (
    <div className="flex items-center gap-3">
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-primary/25 blur-lg" />
        <img src={logoAsset.url} alt="Auravit" width={56} height={56} className="relative h-14 w-14 rounded-full" />
      </div>
      <div className="text-left">
        <div className="font-display text-xl font-bold tracking-tight text-foreground">Auravit</div>
        <div className="text-[10px] font-medium uppercase tracking-[0.28em] text-muted-foreground">
          Saúde &amp; Performance
        </div>
      </div>
    </div>
  );
}

export function BrandBadge({ children, icon: Icon = ShieldCheck }: { children: ReactNode; icon?: ElementType }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3.5 py-1.5 text-[11px] font-semibold text-primary">
      <Icon className="h-3.5 w-3.5" />
      {children}
    </span>
  );
}

export function AuthHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className="flex flex-col items-center text-center">
      <BrandMark />

      <div className="mt-5">
        <BrandBadge>Área exclusiva para clientes</BrandBadge>
      </div>

      <h1 className="mt-6 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-[34px]">
        {title}
      </h1>
      <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-muted-foreground">{subtitle}</p>
    </div>
  );
}

export function AuthLegal({ children }: { children: ReactNode }) {
  return <p className="mt-6 text-center text-[11px] leading-relaxed text-muted-foreground">{children}</p>;
}
