import { Contact, BadgeCheck } from "lucide-react";
import type { Client } from "@/types";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

// A marcação é automática: o banco sincroniza o cliente com o Google Contatos
// e grava google_contact_id / last_google_sync_at. Não há marcação manual.
export function GoogleContactButton({ client }: { client: Client; onChanged?: () => void }) {
  const saved = Boolean(client.googleContactId);

  const label = saved
    ? client.googleSyncedAt
      ? `Salvo no Google Contatos (atualizado em ${new Date(client.googleSyncedAt).toLocaleDateString("pt-BR")})`
      : "Salvo no Google Contatos"
    : "Aguardando sincronização com o Google Contatos";

  const handleOpen = () => {
    if (!client.googleContactId) return;
    window.open(
      `https://contacts.google.com/person/${encodeURIComponent(client.googleContactId.replace(/^people\//, ""))}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  return (
    <TooltipProvider delayDuration={200}>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={handleOpen}
            aria-disabled={!saved}
            aria-label={label}
            className={`relative rounded-lg p-2 transition hover:bg-accent ${
              saved ? "text-primary" : "cursor-default text-muted-foreground opacity-60"
            }`}
          >
            <Contact className="h-4 w-4" />
            {saved && <BadgeCheck className="absolute -bottom-0.5 -right-0.5 h-3 w-3 text-primary" />}
          </button>
        </TooltipTrigger>
        <TooltipContent side="top">
          {label}
          <span className="block text-[10px] opacity-70">
            {saved ? "Clique para abrir no Google Contatos." : "A sincronização é automática e leva até 2 minutos."}
          </span>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
