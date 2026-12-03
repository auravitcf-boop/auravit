import type { ElementType, ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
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

/** Painel azul da tela de entrada ("Olá!" + mascote). No celular fica só o texto. */
export function AuthPromo() {
  return (
    <aside className="relative flex flex-col overflow-hidden bg-[linear-gradient(150deg,#053e78,#0870c9_55%,#0ea5e9)] p-6 text-white md:min-h-[430px] md:p-10 md:pb-0">
      <div className="relative">
        <h2 className="text-[26px] font-extrabold leading-tight tracking-tight md:text-[28px]">Olá!</h2>
        <p className="mt-2 max-w-[300px] text-sm leading-normal text-white/90">
          Acesse sua conta para acompanhar seus pedidos e comprar mais rápido.
        </p>
      </div>

      <p className="relative mt-3 hidden max-w-[300px] text-[12px] leading-relaxed text-white/75 md:block">
        Ao continuar você concorda com o tratamento dos seus dados conforme a LGPD.
      </p>
      <HeroGirl className="relative mx-auto mt-auto hidden h-56 md:block" />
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
