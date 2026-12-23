import type { DeliveryFilter } from "@/utils/delivery-kind";
import { Check, LayoutList, CheckCircle2, Truck, Bike, Clock, Inbox, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { type Order, type OrderStatus, orderStatusLabel } from "@/types";

export const STATUSES: OrderStatus[] = [
  "pending",
  "waiting_client",
  "confirmed",
  "delivering",
  "delivered",
  "dispatched",
  "cancelled",
];

/** Filtros da lista: grupos na ordem do caminho do pedido; os que têm mais de um status ganham subfiltros. */
export type StatusGroupKey = "all" | "open" | "sent" | "delivered";

/** Subfiltro: um status ou, em Entregue, o tipo de entrega do pedido. */
export type SubKey = OrderStatus | "via_motoboy" | "via_transportadora";

export const STATUS_GROUPS: {
  key: Exclude<StatusGroupKey, "all">;
  label: string;
  icon: typeof Clock;
  items: OrderStatus[];
  subs?: SubKey[];
}[] = [
  { key: "open", label: "Em aberto", icon: Inbox, items: ["waiting_client", "confirmed"] },
  { key: "sent", label: "Enviado", icon: Send, items: ["delivering", "dispatched"] },
  {
    key: "delivered",
    label: "Entregue",
    icon: CheckCircle2,
    items: ["delivered"],
    subs: ["via_motoboy", "via_transportadora"],
  },
];

export const SUB_TAB: Record<string, { label: string; icon: typeof Clock }> = {
  waiting_client: { label: orderStatusLabel("waiting_client"), icon: Clock },
  confirmed: { label: orderStatusLabel("confirmed"), icon: Check },
  delivering: { label: orderStatusLabel("delivering"), icon: Bike },
  dispatched: { label: orderStatusLabel("dispatched"), icon: Truck },
  via_motoboy: { label: "Motoboy", icon: Bike },
  via_transportadora: { label: "Transportadora", icon: Truck },
};

/** Pedidos antigos com status "pendente" aparecem junto com Aguardando (o status salvo não muda). */
export const matchesStatus = (status: string, s: OrderStatus) =>
  s === "waiting_client" ? status === "waiting_client" || status === "pending" : status === s;

/** Entregues por motoboy ou transportadora: vem do tipo de entrega salvo no pedido. */
export const matchesSub = (o: Order, s: SubKey) =>
  s === "via_motoboy"
    ? o.status === "delivered" && o.deliveryType === "motoboy"
    : s === "via_transportadora"
      ? o.status === "delivered" && o.deliveryType === "standard"
      : matchesStatus(o.status, s);

export type FilterProps = {
  group: StatusGroupKey;
  sub: SubKey | null;
  count: (items: SubKey[] | null) => number;
  onChange: (group: StatusGroupKey, sub: SubKey | null) => void;
};

export function CountBadge({ n, on }: { n: number; on?: boolean }) {
  return (
    <span
      className={cn(
        "num rounded-full px-1.5 text-[10px] font-bold",
        on ? "bg-primary-foreground/20" : "bg-background/60",
      )}
    >
      {n}
    </span>
  );
}

/** Grupos, na barra ao lado da busca. */
export function StatusFilterMain({
  group,
  count,
  onChange,
  delivery,
  onDelivery,
  deliveryCount,
}: FilterProps & {
  delivery: DeliveryFilter;
  onDelivery: (v: DeliveryFilter) => void;
  deliveryCount: (f: DeliveryFilter) => number;
}) {
  const tabs = [
    { key: "all" as const, label: "Todos", icon: LayoutList, items: null },
    ...STATUS_GROUPS,
  ];
  return (
    <div className="min-w-0 flex-1">
      <div className="-my-1 flex gap-2 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {tabs.map((g) => {
          const on = group === g.key;
          return (
            <button
              key={g.key}
              type="button"
              onClick={() => onChange(g.key, null)}
              className={cn(
                "tap inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-bold transition",
                on
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              {g.label} <span className="num text-[11px] opacity-70">{count(g.items)}</span>
            </button>
          );
        })}
        <span className="mx-1 w-px shrink-0 self-stretch bg-border" aria-hidden />
        {(
          [
            ["motoboy", "Motoboy", Bike],
            ["standard", "Transportadora", Truck],
          ] as const
        ).map(([k, label, Icon]) => {
          const on = delivery === k;
          return (
            <button
              key={k}
              type="button"
              title={label}
              aria-label={label}
              aria-pressed={on}
              onClick={() => onDelivery(k)}
              className={cn(
                "tap inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-bold transition",
                on
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5" />{" "}
              <span className="num text-[11px] opacity-70">{deliveryCount(k)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Subfiltros do grupo escolhido, abaixo da barra. */
export function StatusFilterSub({ group, sub, count, onChange }: FilterProps) {
  const g = STATUS_GROUPS.find((x) => x.key === group);
  const subs: SubKey[] = g?.subs ?? g?.items ?? [];
  if (!g || subs.length < 2) return null;
  const pill = (on: boolean) =>
    cn(
      "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-bold transition",
      on ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
    );
  return (
    <div className="-mt-1 flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <button type="button" onClick={() => onChange(g.key, null)} className={pill(sub === null)}>
        Todos de {g.label.toLowerCase()} <CountBadge n={count(g.items)} />
      </button>
      {subs.map((s) => {
        const Icon = SUB_TAB[s].icon;
        return (
          <button
            key={s}
            type="button"
            onClick={() => onChange(g.key, s)}
            className={pill(sub === s)}
          >
            <Icon className="h-3.5 w-3.5" /> {SUB_TAB[s].label} <CountBadge n={count([s])} />
          </button>
        );
      })}
    </div>
  );
}

export const DELIVERY_KEY = "auravit:orders-delivery-filter";
