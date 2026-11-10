import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { sendWhatsappMessage } from "@/lib/whatsapp.functions";
import { whatsappLink } from "@/utils/format";

type Kind = "followup" | "order_link" | "order_template";

/** Sends via the WhatsApp API; on any failure, warns and opens WhatsApp with the message ready. */
export function useWhatsappSend() {
  const send = useServerFn(sendWhatsappMessage);
  return async (phone: string, message: string, kind: Kind, refId?: string): Promise<boolean> => {
    // Open the fallback window synchronously-ish only when needed.
    try {
      const r = await send({ data: { phone, message, kind, refId } });
      if (r.ok) { toast.success("Mensagem enviada pelo WhatsApp"); return true; }
      toast.warning(`Não foi possível enviar pela API (${r.error ?? "erro"}). Abrindo o WhatsApp.`);
    } catch (e: any) {
      toast.warning("Não foi possível enviar pela API. Abrindo o WhatsApp.");
    }
    const href = whatsappLink(phone, message);
    if (href) window.open(href, "_blank");
    return false;
  };
}
