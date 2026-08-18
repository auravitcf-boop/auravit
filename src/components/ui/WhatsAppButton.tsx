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
  const text = message ? encodeURIComponent(message) : "";
  const waMe = `https://wa.me/${number}${text ? `?text=${text}` : ""}`;
  const deepLink = `whatsapp://send?phone=${number}${text ? `&text=${text}` : ""}`;

  function openWa(e: React.MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    e.stopPropagation();
    
    // 1) wa.me em nova aba
    try {
      const w = window.open(waMe, "_blank", "noopener,noreferrer");
      if (w && !w.closed) return;
    } catch { /* noop */ }

    // 2) navega a aba atual como último recurso (deep link → wa.me)
    try {
      window.location.href = deepLink;
      setTimeout(() => { window.location.href = waMe; }, 400);
    } catch {
      // toast.error removed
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
      className={`inline-flex ${className.includes('h-') ? '' : dim} items-center justify-center rounded-full bg-white/10 text-white/60 shadow-sm transition hover:bg-white/15 hover:text-white border border-white/5 ${className}`}
    >
      <MessageCircle className={icon} strokeWidth={2.4} />
      {className.includes('px-') && !className.includes('w-') && <span className="ml-2">WhatsApp</span>}
    </a>
  );
}
