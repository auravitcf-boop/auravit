import type { ElementType, ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import logoAsset from "@/assets/auravit-logo-transparent.png.asset.json";
import heroBodyImg from "@/assets/login-hero-girl-body.png";
import heroHandImg from "@/assets/login-hero-girl-hand.png";

/** Boneca em duas camadas: corpo + mão que acena (gira no pulso). */
export function HeroGirl({ className = "" }: { className?: string }) {
  return (
    <div className={`relative aspect-[712/996] ${className}`}>
      <img src={heroBodyImg} alt="" width={712} height={996} className="absolute inset-0 h-full w-full object-contain" />
      <img src={heroHandImg} alt="" width={712} height={996} className="auth-hand absolute inset-0 h-full w-full object-contain" />
    </div>
  );
}

export function AuthShell({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-background px-4 py-10 font-sans text-foreground sm:px-6">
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

/** Painel lateral azul da tela de entrada, usado em telas largas. */
export function AuthPromo() {
  return (
    <aside className="brand-gradient relative flex flex-col overflow-hidden rounded-[28px] p-7 text-primary-foreground sm:p-9">
      <div className="promo-grain pointer-events-none absolute inset-0 opacity-25" />
      <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-primary-foreground/20 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-14 h-56 w-56 rounded-full bg-primary-glow/45 blur-3xl" />
      <div className="pointer-events-none absolute right-7 top-9 h-14 w-14 rotate-12 rounded-[18px] border border-primary-foreground/25 bg-primary-foreground/10 backdrop-blur-md" />

      <div className="relative">
        <h2 className="font-display text-[34px] font-extrabold leading-[1.05] tracking-tight">
          Olá!
        </h2>
        <svg
          aria-hidden="true"
          viewBox="0 0 210 12"
          className="mt-1.5 h-3 w-44 text-primary-foreground/80"
          fill="none"
        >
          <path
            d="M3 8.5C40 3.2 104 2.2 207 6.4"
            stroke="currentColor"
            strokeWidth="3"
            strokeLinecap="round"
          />
        </svg>
        <p className="mt-4 max-w-xs text-[15px] leading-relaxed text-primary-foreground/85">
          Acesse sua conta Auravit para acompanhar seus pedidos e finalizar compras com mais
          rapidez.
        </p>
      </div>

      <div className="auth-girl relative mx-auto mt-auto">
        <HeroGirl className="h-64 drop-shadow-2xl xl:h-80" />
      </div>


      <p className="relative mt-3 text-center text-[11px] leading-relaxed text-primary-foreground/70">
        Ao continuar você concorda com o tratamento dos seus dados conforme a{" "}
        <span className="font-semibold text-primary-foreground">LGPD</span>.
      </p>
    </aside>
  );
}

export function BrandMark() {
  return (
    <div className="flex items-center gap-3">
      <div className="relative">
        <div className="absolute inset-0 rounded-full bg-primary/25 blur-lg" />
        <img
          src={logoAsset.url}
          alt="Auravit"
          width={56}
          height={56}
          className="relative h-14 w-14 rounded-full"
        />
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

export function AuthHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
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
  return (
    <p className="mt-6 text-center text-[11px] leading-relaxed text-muted-foreground">{children}</p>
  );
}
