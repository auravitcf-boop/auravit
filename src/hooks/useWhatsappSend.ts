import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { sendWhatsappMessage } from "@/lib/whatsapp.functions";
import { waLink } from "@/utils/format";

type Kind = "followup" | "order_link" | "order_template";

/** Sends via the WhatsApp API; on failure, warns with a button that opens WhatsApp with the message ready. */
export function useWhatsappSend() {
  const send = useServerFn(sendWhatsappMessage);
  return async (phone: string, message: string, kind: Kind, refId?: string): Promise<boolean> => {
    let err: string | undefined;
    try {
      const r = await send({ data: { phone, message, kind, refId } });
      if (r.ok) { toast.success("Mensagem enviada pelo WhatsApp"); return true; }
      err = r.error;
    } catch {}
    const href = waLink(phone, message);
    toast.warning(`Não foi possível enviar pela API${err ? ` (${err})` : ""}.`, {
      duration: 15000,
      action: href ? { label: "Abrir WhatsApp", onClick: () => window.open(href, "_blank") } : undefined,
    });
    return false;
  };
}
