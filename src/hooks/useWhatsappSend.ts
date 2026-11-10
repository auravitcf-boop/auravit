import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { sendWhatsappMessage } from "@/lib/whatsapp.functions";
import { waLink } from "@/utils/format";

type Kind = "followup" | "order_link" | "order_template";

/** Sends via the WhatsApp API; on any failure, warns and opens WhatsApp with the message ready. */
export function useWhatsappSend() {
  const send = useServerFn(sendWhatsappMessage);
  const fallback = (err?: string) => {
    const href = waLink(phone0, msg0);
    toast.warning(`Não foi possível enviar pela API${err ? ` (${err})` : ""}.`, {
      duration: 15000,
      action: href ? { label: "Abrir WhatsApp", onClick: () => window.open(href, "_blank") } : undefined,
    });
  };
  let phone0 = "", msg0 = "";
  return async (phone: string, message: string, kind: Kind, refId?: string): Promise<boolean> => {
    phone0 = phone; msg0 = message;
    try {
      const r = await send({ data: { phone, message, kind, refId } });
      if (r.ok) { toast.success("Mensagem enviada pelo WhatsApp"); return true; }
      fallback(r.error);
    } catch {
      fallback();
    }
    return false;
  };
}
