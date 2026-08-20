import { useState } from "react";
import { Contact, BadgeCheck } from "lucide-react";
import { toast } from "sonner";
import { setClientGoogleContact } from "@/services/db";
import type { Client } from "@/types";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";

function buildContactUrl(client: Client) {
  if (client.googleContactId) {
    return `https://contacts.google.com/person/${encodeURIComponent(client.googleContactId)}`;
  }
  const address = [
    [client.street, client.number].filter(Boolean).join(", "),
    client.complement,
    client.neighborhood,
    [client.city, client.state].filter(Boolean).join("/"),
    client.cep,
  ]
    .filter(Boolean)
    .join(" - ");

  const params = new URLSearchParams();
  if (client.name) params.set("name", client.name);
  if (client.whatsapp) params.set("phone", client.whatsapp);
  if (client.email) params.set("email", client.email);
  if (address) params.set("address", address);
  return `https://contacts.google.com/new?${params.toString()}`;
}

export function GoogleContactButton({
  client,
  onChanged,
}: {
  client: Client;
  onChanged?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const saved = Boolean(client.googleSyncedAt);

  const label = saved
    ? `Salvo no Google Contatos em ${new Date(client.googleSyncedAt!).toLocaleDateString("pt-BR")}`
    : "Salvar no Google Contatos";

  const handleOpen = () => {
    window.open(buildContactUrl(client), "_blank", "noopener,noreferrer");
  };

  const handleToggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    try {
      setBusy(true);
      if (saved) {
        await setClientGoogleContact(client.id, null);
        toast.success("Marcação removida");
      } else {
        await setClientGoogleContact(client.id, Date.now());
        toast.success("Cliente marcado como salvo no Google Contatos");
      }
      onChanged?.();
    } catch (err: any) {
      toast.error(err?.message ?? "Falha ao alterar marcação");
    } finally {
      setBusy(false);
    }
  };

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            disabled={busy}
            onClick={handleOpen}
            onContextMenu={handleToggle}
            aria-label={label}
            className={`relative rounded-lg p-2 transition disabled:opacity-50 hover:bg-accent ${
              saved ? "text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <Contact className="h-4 w-4" />
            {saved && (
              <BadgeCheck className="absolute -bottom-0.5 -right-0.5 h-3 w-3 text-primary" />
            )}
          </button>
        </TooltipTrigger>
        <TooltipContent side="top">
          {label}
          <span className="block text-[10px] opacity-70">
            Clique para abrir no Google Contatos. Clique direito para marcar/desmarcar.
          </span>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
