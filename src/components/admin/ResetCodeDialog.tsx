import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { Copy, KeyRound, Loader2, MessageCircle } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { createPasswordResetCode } from "@/lib/password-reset.functions";
import { getPublicBaseUrl } from "@/lib/public-url";
import type { Client } from "@/types";
import { waLink } from "@/utils/format";
import { RESET_CODE_TTL_MINUTES } from "@/utils/password-reset";

/** Gera o código de uso único para o cliente criar uma nova senha; o envio é manual, pelo admin. */
export function ResetCodeDialog({ client, onClose }: { client: Client | null; onClose: () => void }) {
  const generate = useServerFn(createPasswordResetCode);
  const [result, setResult] = useState<{ code: string; expiresAt: string; email: string } | null>(null);
  const mutation = useMutation({
    mutationFn: (clientId: string) => generate({ data: { clientId } }),
    onSuccess: setResult,
    onError: (e) => toast.error(e instanceof Error ? e.message : "Não foi possível gerar o código."),
  });

  useEffect(() => {
    if (!client) setResult(null);
  }, [client]);

  if (!client) return null;

  const firstName = client.name.trim().split(/\s+/)[0] ?? "";
  const message = result
    ? `Olá, ${firstName}! Seu código para criar uma nova senha na Auravit é *${result.code}*.\n\n` +
      `Ele vale por ${RESET_CODE_TTL_MINUTES} minutos e só pode ser usado uma vez.\n\n` +
      `Acesse ${getPublicBaseUrl()}/auth, toque em "Esqueci minha senha" e informe seu e-mail (${result.email}), ` +
      `o código e o CPF ou WhatsApp do seu cadastro.`
    : "";
  const wa = result ? waLink(client.whatsapp, message) : null;
  const until = result
    ? new Date(result.expiresAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })
    : "";

  const copy = async (text: string, done: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(done);
    } catch {
      toast.error("Não foi possível copiar. Selecione o texto e copie manualmente.");
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Código de acesso</DialogTitle>
          <DialogDescription>
            Para {client.name} criar uma nova senha sem e-mail. Confirme que é a própria pessoa antes de enviar.
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-border bg-secondary p-4 text-center">
              <p
                aria-label="Código gerado"
                className="num select-all text-[34px] font-extrabold tracking-[0.3em] text-foreground"
              >
                {result.code}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Válido até {until} · uso único · 5 tentativas
              </p>
            </div>
            <p className="break-all text-sm text-muted-foreground">
              E-mail de acesso: <span className="font-bold text-foreground">{result.email}</span>
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                variant="secondary"
                className="h-11 gap-2 rounded-[10px]"
                onClick={() => copy(result.code, "Código copiado")}
              >
                <Copy className="h-4 w-4" /> Copiar código
              </Button>
              {wa ? (
                <Button asChild className="h-11 gap-2 rounded-[10px]">
                  <a href={wa} target="_blank" rel="noreferrer">
                    <MessageCircle className="h-4 w-4" /> Abrir WhatsApp
                  </a>
                </Button>
              ) : (
                <Button className="h-11 gap-2 rounded-[10px]" onClick={() => copy(message, "Mensagem copiada")}>
                  <Copy className="h-4 w-4" /> Copiar mensagem
                </Button>
              )}
            </div>
            <p className="text-xs text-muted-foreground">
              Este código não aparece de novo. Se precisar, gere outro: o anterior deixa de valer.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <ul className="space-y-1.5 text-sm text-muted-foreground">
              <li>• Vale por {RESET_CODE_TTL_MINUTES} minutos e para uma única troca.</li>
              <li>• O cliente também informa o CPF (ou o WhatsApp do cadastro, se não houver CPF).</li>
              <li>• Nada é enviado sozinho: você copia ou abre o WhatsApp.</li>
            </ul>
            <Button
              className="h-11 w-full gap-2 rounded-[10px] font-extrabold"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(client.id)}
            >
              {mutation.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
              Gerar código
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
