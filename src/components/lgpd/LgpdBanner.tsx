import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ShieldCheck, X } from "lucide-react";

const STORAGE_KEY = "auravit:lgpd-consent:v1";

type Consent = { acknowledgedAt: number };

function readConsent(): Consent | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Consent>;
    if (typeof parsed?.acknowledgedAt !== "number") return null;
    return { acknowledgedAt: parsed.acknowledgedAt };
  } catch {
    return null;
  }
}

function writeConsent(value: Consent) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    /* storage disabled */
  }
}

export function LgpdBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Delay so it doesn't flash during hydration
    const t = window.setTimeout(() => {
      if (!readConsent()) setVisible(true);
    }, 400);
    return () => window.clearTimeout(t);
  }, []);

  const accept = () => {
    writeConsent({ acknowledgedAt: Date.now() });
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label="Aviso de privacidade e uso de dados (LGPD)"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex justify-center px-3 pb-3 sm:px-6 sm:pb-6"
    >
      <div className="pointer-events-auto flex w-full max-w-3xl items-start gap-3 rounded-2xl border border-white/60 bg-white/85 p-4 shadow-[0_20px_60px_-20px_rgba(0,96,192,0.35)] backdrop-blur-xl sm:items-center sm:gap-4 sm:p-5 animate-fade-in">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full gradient-brand text-primary-foreground shadow-[0_6px_18px_-6px_hsl(var(--primary)/0.55)]">
          <ShieldCheck className="h-5 w-5" />
        </span>

        <div className="flex-1 text-[13px] leading-snug text-foreground/85">
          <p className="font-display text-sm text-foreground">Sua privacidade importa</p>
          <p className="mt-1 text-muted-foreground">
            Usamos apenas dados estritamente necessários para operar seu cadastro, pedidos e o
            carrinho — sem cookies de rastreamento ou publicidade. Ao continuar navegando você
            reconhece a nossa{" "}
            <Link to="/privacidade" className="font-medium text-primary underline-offset-2 hover:underline">
              Política de Privacidade
            </Link>
            , conforme a LGPD.
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-stretch gap-2 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={accept}
            className="rounded-full gradient-brand px-4 py-2 text-xs font-medium text-primary-foreground shadow-sm transition hover:opacity-95"
          >
            Entendi
          </button>
          <button
            type="button"
            aria-label="Fechar aviso"
            onClick={accept}
            className="hidden rounded-full p-2 text-muted-foreground hover:bg-white/80 hover:text-foreground sm:inline-flex"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
