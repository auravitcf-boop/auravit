import { MapPin, MessageCircle, Pencil } from "lucide-react";
import type { Client } from "@/types";
import { maskPhone } from "@/utils/format";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

function titleCase(name: string) {
  if (name !== name.toUpperCase()) return name;
  return name.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_m, sp, ch) => sp + ch.toUpperCase())
    .replace(/\b(Dos|Das|De|Da|Do|E)\b/g, (w) => w.toLowerCase());
}

function Highlight({ text, q }: { text: string; q: string }) {
  const n = norm(q.trim());
  const i = n ? norm(text).indexOf(n) : -1;
  if (i < 0) return <>{text}</>;
  return <>{text.slice(0, i)}<span className="text-primary">{text.slice(i, i + n.length)}</span>{text.slice(i + n.length)}</>;
}

export function ClientSearchResults({ clients, q, onPick, onEdit }: { clients: Client[]; q: string; onPick: (c: Client) => void; onEdit?: (c: Client) => void }) {
  const nq = norm(q.trim());
  const digits = q.replace(/\D/g, "");
  const list = clients.filter((c) => norm(c.name).includes(nq) || (digits.length > 0 && c.whatsapp.replace(/\D/g, "").includes(digits))).slice(0, 8);
  return (
    <div className="absolute left-0 top-full z-[100] mt-2 w-full overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-2xl animate-in fade-in slide-in-from-top-2">
      <div className="border-b border-border px-4 py-3 text-sm font-bold">
        {list.length === 0 ? "Nenhum cliente encontrado" : `${list.length} ${list.length === 1 ? "cliente encontrado" : "clientes encontrados"}`}
      </div>
      {list.length > 0 && (
        <ul className="max-h-[320px] space-y-2 overflow-y-auto p-2">
          {list.map((c) => {
            const name = titleCase(c.name);
            const city = (c as Client & { city?: string }).city;
            return (
              <li key={c.id}>
                <div role="button" tabIndex={0} onClick={() => onPick(c)} onKeyDown={(e) => e.key === "Enter" && onPick(c)}
                  className="flex cursor-pointer flex-col gap-3 rounded-xl border border-border bg-secondary p-3 transition-colors hover:border-primary/50 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start gap-1.5"><div className="break-words text-sm font-bold"><Highlight text={name} q={q} /></div>
                      {onEdit && <button type="button" aria-label="Editar cliente" onClick={(e) => { e.stopPropagation(); onEdit(c); }} onKeyDown={(e) => e.stopPropagation()} className="grid h-7 w-7 shrink-0 -my-1 place-items-center rounded-full text-muted-foreground hover:bg-background hover:text-primary"><Pencil className="h-3.5 w-3.5" /></button>}</div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1"><MessageCircle className="h-3.5 w-3.5 text-success" />{maskPhone(c.whatsapp)}</span>
                      {city && <span className="inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5"><MapPin className="h-3 w-3" />{city}</span>}
                    </div>
                  </div>
                  <span className="inline-flex h-9 shrink-0 items-center justify-center rounded-full bg-primary px-4 text-xs font-bold text-primary-foreground">Selecionar</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
