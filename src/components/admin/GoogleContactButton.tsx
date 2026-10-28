import { Contact, BadgeCheck } from "lucide-react";
import type { Client } from "@/types";

// A marcação é automática: o banco sincroniza o cliente com o Google Contatos
// e grava google_contact_id. O estado aparece só pela cor do símbolo.
export function GoogleContactButton({ client }: { client: Client; onChanged?: () => void }) {
  const saved = Boolean(client.googleContactId);

  const handleOpen = () => {
    if (!client.googleContactId) return;
    window.open(
      `https://contacts.google.com/person/${encodeURIComponent(client.googleContactId.replace(/^people\//, ""))}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  return (
    <button
      type="button"
      onClick={handleOpen}
      aria-disabled={!saved}
      aria-label={saved ? "Salvo no Google Contatos" : "Aguardando sincronização com o Google Contatos"}
      className={`relative rounded-lg p-2 transition hover:bg-accent ${
        saved ? "text-primary" : "cursor-default text-muted-foreground opacity-60"
      }`}
    >
      <Contact className="h-4 w-4" />
      {saved && <BadgeCheck className="absolute -bottom-0.5 -right-0.5 h-3 w-3 text-primary" />}
    </button>
  );
}
