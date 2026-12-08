import { useEffect, useMemo, useState, type ReactNode } from "react";
import QRCode from "qrcode";
import { toast } from "sonner";
import { Check, ChevronDown, Copy, Loader2, RefreshCw } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { brl } from "@/utils/format";
import { buildPixPayload } from "@/utils/pix";
import { startPix, checkPix, type PixInfo, type PixLinkData } from "@/lib/tracking.functions";
import { useLoaderData, useParams } from "@tanstack/react-router";
import { SecureHeader } from "@/components/brand/Logo";
import { STORE_WHATSAPP } from "@/config/store";
import { waLink } from "@/utils/format";

export type PixAlvo = { orderId?: string; token?: string; stopId?: string; chargeId?: string; expected?: number };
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
  const [conferindo, setConferindo] = useState(false);
  /** Pergunta ao site se o Pix já caiu. Devolve a situação. */
  const conferirAgora = async (): Promise<PixStatus | "parcial"> => {
    if (!chargeId) return status;
    setConferindo(true);
    try {
      const r = await conferir({ data: { chargeId } });
      if (r.status === "paid") setStatus("paid");
      else if (r.status === "expired") setStatus("expired");
      // Entrou menos que o devido: gera o Pix do que falta.
      else if (r.status === "parcial") setTentativa((n) => n + 1);
      return r.status;
    } catch {
      return "pending";
    } finally {
      setConferindo(false);
    }
  };
  useEffect(() => {
    if (!chargeId || status !== "pending") return;
    let vivo = true;
    const tentar = async () => {
      try {
        const r = await conferir({ data: { chargeId } });
        if (!vivo) return;
        if (r.status === "paid") setStatus("paid");
        else if (r.status === "expired") setStatus("expired");
        else if (r.status === "parcial") setTentativa((n) => n + 1);
      } catch {
        /* sem internet agora: tenta na próxima */
      }
    };
    const id = window.setInterval(tentar, 5000);
    // Celular desbloqueado ou volta para a tela: confere na hora (com a tela apagada o navegador para).
    const aoVoltar = () => {
      if (document.visibilityState === "visible") void tentar();
    };
    document.addEventListener("visibilitychange", aoVoltar);
    window.addEventListener("focus", aoVoltar);
    return () => {
      vivo = false;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", aoVoltar);
      window.removeEventListener("focus", aoVoltar);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chargeId, status]);

  // Venceu na tela: para de conferir e oferece um Pix novo.
  const restante = useRestante(info?.kind === "ok" ? info.expiresAt : null);
  useEffect(() => {
    if (status === "pending" && restante === 0) setStatus("expired");
  }, [restante, status]);

  return { info, status, restante, conferindo, conferirAgora, novo: () => setTentativa((n) => n + 1) };
}

