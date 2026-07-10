import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect, type ReactNode } from "react";
import {
  AlarmClock, BarChart3, FolderTree, LogOut, Package,
  ShoppingCart, Users, ArrowUpRight, Circle,
} from "lucide-react";

import { PinGate } from "@/components/admin/PinGate";
import { DashboardTab } from "@/components/admin/DashboardTab";
import { ClientsTab } from "@/components/admin/ClientsTab";
import { ProductsTab } from "@/components/admin/ProductsTab";
import { CategoriesTab } from "@/components/admin/CategoriesTab";
import { OrdersTab } from "@/components/admin/OrdersTab";
import { FollowUpsTab } from "@/components/admin/FollowUpsTab";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton,
  SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar,
} from "@/components/ui/sidebar";
import { useHydrated } from "@/hooks/useLocalState";
import { seedIfEmpty, storage } from "@/services/storage";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Painel administrativo — Auravit" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

type Tab = "dashboard" | "clients" | "products" | "categories" | "orders" | "followups";

const NAV: {
  group: string;
  items: { id: Tab; label: string; icon: any }[];
}[] = [
  {
    group: "Visão geral",
    items: [{ id: "dashboard", label: "Dashboard", icon: BarChart3 }],
  },
  {
    group: "Catálogo",
    items: [
      { id: "products", label: "Produtos", icon: Package },
      { id: "categories", label: "Categorias", icon: FolderTree },
    ],
  },
  {
    group: "Vendas",
    items: [
      { id: "orders", label: "Pedidos", icon: ShoppingCart },
      { id: "clients", label: "Clientes", icon: Users },
      { id: "followups", label: "Follow-ups", icon: AlarmClock },
    ],
  },
];

const TAB_META: Record<Tab, { title: string; subtitle: string; eyebrow: string }> = {
  dashboard: { eyebrow: "Visão geral", title: "Dashboard", subtitle: "Métricas consolidadas de vendas, catálogo e retenção." },
  products:  { eyebrow: "Catálogo",    title: "Produtos", subtitle: "Cadastro, estoque, custo e margens por item." },
  categories:{ eyebrow: "Catálogo",    title: "Categorias", subtitle: "Organização e agrupamento do catálogo." },
  clients:   { eyebrow: "Vendas",      title: "Clientes", subtitle: "Base ativa, contato e histórico de pedidos." },
  orders:    { eyebrow: "Vendas",      title: "Pedidos", subtitle: "Fluxo comercial e status por operação." },
  followups: { eyebrow: "Vendas",      title: "Follow-ups", subtitle: "Retornos clínicos e reengajamento agendado." },
};

