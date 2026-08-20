import type { ElementType, ReactNode } from "react";
import { ShieldCheck } from "lucide-react";
import logoAsset from "@/assets/auravit-logo-transparent.png.asset.json";

export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="light-surface relative grid min-h-dvh place-items-center overflow-hidden bg-[#f5f8fc] px-4 py-10 font-sans text-[#0f2740] sm:px-6">
      <div className="pointer-events-none absolute -left-40 -top-24 h-[26rem] w-[26rem] rounded-full bg-primary/10 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-[26rem] w-[26rem] rounded-full bg-teal-400/10 blur-[130px]" />
      <div className="relative z-10 w-full max-w-[480px]">{children}</div>
    </div>
  );
}

export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-[26px] border border-white/70 bg-white/85 p-7 shadow-[0_36px_90px_-48px_rgba(13,38,76,0.45)] backdrop-blur-xl sm:p-10">
      <div className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-primary/40 to-transparent" />
      {children}
    </div>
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

      <h1 className="mt-5 font-display text-2xl font-bold tracking-tight text-foreground sm:text-[28px]">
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
