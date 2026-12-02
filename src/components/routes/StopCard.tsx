import { MapPin, MessageCircle, ChevronDown, CheckCircle2, Navigation, QrCode, CreditCard } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PixQrDialog } from "./PixQrDialog";
import { useAppSettings } from "@/hooks/useDb";
import { brl } from "@/utils/format";
import { type PaymentMethod } from "@/types";
import { cn } from "@/lib/utils";
import { calculateCreditCharge } from "@/utils/payment-fees";

export function waLink(phone: string, text?: string) {
  const d = (phone ?? "").replace(/\D/g, "");
  const num = d.length > 11 ? d : `55${d}`;
  const q = text ? `?text=${encodeURIComponent(text)}` : "";
  return d ? `https://wa.me/${num}${q}` : `https://wa.me/${q}`;
}

export function mapsLink(address: string) {
  const cleanAddress = (address || "").trim();
  if (!cleanAddress) return "#";
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(cleanAddress)}`;
}

export function StopCard({
  stopId,
  index,
  clientName,
  whatsapp,
  address,
  amount,
  paymentMethod,
  installments,
  prepaid,
  done,
  onToggleDone,
  onUpdatePayment,
  onUpdateInstallments,
  open,
  onOpenChange,
}: {
  /** Parada da rota: o Pix sai da BrasPay e confirma sozinho. */
  stopId?: string;
  index: number;
  clientName: string;
  whatsapp: string;
  address: string;
  amount: number;
  paymentMethod?: PaymentMethod | string | null;
  installments?: number;
  prepaid?: boolean;
  done?: boolean;
  onToggleDone?: () => void;
  onUpdatePayment?: (method: PaymentMethod) => void;
  onUpdateInstallments?: (n: number) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  const { data: fees } = useAppSettings();
  const [pixOpen, setPixOpen] = useState(false);
  const [pagoPix, setPagoPix] = useState(false);
  if (pagoPix) prepaid = true;
  const [localOpen, setLocalOpen] = useState(false);
  const isOpen = open ?? localOpen;
  const setOpen = (v: boolean) => (onOpenChange ? onOpenChange(v) : setLocalOpen(v));

  const [localMethod, setLocalMethod] = useState<string | null | undefined>(paymentMethod);
  const [localInst, setLocalInst] = useState<number | undefined>(installments);
  useEffect(() => {
    setLocalMethod(paymentMethod);
  }, [paymentMethod]);
  useEffect(() => {
    setLocalInst(installments);
  }, [installments]);
  const method = localMethod === "pix" || localMethod === "cartao" ? localMethod : null;
  installments = localInst;
  const cardAmount = amount;
  // Crédito: o motoboy cobra o total com a taxa da maquininha (não o valor da parcela).
  const cardTotal =
    method === "cartao" && installments
      ? calculateCreditCharge(cardAmount, installments, fees as unknown as Record<string, unknown>).charge
      : amount;
  const shortLabel = prepaid
    ? "Já pago"
    : method === "pix"
      ? "Pix"
      : method === "cartao"
        ? `Crédito${installments ? ` ${installments}x` : ""}`
        : "A definir";

  const handleDone = () => {
    if (!done && !prepaid && method === "cartao" && !installments) {
      toast.error("Escolha o parcelamento antes de confirmar");
      return;
    }
    onToggleDone?.();
  };

  return (
    <div
      className={cn(
        "overflow-hidden rounded-2xl border border-border bg-card transition-colors",
        isOpen && "border-primary/40",
        done && "opacity-60",
      )}
    >
      <button type="button" onClick={() => setOpen(!isOpen)} className="flex w-full items-center gap-3 p-4 text-left">
        <span
          className={cn(
            "grid h-10 w-10 shrink-0 place-items-center rounded-full text-sm font-bold",
            done ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary",
          )}
        >
          {done ? <CheckCircle2 className="h-5 w-5" /> : index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-bold text-foreground">{clientName || "Cliente"}</div>
          <div className="text-xs text-muted-foreground">{done ? "Entregue" : shortLabel}</div>
        </div>
        {prepaid ? (
          <span className="rounded-full bg-success/15 px-2.5 py-1 text-[11px] font-bold text-success">PAGO</span>
        ) : (
          <div className="num font-display text-base font-bold text-foreground">{brl(amount)}</div>
        )}
        <ChevronDown
          className={cn("h-4 w-4 shrink-0 text-muted-foreground transition-transform", isOpen && "rotate-180")}
        />
      </button>

      {isOpen && (
        <div className="space-y-5 border-t border-border p-4 sm:p-5">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <p className="text-sm leading-relaxed text-muted-foreground">{address || "Endereço não informado"}</p>
          </div>

          {prepaid ? (
            <div className="flex items-center gap-3 rounded-2xl bg-success/10 p-4 text-success">
              <CheckCircle2 className="h-6 w-6 shrink-0" />
              <p className="text-base font-bold">Pedido já pago — não cobrar</p>
            </div>
          ) : (
            <div>
              <p className="text-xs text-muted-foreground">
                Valor a cobrar{method === "cartao" && installments ? ` · crédito ${installments}x` : ""}
              </p>
              <p className="num font-display text-3xl font-bold text-foreground">{brl(cardTotal)}</p>
            </div>
          )}

          {!done && !prepaid && (
            <>
              <div>
                <p className="mb-2 text-xs font-semibold text-muted-foreground">Forma de pagamento</p>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
                  {(["pix", "cartao"] as PaymentMethod[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => {
                        setLocalMethod(m);
                        if (m === "pix") setLocalInst(undefined);
                        onUpdatePayment?.(m);
                      }}
                      className={cn(
                        "flex h-11 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition",
                        method === m
                          ? "bg-primary text-primary-foreground"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {m === "pix" ? <QrCode className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />}
                      {m === "pix" ? "Pix" : "Crédito"}
                    </button>
                  ))}
                </div>
              </div>

              {method === "pix" && (
                <button
                  type="button"
                  onClick={() => {
                    if (!stopId && (!fees?.pixKey || !fees?.pixName || !fees?.pixCity))
                      return toast.error("Cadastre a chave Pix em Configurações");
                    setPixOpen(true);
                  }}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-border text-sm font-semibold text-foreground hover:bg-muted"
                >
                  <QrCode className="h-4 w-4" /> Mostrar QR Code Pix
                </button>
              )}

              {method === "cartao" && (
                <div>
                  <p className="mb-2 text-xs font-semibold text-muted-foreground">Número de parcelas</p>
                  <div className="grid grid-cols-3 gap-2">
                    {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => {
                      const charge = calculateCreditCharge(
                        cardAmount,
                        n,
                        fees as unknown as Record<string, unknown>,
                      ).charge;
                      const sel = installments === n;
                      return (
                        <button
                          key={n}
                          type="button"
                          onClick={() => {
                            setLocalMethod("cartao");
                            setLocalInst(n);
                            onUpdateInstallments?.(n);
                          }}
                          className={cn(
                            "rounded-xl border px-1 py-2 text-center transition",
                            sel
                              ? "border-primary bg-primary text-primary-foreground"
                              : "border-border text-foreground hover:border-primary/40",
                          )}
                        >
                          <div className="text-sm font-bold">{n}x</div>
                          <div
                            className={cn(
                              "num text-[11px]",
                              sel ? "text-primary-foreground/85" : "text-muted-foreground",
                            )}
                          >
                            {brl(charge)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}

          <div className="flex items-center gap-3 pt-1">
            <a
              href={waLink(whatsapp)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="WhatsApp"
              className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
            >
              <MessageCircle className="h-5 w-5" />
            </a>
            <a
              href={mapsLink(address)}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Maps"
              className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-muted text-primary"
            >
              <Navigation className="h-5 w-5" />
            </a>
            {onToggleDone && (
              <button
                type="button"
                onClick={handleDone}
                className={cn(
                  "flex h-12 flex-1 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold transition",
                  done
                    ? "border border-border text-foreground"
                    : "bg-primary text-primary-foreground hover:bg-primary/90",
                )}
              >
                <CheckCircle2 className="h-5 w-5" /> {done ? "Desfazer entrega" : "Marcar como entregue"}
              </button>
            )}
          </div>
        </div>
      )}

      {pixOpen && (
        <PixQrDialog
          open={pixOpen}
          onClose={() => setPixOpen(false)}
          amount={amount}
          clientName={clientName}
          pixKey={fees?.pixKey ?? ""}
          pixName={fees?.pixName ?? ""}
          pixCity={fees?.pixCity ?? ""}
          stopId={stopId}
          onPaid={() => setPagoPix(true)}
        />
      )}
    </div>
  );
}
