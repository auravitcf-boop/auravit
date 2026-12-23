import { useId, useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { brl } from "@/utils/format";

/** Resumo do pedido: o mesmo no checkout, no pedido por link e na tela do Pix. */
export type SummaryLine = { key: string; name: string; image?: string; variant?: string; qty: number; total: number };
export type SummaryRowData = { label: string; value: string; muted?: boolean };

const countText = (n: number) => `${n} ${n === 1 ? "item" : "itens"}`;

/** Produtos, com foto e valor. */
export function SummaryItems({ items }: { items: SummaryLine[] }) {
  // O link do Pix não traz as fotos: sem nenhuma, a lista fica só com o texto.
  const photos = items.some((l) => l.image);
  return (
    <ul className="divide-y divide-border">
      {items.map((l) => (
        <li key={l.key} className="flex items-center gap-3 py-3">
          {photos && (
            <div className="h-14 w-14 shrink-0 rounded-[18px] bg-primary-soft p-1">
              {l.image && (
                <img
                  src={l.image}
                  alt={l.name}
                  loading="lazy"
                  className="h-full w-full object-contain mix-blend-multiply"
                />
              )}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-sm font-extrabold text-foreground">{l.name}</p>
            <p className="mt-0.5 text-[12.5px] text-muted-foreground">
              {l.variant ? `${l.variant} · ` : ""}
              {l.qty}x
            </p>
          </div>
          <span className="shrink-0 text-sm font-extrabold tabular-nums text-foreground">{brl(l.total)}</span>
        </li>
      ))}
    </ul>
  );
}

/** Valores, com o total no fim. */
export function SummaryTotals({
  rows,
  total,
  note,
  footer,
}: {
  rows: SummaryRowData[];
  total: number;
  /** Linha pequena embaixo do total (ex.: parcelas). */
  note?: string;
  footer?: ReactNode;
}) {
  return (
    <div className="space-y-2.5 border-t border-border pt-3.5 text-sm">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center justify-between gap-3">
          <span className="text-muted-foreground">{r.label}</span>
          <span className={`text-right font-bold tabular-nums ${r.muted ? "text-emerald-600" : "text-foreground"}`}>
            {r.value}
          </span>
        </div>
      ))}
      <div className="flex items-center justify-between gap-3 border-t border-border pt-3.5">
        <span className="text-[15px] font-extrabold text-foreground">Total</span>
        <span className="text-right">
          <span className="block text-[21px] font-extrabold leading-tight tracking-tight tabular-nums text-foreground">
            {brl(total)}
          </span>
          {note && <span className="block text-[12px] font-semibold text-muted-foreground">{note}</span>}
        </span>
      </div>
      {footer}
    </div>
  );
}

function SummaryBody({ children }: { children: ReactNode }) {
  return <div className="mt-3 border-t border-border">{children}</div>;
}

/** Computador: sempre aberto, ao lado. */
export function SummaryPanel({
  itemCount,
  className = "",
  children,
}: {
  itemCount: number;
  className?: string;
  children: ReactNode;
}) {
  return (
    <aside className={`card-float p-[18px] sm:p-[22px] ${className}`}>
      <h2 className="text-[17px] font-extrabold text-foreground">Seu pedido</h2>
      {itemCount > 0 && <p className="mt-0.5 text-[13px] text-muted-foreground">{countText(itemCount)}</p>}
      <SummaryBody>{children}</SummaryBody>
    </aside>
  );
}

/** Celular: encolhido com o total; tocar mostra produtos e valores. */
export function SummaryCollapsed({
  itemCount,
  total,
  className = "",
  children,
}: {
  itemCount: number;
  total: number;
  className?: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <section aria-label="Seu pedido" className={`card-float px-[18px] py-3.5 lg:hidden ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={id}
        className="flex min-h-11 w-full items-center justify-between gap-3 text-left"
      >
        <span className="min-w-0">
          <span className="block text-[17px] font-extrabold leading-snug text-foreground">Seu pedido</span>
          {itemCount > 0 && <span className="block text-[13px] text-muted-foreground">{countText(itemCount)}</span>}
        </span>
        <span className="flex shrink-0 items-center gap-3">
          {!open && (
            <span className="text-[19px] font-extrabold tracking-tight tabular-nums text-foreground">{brl(total)}</span>
          )}
          <span className="grid h-9 w-9 place-items-center rounded-full bg-primary-soft text-primary">
            <ChevronDown className={`h-[18px] w-[18px] transition-transform ${open ? "rotate-180" : ""}`} />
          </span>
        </span>
      </button>
      <div id={id} hidden={!open}>
        <SummaryBody>{children}</SummaryBody>
      </div>
    </section>
  );
}
