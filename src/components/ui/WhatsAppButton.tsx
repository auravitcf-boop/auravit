import { MessageCircle } from "lucide-react";
import { digitsOnly } from "@/utils/format";

/** Botão redondo verde que abre wa.me/55<numero> em nova aba. */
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
  const digits = digitsOnly(phone ?? "");
  if (!digits || digits.length < 10) return null;
  const withCountry = digits.startsWith("55") ? digits : `55${digits}`;
  const url = `https://wa.me/${withCountry}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
  const dim = size === "md" ? "h-9 w-9" : "h-8 w-8";
  const icon = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      title="Abrir conversa no WhatsApp"
      aria-label="Enviar mensagem no WhatsApp"
      className={`inline-flex ${dim} items-center justify-center rounded-full bg-[#25D366] text-white shadow-sm transition hover:brightness-110 hover:shadow-md ${className}`}
    >
      <MessageCircle className={icon} strokeWidth={2.4} />
    </a>
  );
}
