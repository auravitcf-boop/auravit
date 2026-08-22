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

function esc(v: string) {
  return v.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
}

function buildVCard(client: Client) {
  const parts = (client.name || "").trim().split(/\s+/);
  const first = parts[0] ?? "";
  const last = parts.slice(1).join(" ");
  const street = [client.street, client.number, client.complement].filter(Boolean).join(", ");

  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${esc(last)};${esc(first)};;;`,
    `FN:${esc(client.name || "")}`,
  ];
  if (client.whatsapp) lines.push(`TEL;TYPE=CELL:${esc(client.whatsapp)}`);
  if (client.email) lines.push(`EMAIL;TYPE=INTERNET:${esc(client.email)}`);
  if (street || client.city || client.state || client.cep || client.neighborhood) {
    lines.push(
      `ADR;TYPE=HOME:;${esc(client.neighborhood ?? "")};${esc(street)};${esc(client.city ?? "")};${esc(
        client.state ?? "",
      )};${esc(client.cep ?? "")};Brasil`,
    );
  }
  lines.push("END:VCARD");
  return lines.join("\r\n");
}

function downloadVCard(client: Client) {
  const blob = new Blob([buildVCard(client)], { type: "text/vcard;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${(client.name || "contato").replace(/[^\p{L}\p{N}\s-]/gu, "").trim() || "contato"}.vcf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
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
    downloadVCard(client);
    const url = client.googleContactId
      ? `https://contacts.google.com/person/${encodeURIComponent(client.googleContactId)}`
      : "https://contacts.google.com/";
    window.open(url, "_blank", "noopener,noreferrer");
    toast.success("Cartão de contato baixado — importe no Google Contatos");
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
            Clique para baixar o contato e abrir o Google. Clique direito para marcar/desmarcar.
          </span>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