/** Pix anterior caiu a menos: este QR cobra só o que falta. */
function AvisoFalta({ jaPago, falta, entregador }: { jaPago: number; falta: number; entregador?: boolean }) {
  return (
    <div className="mt-3.5 rounded-[12px] border border-amber-300 bg-amber-50 px-3.5 py-3 text-left text-[13.5px] leading-snug text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
      <b className="font-extrabold">Recebemos {brl(jaPago)}.</b> Falta {brl(falta)}
      {entregador ? ": não entregue antes deste Pix." : " para concluir o pedido. Este Pix é só do valor que falta."}
    </div>
  );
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

/** Tempo restante: 23:59:59 (com horas) ou 09:59 (menos de 1 hora). */
const mmss = (s: number) => {
  const p = (n: number) => String(n).padStart(2, "0");
  const h = Math.floor(s / 3600);
  return h > 0 ? `${p(h)}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}` : `${p(Math.floor(s / 60))}:${p(s % 60)}`;
};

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
 * Tela do Pix (checkout e link do pedido): prazo, QR Code, valor e "Copiar código", com o resumo ao lado.
 * Muda sozinha para "Pagamento recebido" quando o Pix cai.
 */
export function PixTela({
  alvo,
  onPaid,
  pago,
  semPix,
  resumo,
  resumoTotal,
  resumoItens,
  subtitulo,
  pagoTexto,
  vencido,
}: {
  alvo: PixAlvo;
  /** Linha embaixo de "Pague com Pix" (ex.: "Pedido #AV876C6B"). */
  subtitulo?: string;
  /** Texto de "Pagamento recebido!" (padrão: o do pedido). */
  pagoTexto?: string;
  /** Pix vencido: troca "Gerar novo Pix" (ex.: Pix avulso só fala no WhatsApp). */
  vencido?: { texto: string; acao: ReactNode };
  onPaid?: () => void;
  /** Conteúdo depois de pago (botões). */
  pago?: ReactNode;
  /** O que mostrar quando o Pix não pode ser gerado (ex.: falar no WhatsApp). */
  semPix?: ReactNode;
  /** Resumo do pedido (ao lado no computador, recolhido no celular). */
  resumo?: ReactNode;
  resumoTotal?: number;
  resumoItens?: number;
}) {
  const [verResumo, setVerResumo] = useState(false);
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
          {pagoTexto ?? `Seu pedido ${code} está confirmado. Você recebe as novidades da entrega pelo WhatsApp.`}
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
    <>
      {resumo && (
        <div className="border-b border-border bg-card lg:hidden">
          <button
            type="button"
            onClick={() => setVerResumo((v) => !v)}
            aria-expanded={verResumo}
            className="flex w-full items-center justify-between px-4 py-3.5 text-[13.5px] font-extrabold text-primary"
          >
            <span className="inline-flex items-center gap-1.5">
              {verResumo ? "Ocultar resumo" : "Ver resumo"}
              {resumoItens ? ` · ${resumoItens} ${resumoItens === 1 ? "item" : "itens"}` : ""}
              <ChevronDown className={`h-4 w-4 transition-transform ${verResumo ? "rotate-180" : ""}`} />
            </span>
            <span className="text-base font-extrabold tabular-nums text-foreground">
              {brl(resumoTotal ?? ok!.amount)}
            </span>
          </button>
          {verResumo && <div className="space-y-4 px-4 pb-4">{resumo}</div>}
        </div>
      )}
      <div
        className={`mx-auto grid items-start gap-7 px-4 pb-12 pt-4 sm:px-6 sm:pb-[60px] sm:pt-[26px] ${
          resumo ? "max-w-[1200px] lg:grid-cols-[minmax(0,1fr)_370px]" : "max-w-[640px]"
        }`}
      >
        <main className="min-w-0 rounded-[16px] border border-border bg-card p-[18px] text-center sm:p-[22px]">
          <h1 className="text-left text-[17px] font-extrabold text-foreground">Pague com Pix</h1>
          {subtitulo && <p className="mt-1 text-left text-[13px] text-muted-foreground">{subtitulo}</p>}
          {status === "expired" ? (
            <div className="mx-auto max-w-[420px] py-12">
              <p className="text-lg font-extrabold text-foreground">Este Pix expirou</p>
              <p className="mt-1.5 text-sm text-muted-foreground">
                {vencido?.texto ?? "Gere um novo para concluir sua compra."}
              </p>
              {vencido ? (
                <div className="mt-5 grid gap-2.5">{vencido.acao}</div>
              ) : (
                <Button
                  onClick={novo}
                  className="mt-5 h-[46px] w-full rounded-[10px] text-[15px] font-extrabold shadow-none"
                >
                  <RefreshCw className="mr-2 h-4 w-4" /> Gerar novo Pix
                </Button>
              )}
            </div>
          ) : (
            <>
              {ok!.jaPago ? <AvisoFalta jaPago={ok!.jaPago} falta={ok!.amount} /> : null}
              <p className="mt-4 text-sm font-semibold text-muted-foreground">Pague seu Pix dentro de</p>
              <p className="text-[30px] font-extrabold leading-tight tabular-nums tracking-wide text-primary">
                {restante !== null ? mmss(restante) : "24:00:00"}
              </p>
              <div className="mx-auto mt-3.5 grid h-[252px] w-[252px] place-items-center rounded-[16px] border border-border bg-white">
                {qr ? (
                  <img src={qr} alt="QR Code do Pix" className="h-[224px] w-[224px]" />
                ) : (
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                )}
              </div>
              <p className="mt-3.5 text-sm text-muted-foreground">Aponte a câmera do seu celular</p>
              <p className="mt-2.5 text-sm text-foreground">
                Valor do Pix: <b className="font-extrabold">{brl(ok!.amount)}</b>
              </p>
              <p className="mt-3.5 truncate rounded-[10px] bg-[#f1f6fb] px-3.5 py-[13px] text-left text-[12.5px] text-muted-foreground">
                {ok!.copyPaste}
              </p>
              <Button
                onClick={() => copiar(ok!.copyPaste)}
                className="mt-2.5 h-[46px] w-full rounded-[10px] text-[15px] font-extrabold shadow-none"
              >
                <Copy className="mr-2 h-[18px] w-[18px]" /> Copiar código
              </Button>
              <p
                className="mt-3.5 inline-flex items-center gap-2 text-sm font-bold text-muted-foreground"
                role="status"
              >
                <Loader2 className="h-4 w-4 animate-spin text-primary" /> Aguardando pagamento
              </p>
            </>
          )}
        </main>
        {resumo && (
          <aside className="hidden space-y-4 rounded-[16px] border border-border bg-card p-[22px] lg:block">
            <h2 className="text-[17px] font-extrabold text-foreground">Resumo</h2>
            {resumo}
          </aside>
        )}
      </div>
    </>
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
              {!chave && ok?.jaPago ? <AvisoFalta jaPago={ok.jaPago} falta={ok.amount} entregador /> : null}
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
                ok && (
                  <>
                    <Aguardando />
                    <Button
                      variant="outline"
                      className="w-full"
                      disabled={bp.conferindo}
                      onClick={async () => {
                        const st = await bp.conferirAgora();
                        if (st === "pending") toast("Ainda não apareceu. Confira de novo em alguns segundos.");
                        if (st === "parcial") toast("Entrou só parte do valor. Gerando o Pix do que falta.");
                      }}
                    >
                      {bp.conferindo ? (
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="mr-2 h-4 w-4" />
                      )}
                      Cliente já pagou? Conferir agora
                    </Button>
                  </>
                )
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

/* ================= Link do Pix: auravit.site/pix/<id> ================= */

function LinhaResumo({ rotulo, valor, forte }: { rotulo: string; valor: string; forte?: boolean }) {
  return (
    <div
      className={`flex items-start justify-between gap-3 ${forte ? "pt-1 text-[18px] font-extrabold text-primary" : "text-sm text-muted-foreground"}`}
    >
      <span>{rotulo}</span>
      <span className="text-right tabular-nums">{valor}</span>
    </div>
  );
}

function ResumoPix({ pedido }: { pedido: NonNullable<PixLinkData["pedido"]> }) {
  return (
    <>
      <ul className="space-y-3">
        {pedido.itens.map((it, i) => (
          <li key={i} className="flex items-start justify-between gap-3 text-sm">
            <span className="min-w-0 text-foreground">
              <b className="font-extrabold">{it.qtd}x</b> {it.nome}
              <span className="block text-xs text-muted-foreground">{it.formato === "box" ? "Caixa" : "Ampola"}</span>
            </span>
            <span className="shrink-0 font-bold tabular-nums text-foreground">{brl(it.valor)}</span>
          </li>
        ))}
      </ul>
      <div className="space-y-2 border-t border-border pt-4">
        <LinhaResumo rotulo="Subtotal" valor={brl(pedido.subtotal)} />
        {pedido.desconto > 0 && <LinhaResumo rotulo="Desconto" valor={`− ${brl(pedido.desconto)}`} />}
        <LinhaResumo rotulo="Frete" valor={pedido.frete > 0 ? brl(pedido.frete) : "Grátis"} />
        <LinhaResumo rotulo="Total" valor={brl(pedido.total)} forte />
      </div>
    </>
  );
}

/** Página do link do Pix (pedido ou avulso), mandado pela extensão do WhatsApp. */
export function PixLinkPage() {
  const info = useLoaderData({ strict: false }) as PixLinkData | undefined;
  const { id } = useParams({ strict: false }) as { id: string };
  const pedido = info?.pedido ?? null;
  // Pix de pedido vencido: "Gerar novo Pix" cria outro para o mesmo pedido.
  const [alvo, setAlvo] = useState<PixAlvo>({ chargeId: info?.chargeId ?? id });
  const wa =
    waLink(STORE_WHATSAPP, pedido ? `Olá! Sobre o Pix do pedido ${pedido.code}.` : "Olá! Sobre o meu Pix.") ??
    "https://wa.me/";
  const botaoWa = (rotulo: string) => (
    <a
      href={wa}
      target="_blank"
      rel="noopener noreferrer"
      className="flex h-12 w-full items-center justify-center rounded-[10px] bg-emerald-600 text-[15px] font-extrabold text-white transition hover:bg-emerald-700"
    >
      {rotulo}
    </a>
  );
  const itens = pedido?.itens.reduce((n, it) => n + it.qtd, 0) ?? 0;
  return (
    <div className="min-h-screen bg-background font-sans text-foreground">
      <SecureHeader label="Pagamento seguro" linkHome={false} />
      <PixTela
        key={alvo.chargeId ?? alvo.orderId}
        alvo={alvo}
        subtitulo={pedido ? `Pedido ${pedido.code}` : undefined}
        resumo={pedido ? <ResumoPix pedido={pedido} /> : undefined}
        resumoTotal={pedido?.total}
        resumoItens={itens || undefined}
        pagoTexto={
          pedido
            ? `Seu pedido ${pedido.code} está confirmado. Você recebe as novidades da entrega pelo WhatsApp.`
            : "Recebemos o seu Pix. Obrigado!"
        }
        pago={botaoWa("Voltar para o WhatsApp")}
        semPix={botaoWa("Falar com a Auravit no WhatsApp")}
        vencido={
          pedido
            ? {
                texto: "Gere um novo para concluir sua compra.",
                acao: (
                  <>
                    <Button
                      onClick={() => setAlvo({ orderId: pedido.orderId })}
                      className="h-[46px] w-full rounded-[10px] text-[15px] font-extrabold shadow-none"
                    >
                      <RefreshCw className="mr-2 h-4 w-4" /> Gerar novo Pix
                    </Button>
                    {botaoWa("Falar com a Auravit no WhatsApp")}
                  </>
                ),
              }
            : { texto: "Peça um novo Pix pelo WhatsApp.", acao: botaoWa("Falar com a Auravit no WhatsApp") }
        }
      />
    </div>
  );
}
