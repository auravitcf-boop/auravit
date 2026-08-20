import { MessageCircle } from "lucide-react";
import { waNumber } from "@/utils/format";

export function WhatsAppButton({
  phone,
  message,
  className = "",
}: {
  phone: string | null | undefined;
  message?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  const number = waNumber(phone);
  if (!number) return null;

  const text = message ? encodeURIComponent(message) : "";
  const waMe = `https://wa.me/${number}${text ? `?text=${text}` : ""}`;

  return (
    <a
      href={waMe}
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center justify-center p-2 rounded border hover:bg-accent ${className}`}
    >
      <MessageCircle size={16} />
    </a>
  );
}
