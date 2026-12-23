import { useState } from "react";
import { Check, CreditCard, MessageCircle, Navigation, QrCode } from "lucide-react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { PixQrDialog } from "@/components/routes/PixQrDialog";
import { mapsLink, waLink } from "@/components/routes/StopCard";
import { useAppSettings } from "@/hooks/useDb";
import { cn } from "@/lib/utils";
import type { RouteStop } from "@/services/routes";
import type { PaymentMethod } from "@/types";
import { brl } from "@/utils/format";
import { calculateCreditCharge } from "@/utils/payment-fees";

const main =
  "flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-4 text-[15px] font-extrabold text-primary-foreground transition hover:bg-primary/90";

/** Entrega na tela do motoboy: mapa, WhatsApp e "Cobrar" (abre a janela) ou "Entregue" (já paga). */
export function RouteStopCard({
  stop,
  number,
  pixPaid,
  onPixPaid,
  onQr,
  onDone,
  onUpdatePayment,
}: {
  stop: RouteStop;
  number: number;
  /** O Pix desta entrega caiu com a tela aberta. */
  pixPaid: boolean;
  onPixPaid: () => void;
  /** Janela do QR Code: aberta, fechada (segue conferindo o Pix) ou trocada por crédito. */
  onQr: (state: "open" | "closed" | "cancelled") => void;
  onDone: () => void;
  onUpdatePayment: (method: PaymentMethod, installments: number | null) => void;
}) {
  const { data: fees } = useAppSettings();
  const [view, setView] = useState<"cobrar" | "pix" | null>(null);
  const [method, setMethod] = useState<string | null>(stop.paymentMethod ?? null);
  const [installments, setInstallments] = useState<number | null>(stop.installments ?? null);
  const paid = stop.prepaid || pixPaid;
  const isCard = method === "cartao";
  const charge = (n: number) =>
    calculateCreditCharge(stop.amount, n, fees as unknown as Record<string, unknown>).charge;
  const total = isCard && installments ? charge(installments) : stop.amount;
  const name = stop.clientName || "Cliente";

  const choose = (next: "pix" | "cartao", n: number | null = null) => {
    setMethod(next);
    setInstallments(n);
    onUpdatePayment(next, n);
    if (next === "cartao") onQr("cancelled");
  };
  const finish = () => {
    if (isCard && !installments) return toast.error("Escolha o número de parcelas");
    setView(null);
    onDone();
  };
  const openPix = () => {
    if (!stop.id && (!fees?.pixKey || !fees?.pixName || !fees?.pixCity))
      return toast.error("Cadastre a chave Pix em Configurações");
    setView("pix");
    onQr("open");
  };

  return (
    <article className="rounded-[24px] bg-card p-4 shadow-[var(--shadow-soft)] dark:border dark:border-border">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-extrabold text-primary">
          {number}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-[15px] font-extrabold leading-snug text-foreground">{name}</h2>
          <p className="text-[13px] leading-snug text-muted-foreground">
            {stop.address || "Endereço não informado"}
          </p>
        </div>
        {paid ? (
          <span className="rounded-full bg-success/15 px-3 py-1 text-[13px] font-extrabold text-emerald-700 dark:text-emerald-300">
            Pago
          </span>
        ) : (
          <span className="num whitespace-nowrap text-[15px] font-extrabold text-foreground">
            {brl(stop.amount)}
          </span>
        )}
      </div>
      <div className="mt-3.5 flex gap-2.5">
        <a
          href={mapsLink(stop.address)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Abrir o endereço de ${name} no mapa`}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"
        >
          <Navigation className="h-5 w-5" />
        </a>
        <a
          href={waLink(stop.whatsapp)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Chamar ${name} no WhatsApp`}
          className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
        >
          <MessageCircle className="h-5 w-5" />
        </a>
        {paid ? (
          <button type="button" onClick={onDone} className={main}>
            <Check className="h-5 w-5" /> Entregue
          </button>
        ) : (
          <button type="button" onClick={() => setView("cobrar")} className={main}>
            Cobrar
          </button>
        )}
      </div>

      <Dialog
        open={view === "cobrar"}
        onOpenChange={(o) => !o && setView((v) => (v === "cobrar" ? null : v))}
      >
        <DialogContent
          onOpenAutoFocus={(e) => {
            e.preventDefault();
            (e.currentTarget as HTMLElement | null)?.focus();
          }}
          className="outline-none [&_button:focus-visible]:outline-none [&_button:focus-visible]:ring-2 [&_button:focus-visible]:ring-primary bottom-0 top-auto w-full max-w-none translate-y-0 gap-3 rounded-b-none rounded-t-[28px] border-0 bg-background p-5 pb-7 sm:bottom-auto sm:top-[50%] sm:max-w-[440px] sm:translate-y-[-50%] sm:rounded-[28px] sm:p-6"
        >
          <DialogTitle className="pr-8 text-xl font-extrabold leading-tight">{name}</DialogTitle>
          <div>
            <DialogDescription className="text-[13px]">
              Cobrar{isCard && installments ? ` · crédito em ${installments}x` : ""}
            </DialogDescription>
            <p className="num font-display text-[28px] font-extrabold leading-tight tracking-tight">
              {brl(total)}
            </p>
          </div>
          <div
            role="group"
            aria-label="Forma de pagamento"
            className="grid grid-cols-2 rounded-full bg-primary/10 p-1"
          >
            {(["pix", "cartao"] as const).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={method === m}
                onClick={() => method !== m && choose(m)}
                className={cn(
                  "flex h-11 items-center justify-center gap-2 rounded-full text-sm font-bold transition",
                  method === m
                    ? "bg-white text-primary shadow-sm dark:bg-primary dark:text-primary-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {m === "pix" ? <QrCode className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />}
                {m === "pix" ? "Pix" : "Crédito"}
              </button>
            ))}
          </div>
          {method === "pix" && (
            <button
              type="button"
              onClick={openPix}
              className={cn(main, "bg-primary/10 text-primary hover:bg-primary/15")}
            >
              <QrCode className="h-5 w-5" /> Mostrar QR Code
            </button>
          )}
          {isCard && (
            <div role="group" aria-label="Número de parcelas" className="grid grid-cols-3 gap-2">
              {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-pressed={installments === n}
                  onClick={() => choose("cartao", n)}
                  className={cn(
                    "min-h-12 rounded-[14px] border px-1 py-1.5 text-center transition",
                    installments === n
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border hover:border-primary/40",
                  )}
                >
                  <span className="block text-sm font-extrabold">{n}x</span>
                  <span className="num block text-[11px] opacity-80">{brl(charge(n))}</span>
                </button>
              ))}
            </div>
          )}
          <button type="button" onClick={finish} className={main}>
            <Check className="h-5 w-5" /> Marcar como entregue
          </button>
        </DialogContent>
      </Dialog>

      {view === "pix" && (
        <PixQrDialog
          open
          onClose={() => {
            setView(null);
            onQr("closed");
          }}
          amount={stop.amount}
          clientName={name}
          pixKey={fees?.pixKey ?? ""}
          pixName={fees?.pixName ?? ""}
          pixCity={fees?.pixCity ?? ""}
          stopId={stop.id}
          onPaid={() => {
            setView(null);
            onPixPaid();
          }}
        />
      )}
    </article>
  );
}
