import { useEffect, useRef } from "react";
import { Check, Loader2 } from "lucide-react";
import { usePixBraspay } from "@/components/routes/PixQrDialog";
import { brl } from "@/utils/format";

/** Continua conferindo o Pix de uma entrega depois que o motoboy fecha a janela do QR Code. */
export function PixWatcher({ stopId, onPaid }: { stopId: string; onPaid: () => void }) {
  const { status } = usePixBraspay({ stopId });
  useEffect(() => {
    if (status === "paid") onPaid();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);
  return null;
}

/** Tela cheia do motoboy quando o Pix cai: a entrega já foi marcada como feita. */
export function PixConfirmed({
  name,
  amount,
  saving,
  next,
  onContinue,
  onRetry,
  onUndo,
}: {
  name: string;
  amount: number;
  /** Situação da entrega no site: salvando, salva ou não deu certo. */
  saving: "saving" | "saved" | "failed";
  /** Nome da próxima entrega (sem valor = era a última). */
  next?: string;
  onContinue: () => void;
  onRetry: () => void;
  onUndo: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus();
    navigator.vibrate?.(300);
  }, []);
  const failed = saving === "failed";
  return (
    <div
      ref={box}
      tabIndex={-1}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="pix-ok"
      aria-describedby="pix-ok-text"
      className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-[#047857] p-6 text-center font-sans text-white outline-none"
    >
      <div className="w-full max-w-[340px]">
        <span className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-white text-[#047857]">
          <Check className="h-12 w-12" strokeWidth={3} />
        </span>
        <h2
          id="pix-ok"
          className="mt-5 font-display text-[30px] font-extrabold leading-tight tracking-tight"
        >
          Pix confirmado
        </h2>
        <p className="num mt-1 text-xl font-extrabold">{brl(amount)}</p>
        <p id="pix-ok-text" className="mt-3 text-[15px] leading-relaxed">
          {failed
            ? `O pagamento de ${name} caiu, mas não deu para marcar a entrega.`
            : saving === "saving"
              ? `Marcando a entrega de ${name}…`
              : `Entrega de ${name} concluída.`}
        </p>
        <button
          type="button"
          onClick={failed ? onRetry : onContinue}
          disabled={saving === "saving"}
          className="mt-7 flex min-h-[52px] w-full items-center justify-center rounded-full bg-white px-6 py-2 text-[15px] font-extrabold text-[#047857] disabled:opacity-80"
        >
          {saving === "saving" ? (
            <Loader2 className="h-5 w-5 animate-spin" aria-label="Salvando" />
          ) : failed ? (
            "Tentar de novo"
          ) : next ? (
            `Próxima: ${next}`
          ) : (
            "Concluir rota"
          )}
        </button>
        {saving !== "saving" && (
          <button
            type="button"
            onClick={failed ? onContinue : onUndo}
            className="mt-1.5 min-h-12 px-4 text-[15px] font-bold underline underline-offset-4"
          >
            {failed ? "Marcar depois" : "Desfazer entrega"}
          </button>
        )}
      </div>
    </div>
  );
}
