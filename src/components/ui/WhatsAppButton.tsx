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

  // api.whatsapp.com/send costuma ser mais tolerante a bloqueios do que wa.me.
  const fallback = `https://api.whatsapp.com/send?phone=${number}${
    message ? `&text=${encodeURIComponent(message)}` : ""
  }`;

  function openWa(e: React.MouseEvent<HTMLAnchorElement>) {
    e.stopPropagation();
    // Deixa o comportamento nativo do <a target="_blank"> tentar primeiro.
    // Se estiver bloqueado por sandbox/iframe, o click nativo pode falhar silenciosamente.
    // Como fallback assíncrono, disparamos window.open logo em seguida.
    setTimeout(() => {
      try {
        const w = window.open(fallback, "_blank", "noopener,noreferrer");
        if (!w || w.closed) {
          toast.message("Abrindo WhatsApp…", { description: "Se o pop-up foi bloqueado, permita e tente novamente." });
        }
      } catch {
        /* noop */
      }
    }, 0);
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
