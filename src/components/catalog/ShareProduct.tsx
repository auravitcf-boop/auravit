import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { slugify } from "@/utils/product-url";

const WHATSAPP_PATH =
  "M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .1-3.3-.8-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.1 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.6-.1l1.9.9c.3.1.5.2.5.3.1.1.1.6-.1 1.2z";

const iconButton = "tap grid h-9 w-9 place-items-center rounded-full transition";

/**
 * Linha "Compartilhar" da página do produto: manda o link curto (auravit.site/tg15mg) pelo WhatsApp
 * ou copia. O link curto abre o endereço completo do produto.
 */
export function ShareProduct({ name }: { name: string }) {
  const [copied, setCopied] = useState(false);
  const link = `https://auravit.site/${slugify(name)}`;
  const waHref = `https://wa.me/?text=${encodeURIComponent(`${name} — Auravit\n${link}`)}`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success("Link copiado");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não foi possível copiar o link");
    }
  };

  return (
    <div className="mt-3.5 flex items-center gap-2.5 border-t border-border pt-3.5 text-[13px] font-bold text-muted-foreground">
      Compartilhar
      <a
        href={waHref}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Enviar pelo WhatsApp"
        title="Enviar pelo WhatsApp"
        className={`${iconButton} bg-[#e7f8ee] text-[#1fa855] hover:bg-[#d3f2df]`}
      >
        <svg viewBox="0 0 24 24" fill="currentColor" className="h-[17px] w-[17px]" aria-hidden>
          <path d={WHATSAPP_PATH} />
        </svg>
      </a>
      <button
        type="button"
        onClick={copy}
        aria-label="Copiar link"
        title="Copiar link"
        className={`${iconButton} bg-secondary text-foreground hover:bg-secondary/70`}
      >
        {copied ? <Check className="h-[17px] w-[17px] text-success" aria-hidden /> : <Copy className="h-[17px] w-[17px]" aria-hidden />}
      </button>
    </div>
  );
}
