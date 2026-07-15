import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { waNumber } from "@/utils/format";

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
  if (!number) return null;

  const dim = size === "md" ? "h-9 w-9" : "h-8 w-8";
  const icon = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";

  // Estratégia principal: wa.me (padrão universal, funciona em web/mobile/desktop).
  // Fallback 1: api.whatsapp.com/send (mais tolerante em iframes/sandbox).
  // Fallback 2: whatsapp:// (deep link do app nativo).
  const text = message ? encodeURIComponent(message) : "";
  const waMe = `https://wa.me/${number}${text ? `?text=${text}` : ""}`;
  const apiSend = `https://api.whatsapp.com/send?phone=${number}${text ? `&text=${text}` : ""}`;
  const deepLink = `whatsapp://send?phone=${number}${text ? `&text=${text}` : ""}`;

  function openWa(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    e.stopPropagation();
    // 1) wa.me em nova aba
    try {
      const w = window.open(waMe, "_blank", "noopener,noreferrer");
      if (w && !w.closed) return;
    } catch { /* noop */ }
    // 2) api.whatsapp.com/send em nova aba
    try {
      const w = window.open(apiSend, "_blank", "noopener,noreferrer");
      if (w && !w.closed) return;
    } catch { /* noop */ }
    // 3) navega a aba atual como último recurso (deep link → wa.me)
    try {
      window.location.href = deepLink;
      setTimeout(() => { window.location.href = waMe; }, 400);
    } catch {
      toast.error("Não foi possível abrir o WhatsApp. Permita pop-ups e tente novamente.");
    }
  }

  return (
    <a
      href={waMe}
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
