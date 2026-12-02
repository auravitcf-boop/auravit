import { useEffect, useMemo, useState, type ReactNode } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Check, Copy, Loader2, RefreshCw, Smartphone } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { brl } from "@/utils/format";
import { buildPixPayload } from "@/utils/pix";
import { startPix, checkPix, type PixInfo } from "@/lib/tracking.functions";

export type PixAlvo = { orderId?: string; token?: string; stopId?: string; expected?: number };
type PixStatus = "pending" | "paid" | "expired";

/** Cobrança Pix da BrasPay: cria (ou reaproveita) e confere o pagamento sozinha a cada 5 s. */
export function usePixBraspay(alvo: PixAlvo | null) {
  const iniciar = useServerFn(startPix);
  const conferir = useServerFn(checkPix);
  const [info, setInfo] = useState<PixInfo | null>(null);
  const [status, setStatus] = useState<PixStatus>("pending");
  const [tentativa, setTentativa] = useState(0);
  const chave = alvo ? JSON.stringify(alvo) : "";

  useEffect(() => {
    if (!alvo) return;
    let vivo = true;
    setInfo(null);
    setStatus("pending");
    iniciar({ data: alvo })
      .then((r) => {
        if (!vivo) return;
        setInfo(r);
        if (r.kind === "pago" || (r.kind === "ok" && r.status === "paid")) setStatus("paid");
      })
      .catch(
        () =>
          vivo && setInfo({ kind: "erro", error: "Não foi possível gerar o Pix agora. Tente de novo em instantes." }),
      );
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, tentativa]);

  const chargeId = info?.kind === "ok" ? info.chargeId : null;
  useEffect(() => {
    if (!chargeId || status !== "pending") return;
    let vivo = true;
    const id = window.setInterval(async () => {
      try {
        const r = await conferir({ data: { chargeId } });
        if (!vivo) return;
        if (r.status === "paid") setStatus("paid");
        else if (r.status === "expired") setStatus("expired");
      } catch {
        /* sem internet agora: tenta na próxima */
      }
    }, 5000);
    return () => {
      vivo = false;
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chargeId, status]);

  // Venceu na tela: para de conferir e oferece um Pix novo.
  const restante = useRestante(info?.kind === "ok" ? info.expiresAt : null);
  useEffect(() => {
    if (status === "pending" && restante === 0) setStatus("expired");
  }, [restante, status]);

  return { info, status, restante, novo: () => setTentativa((n) => n + 1) };
}

/** Segundos até vencer (null = sem prazo). */
function useRestante(expiresAt: string | null) {
  const fim = expiresAt ? new Date(expiresAt).getTime() : null;
  const [agora, setAgora] = useState(() => Date.now());
  useEffect(() => {
    if (!fim) return;
    const id = window.setInterval(() => setAgora(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [fim]);
  return fim ? Math.max(0, Math.round((fim - agora) / 1000)) : null;
}

function useQr(texto: string) {
  const [src, setSrc] = useState("");
  useEffect(() => {
    if (!texto) return setSrc("");
    QRCode.toDataURL(texto, { width: 440, margin: 1 })
      .then(setSrc)
      .catch(() => setSrc(""));
  }, [texto]);
  return src;
}

async function copiar(texto: string) {
  try {
    await navigator.clipboard.writeText(texto);
    toast.success("Código Pix copiado!");
  } catch {
    toast.error("Falha ao copiar");
  }
}

const mmss = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

function Aguardando() {
  return (
    <span className="inline-flex items-center gap-3 rounded-full bg-[#fff7c2] px-5 py-3 text-[15px] font-semibold text-[#9a7b00]">
      Aguardando pagamento
      <span className="flex gap-1">
        {[0, 1, 2].map((i) => (
          <i
            key={i}
            className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#e1c24a]"
            style={{ animationDelay: `${i * 0.2}s` }}
          />
        ))}
      </span>
    </span>
  );
}

/**
 * Tela do Pix (checkout e link do pedido): "Quase lá…", prazo, QR Code, valor e "Copiar código".
 * Muda sozinha para "Pagamento recebido" quando o Pix cai.
 */
export function PixTela({
  alvo,
  onPaid,
  pago,
  semPix,
}: {
  alvo: PixAlvo;
  onPaid?: () => void;
  /** Conteúdo depois de pago (botões). */
  pago?: ReactNode;
  /** O que mostrar quando o Pix não pode ser gerado (ex.: falar no WhatsApp). */
  semPix?: ReactNode;
}) {
  const { info, status, restante, novo } = usePixBraspay(alvo);
  const ok = info?.kind === "ok" ? info : null;
  const qr = useQr(ok?.copyPaste ?? "");
  useEffect(() => {
    if (status === "paid") onPaid?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  if (!info)
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-muted-foreground">
        <Loader2 className="h-7 w-7 animate-spin text-primary" />
        <p className="text-sm font-semibold">Gerando seu Pix…</p>
      </div>
    );

  if (status === "paid") {
    const code = info.kind === "erro" ? "" : info.code;
    return (
      <div className="mx-auto max-w-[520px] px-4 py-12 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-600 text-white">
          <Check className="h-7 w-7" strokeWidth={3} />
        </span>
        <h1 className="mt-5 font-display text-[28px] font-extrabold tracking-tight text-foreground">
          Pagamento recebido!
        </h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted-foreground">
          Seu pedido {code} está confirmado. Você recebe as novidades da entrega pelo WhatsApp.
        </p>
        {pago && <div className="mt-7 grid gap-2.5">{pago}</div>}
      </div>
    );
  }

  if (info.kind !== "ok")
    return (
      <div className="mx-auto max-w-[520px] px-4 py-12 text-center">
        <p className="font-display text-xl font-extrabold text-foreground">
          {info.kind === "erro" && info.motivo === "valor_diferente"
            ? "Vamos confirmar o valor do seu pedido"
            : "Não deu para gerar o Pix agora"}
        </p>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {info.kind === "erro" && info.motivo === "valor_diferente"
            ? "Seu pedido foi registrado. A Auravit confere o valor e te manda o Pix pelo WhatsApp."
            : info.kind === "erro"
              ? info.error
              : ""}
        </p>
        <div className="mt-6 grid gap-2.5">
          {!(info.kind === "erro" && info.motivo === "valor_diferente") && (
            <Button onClick={novo} className="h-12 rounded-[10px] text-[15px] font-extrabold shadow-none">
              <RefreshCw className="mr-2 h-4 w-4" /> Tentar de novo
            </Button>
          )}
          {semPix}
        </div>
      </div>
    );

  return (
    <div className="mx-auto grid max-w-[1080px] items-start gap-6 px-4 pb-14 pt-6 sm:px-7 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_480px] lg:gap-10">
      <div className="lg:pt-8">
        <h1 className="font-display text-[30px] font-extrabold tracking-tight text-foreground/80 sm:text-[42px]">
          Quase lá…
        </h1>
        {status === "expired" ? (
          <>
            <p className="mt-3 text-[17px] leading-relaxed text-muted-foreground sm:text-[19px]">
              Este Pix expirou. Gere um novo para concluir sua compra.
            </p>
            <Button onClick={novo} className="mt-6 h-12 rounded-[10px] px-6 text-[15px] font-extrabold shadow-none">
              <RefreshCw className="mr-2 h-4 w-4" /> Gerar novo Pix
            </Button>
          </>
        ) : (
          <>
            <p className="mt-3 text-[17px] leading-relaxed text-muted-foreground sm:text-[19px]">
              Pague seu Pix dentro de <b className="text-foreground">{restante !== null ? mmss(restante) : "30:00"}</b>
              <br />
              para garantir sua compra.
            </p>
            <div className="mt-6 sm:mt-9">
              <Aguardando />
            </div>
          </>
        )}
      </div>

      <div className={status === "expired" ? "pointer-events-none opacity-40" : ""}>
        <div className="rounded-xl border border-border bg-card px-5 py-7 text-center sm:px-9 sm:py-9">
          <p className="text-[15.5px] font-semibold leading-relaxed text-foreground">
            Abra o aplicativo do seu banco, entre na área Pix e escolha{" "}
            <b className="font-extrabold text-primary">Ler QR Code</b>
          </p>
          <p className="mt-5 inline-flex items-center gap-2 text-[14px] font-bold text-muted-foreground">
            <Smartphone className="h-4 w-4" /> Aponte a câmera do seu celular
          </p>
          <div className="mx-auto mt-4 grid h-[220px] w-[220px] place-items-center">
            {qr ? (
              <img src={qr} alt="QR Code do Pix" className="h-[220px] w-[220px]" />
            ) : (
              <Loader2 className="h-6 w-6 animate-spin" />
            )}
          </div>
          <p className="mt-5 text-[16px] text-foreground">
            Valor do Pix: <b className="font-extrabold text-primary">{brl(ok!.amount)}</b>
          </p>
        </div>
        <p className="mx-auto mt-7 max-w-[420px] text-center text-[14px] leading-relaxed text-muted-foreground">
          Você também pode pagar com <b className="text-foreground">Pix Copia e Cola</b> no app do seu banco. Copie o
          código no botão abaixo:
        </p>
        <button
          type="button"
          onClick={() => copiar(ok!.copyPaste)}
          className="mx-auto mt-3 flex items-center justify-center gap-2.5 text-[16px] font-extrabold text-foreground hover:opacity-75"
        >
          <Copy className="h-[18px] w-[18px]" /> Copiar código
        </button>
      </div>
    </div>
  );
}

/** Pix da rota (stopId): QR da BrasPay com confirmação automática. Sem stopId: Pix pela chave, como antes. */
export function PixQrDialog({
  open,
  onClose,
  amount,
  clientName,
  pixKey,
  pixName,
  pixCity,
  stopId,
  onPaid,
}: {
  open: boolean;
  onClose: () => void;
  amount: number;
  clientName: string;
  pixKey: string;
  pixName: string;
  pixCity: string;
  stopId?: string;
  onPaid?: () => void;
}) {
  // Se a BrasPay não gerar o Pix (entrega sem pedido, fora do ar), volta para o Pix pela chave.
  const [chave, setChave] = useState(!stopId);
  const bp = usePixBraspay(open && !chave && stopId ? { stopId } : null);
  const ok = bp.info?.kind === "ok" ? bp.info : null;
  useEffect(() => {
    if (bp.info?.kind === "erro" && pixKey) setChave(true);
  }, [bp.info, pixKey]);
  useEffect(() => {
    if (bp.status === "paid") onPaid?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bp.status]);

  const estatico = useMemo(
    () => (pixKey ? buildPixPayload({ key: pixKey, name: pixName, city: pixCity, amount }) : ""),
    [pixKey, pixName, pixCity, amount],
  );
  const payload = chave ? estatico : (ok?.copyPaste ?? "");
  const src = useQr(open ? payload : "");
  const valor = !chave && ok ? ok.amount : amount;
  const pago = !chave && bp.status === "paid";

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Pix · {clientName}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-center gap-3">
          <div className="num font-display text-3xl font-bold text-foreground">{brl(valor)}</div>
          {pago ? (
            <div className="w-full rounded-xl bg-emerald-500/10 p-5 text-center text-emerald-700 dark:text-emerald-400">
              <Check className="mx-auto h-8 w-8" strokeWidth={3} />
              <p className="mt-2 text-base font-extrabold">Pix recebido!</p>
              <p className="text-sm font-semibold">Pedido marcado como pago. Pode entregar.</p>
            </div>
          ) : (
            <>
              <div className="rounded-xl bg-card p-3">
                {src ? (
                  <img
                    src={src}
                    alt="QR Code Pix"
                    className={`h-64 w-64 ${bp.status === "expired" && !chave ? "opacity-30" : ""}`}
                  />
                ) : (
                  <div className="grid h-64 w-64 place-items-center">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
                  </div>
                )}
              </div>
              {chave ? (
                <p className="text-center text-xs text-muted-foreground">Recebedor: {pixName}</p>
              ) : bp.info?.kind === "erro" ? (
                <p className="text-center text-sm font-semibold text-destructive">{bp.info.error}</p>
              ) : bp.status === "expired" ? (
                <Button variant="outline" className="w-full" onClick={bp.novo}>
                  <RefreshCw className="mr-2 h-4 w-4" /> Pix expirou · gerar outro
                </Button>
              ) : (
                ok && <Aguardando />
              )}
              <Button className="w-full" disabled={!payload} onClick={() => copiar(payload)}>
                <Copy className="mr-2 h-4 w-4" /> Copiar código Pix
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
