import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { waLink, waNumber } from "@/utils/format";

/** Botão redondo verde que abre a conversa no WhatsApp em nova aba. */
export function WhatsAppButton({
  phone,
  message,
  size = "sm",
  className = "",
}: {
  phone: string | null | undefined;
  message?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const number = waNumber(phone);
  const url = waLink(phone, message);
  if (!url || !number) return null;

  const dim = size === "md" ? "h-9 w-9" : "h-8 w-8";
  const icon = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";

  // api.whatsapp.com/send é mais tolerante que wa.me em iframes/sandbox.
  const primary = `https://api.whatsapp.com/send?phone=${number}${
    message ? `&text=${encodeURIComponent(message)}` : ""
  }`;

  function openWa(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    e.stopPropagation();
    try {
      const w = window.open(primary, "_blank", "noopener,noreferrer");
      if (w && !w.closed) return;
    } catch { /* noop */ }
    // Popup bloqueado: navega a aba atual como último recurso.
    try {
      window.location.href = primary;
    } catch {
      toast.error("Não foi possível abrir o WhatsApp. Permita pop-ups e tente novamente.");
    }
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={openWa}
      title="Abrir conversa no WhatsApp"
      aria-label="Enviar mensagem no WhatsApp"
      className={`inline-flex ${dim} items-center justify-center rounded-full bg-[#25D366] text-white shadow-sm transition hover:brightness-110 hover:shadow-md ${className}`}
    >
      <MessageCircle className={icon} strokeWidth={2.4} />
    </a>
  );
}
