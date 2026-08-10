import { useEffect, useMemo, useState } from "react";
import {
  BarChart3, Activity, Package, FolderTree, ShoppingCart, Users,
  AlarmClock, Wallet, Scale, ArrowUpRight, LogOut, Search, Truck, Settings2,
} from "lucide-react";

import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput,
  CommandItem, CommandList, CommandSeparator, CommandShortcut,
} from "@/components/ui/command";
import { useClients, useOrders, useProducts } from "@/hooks/useDb";
import { brl } from "@/utils/format";

export type AdminTab =
  | "dashboard" | "operation" | "clients" | "products"
  | "categories" | "orders" | "routes" | "followups" | "expenses" | "comparator" | "settings";

const NAV_ITEMS: { id: AdminTab; label: string; icon: any; group: string }[] = [
  { id: "dashboard",  label: "Dashboard",       icon: BarChart3,   group: "Visão geral" },
  { id: "operation",  label: "Operação do Dia", icon: Activity,    group: "Visão geral" },
  { id: "orders",     label: "Pedidos",         icon: ShoppingCart,group: "Vendas" },
  { id: "clients",    label: "Clientes",        icon: Users,       group: "Vendas" },
  { id: "followups",  label: "Follow-ups",      icon: AlarmClock,  group: "Vendas" },
  { id: "products",   label: "Produtos",        icon: Package,     group: "Catálogo" },
  { id: "categories", label: "Categorias",      icon: FolderTree,  group: "Catálogo" },
  { id: "routes",     label: "Rotas de entrega",icon: Truck,       group: "Logística" },
  { id: "expenses",   label: "Despesas",        icon: Wallet,      group: "Financeiro" },
  { id: "comparator", label: "Comparador de custos", icon: Scale,  group: "Financeiro" },
  { id: "settings",   label: "Configurações",   icon: Settings2,   group: "Sistema" },
];

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onNavigate: (tab: AdminTab) => void;
  onLogout: () => void;
  onViewStore: () => void;
};

export function AdminCommandPalette({ open, onOpenChange, onNavigate, onLogout, onViewStore }: Props) {
  const { data: products = [] } = useProducts();
  const { data: orders = [] } = useOrders();
  const { data: clients = [] } = useClients();

  const productHits = useMemo(() => products.slice(0, 6), [products]);
  const orderHits   = useMemo(() => [...orders].slice(0, 6), [orders]);
  const clientHits  = useMemo(() => clients.slice(0, 6), [clients]);

  const go = (tab: AdminTab) => { onOpenChange(false); onNavigate(tab); };

  // Group nav items
  const groupedNav = useMemo(() => {
    const map: Record<string, typeof NAV_ITEMS> = {};
    NAV_ITEMS.forEach((n) => { (map[n.group] ??= []).push(n); });
    return Object.entries(map);
  }, []);

  return (
    <CommandDialog open={open} onOpenChange={onOpenChange}>
      <CommandInput placeholder="Buscar módulo, pedido, produto ou cliente…" />
      <CommandList className="max-h-[420px]">
        <CommandEmpty>Nada encontrado.</CommandEmpty>

        {groupedNav.map(([group, items]) => (
          <CommandGroup key={group} heading={group}>
            {items.map((it) => (
              <CommandItem key={it.id} value={`${group} ${it.label}`} onSelect={() => go(it.id)}>
                <it.icon className="mr-2 h-4 w-4" />
                {it.label}
              </CommandItem>
            ))}
          </CommandGroup>
        ))}

        {productHits.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Produtos">
              {productHits.map((p) => (
                <CommandItem key={p.id} value={`produto ${p.name} ${p.brand ?? ""}`} onSelect={() => go("products")}>
                  <Package className="mr-2 h-4 w-4" />
                  <span className="truncate">{p.name}</span>
                  <CommandShortcut>{brl(p.price)}</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {orderHits.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Pedidos">
              {orderHits.map((o) => (
                <CommandItem key={o.id} value={`pedido ${o.id} ${o.clientName ?? ""}`} onSelect={() => go("orders")}>
                  <ShoppingCart className="mr-2 h-4 w-4" />
                  <span className="truncate">#{String(o.id).slice(0, 8)} · {o.clientName ?? "—"}</span>
                  <CommandShortcut>{brl(o.total ?? 0)}</CommandShortcut>
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {clientHits.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading="Clientes">
              {clientHits.map((c) => (
                <CommandItem key={c.id} value={`cliente ${c.name} ${c.whatsapp ?? ""}`} onSelect={() => go("clients")}>
                  <Users className="mr-2 h-4 w-4" />
                  <span className="truncate">{c.name}</span>
                  {c.whatsapp && <CommandShortcut>{c.whatsapp}</CommandShortcut>}
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        <CommandSeparator />
        <CommandGroup heading="Ações">
          <CommandItem value="ver loja abrir site" onSelect={() => { onOpenChange(false); onViewStore(); }}>
            <ArrowUpRight className="mr-2 h-4 w-4" /> Ver loja
          </CommandItem>
          <CommandItem value="sair logout encerrar sessão" onSelect={() => { onOpenChange(false); onLogout(); }}>
            <LogOut className="mr-2 h-4 w-4" /> Sair
          </CommandItem>
        </CommandGroup>
      </CommandList>
    </CommandDialog>
  );
}

/** Hook: toggles palette with ⌘K / Ctrl+K and "/" */
export function useCommandPaletteHotkey() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
      if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      } else if (e.key === "/" && !typing) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return [open, setOpen] as const;
}

/** Small pill to hint the shortcut in headers */
export function CommandKHint({ onClick }: { onClick: () => void }) {
  const [mac, setMac] = useState(false);
  useEffect(() => {
    if (typeof navigator !== "undefined") setMac(/Mac|iPhone|iPad/i.test(navigator.platform));
  }, []);
  return (
    <button
      onClick={onClick}
      className="hidden items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-white/60 transition hover:border-white/25 hover:bg-white/10 hover:text-white sm:inline-flex"
      title="Abrir paleta de comandos"
    >
      <Search className="h-3 w-3" />
      Buscar
      <kbd className="ml-1 rounded border border-white/15 bg-white/5 px-1.5 py-[1px] text-[10px] font-semibold text-white/70">
        {mac ? "⌘" : "Ctrl"} K
      </kbd>
    </button>
  );
}