function AdminPage() {
  const hydrated = useHydrated();
  const [unlocked, setUnlocked] = useState(false);
  const [tab, setTab] = useState<Tab>("dashboard");

  useEffect(() => {
    seedIfEmpty();
  }, []);

  if (!hydrated) return null;
  if (!unlocked) return <PinGate onUnlock={() => setUnlocked(true)} />;

  const meta = TAB_META[tab];
  const count = useTabCount(tab);

  return (
    <SidebarProvider>
      <div className="admin-bg flex min-h-screen w-full">
        <AdminSidebar tab={tab} setTab={setTab} onLogout={() => setUnlocked(false)} />

        <div className="flex min-h-screen flex-1 flex-col">
          {/* Top bar */}
          <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border/60 bg-white/85 px-4 backdrop-blur-md sm:px-8">
            <SidebarTrigger className="text-muted-foreground hover:text-foreground" />
            <div className="h-5 w-px bg-border/70" />

            <nav aria-label="breadcrumb" className="flex items-center gap-2 text-[11px] font-medium">
              <span className="tracking-[0.14em] uppercase text-muted-foreground">Auravit</span>
              <span className="text-muted-foreground/50">/</span>
              <span className="tracking-[0.14em] uppercase text-muted-foreground">Admin</span>
              <span className="text-muted-foreground/50">/</span>
              <span className="tracking-[0.14em] uppercase text-foreground">{meta.title}</span>
            </nav>

            <div className="ml-auto flex items-center gap-2">
              <div className="hidden items-center gap-2 rounded-md border border-border/60 bg-white px-2.5 py-1 text-[11px] font-medium sm:flex">
                <Circle className="h-1.5 w-1.5 fill-leaf text-leaf" />
                <span className="text-foreground">Operando</span>
              </div>
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-md border border-border/60 bg-white px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition hover:border-primary/30 hover:text-foreground"
              >
                Ver loja
                <ArrowUpRight className="h-3 w-3" />
              </Link>
            </div>
          </header>

          {/* Page hero */}
          <div className="border-b border-border/60 bg-white/60 px-4 py-7 sm:px-8 sm:py-9">
            <div className="mx-auto max-w-7xl">
              <div className="eyebrow">{meta.eyebrow}</div>
              <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
                <div className="min-w-0">
                  <h1 className="font-display text-[28px] leading-[1.1] tracking-tight text-foreground sm:text-[34px]">
                    {meta.title}
                    {count != null && (
                      <span className="num ml-3 align-middle text-base font-medium text-muted-foreground">
                        {count.toLocaleString("pt-BR")}
                      </span>
                    )}
                  </h1>
                  <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-muted-foreground">
                    {meta.subtitle}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Content */}
          <main className="flex-1 px-4 py-8 sm:px-8 sm:py-10">
            <div className="mx-auto max-w-7xl animate-fade-in">
              {tab === "dashboard" && <DashboardTab />}
              {tab === "products" && <ProductsTab />}
              {tab === "categories" && <CategoriesTab />}
              {tab === "clients" && <ClientsTab />}
              {tab === "orders" && <OrdersTab />}
              {tab === "followups" && <FollowUpsTab />}
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}

function useTabCount(tab: Tab): number | null {
  const [n, setN] = useState<number | null>(null);
  useEffect(() => {
    const compute = () => {
      switch (tab) {
        case "products":   return storage.getProducts().length;
        case "categories": return new Set(storage.getProducts().map(p => p.category)).size + storage.getCategories().length;
        case "clients":    return storage.getClients().length;
        case "orders":     return storage.getOrders().length;
        default: return null;
      }
    };
    setN(compute());
    const onStorage = () => setN(compute());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [tab]);
  return n;
}

function AdminSidebar({
  tab, setTab, onLogout,
}: {
  tab: Tab;
  setTab: (t: Tab) => void;
  onLogout: () => void;
}) {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";

  return (
    <Sidebar
      collapsible="icon"
      className="border-r-0 [&>[data-sidebar=sidebar]]:!bg-[hsl(222_38%_9%)] [&>[data-sidebar=sidebar]]:!text-slate-200"
    >
      <SidebarHeader className="border-b border-white/[0.06] px-4 py-5">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md gradient-brand shadow-elegant">
            <span className="font-display text-[13px] font-bold text-primary-foreground">A</span>
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="font-display text-[13px] font-semibold tracking-tight text-white">Auravit</div>
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                Admin console
              </div>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2 py-4">
        {NAV.map((g) => (
          <SidebarGroup key={g.group} className="mb-2">
            {!collapsed && (
              <SidebarGroupLabel className="px-2 pb-1.5 text-[9.5px] font-semibold uppercase tracking-[0.2em] text-slate-500">
                {g.group}
              </SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu>
                {g.items.map((item) => {
                  const active = tab === item.id;
                  const Icon = item.icon;
                  return (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={item.label}
                        onClick={() => setTab(item.id)}
                        className={`relative h-9 rounded-md px-2.5 text-[13px] font-medium transition ${
                          active
                            ? "!bg-white/[0.08] !text-white data-[active=true]:!bg-white/[0.08] data-[active=true]:!text-white"
                            : "!text-slate-400 hover:!bg-white/[0.04] hover:!text-white"
                        }`}
                      >
                        {active && (
                          <span className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-r-full bg-primary" />
                        )}
                        <Icon className="h-4 w-4" />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-white/[0.06] p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Sair"
              onClick={onLogout}
              className="h-9 rounded-md px-2.5 text-[13px] font-medium !text-slate-400 hover:!bg-white/[0.04] hover:!text-white"
            >
              <LogOut className="h-4 w-4" />
              <span>Sair</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
type _R = ReactNode;
