import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  AlarmClock, BarChart3, ChevronRight, FolderTree, LogOut, Package,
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
import { seedIfEmpty } from "@/services/storage";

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

const TAB_META: Record<Tab, { title: string; subtitle: string }> = {
  dashboard: { title: "Dashboard", subtitle: "Visão consolidada do negócio" },
  products: { title: "Produtos", subtitle: "Catálogo, estoque e margens" },
  categories: { title: "Categorias", subtitle: "Organização do catálogo" },
  clients: { title: "Clientes", subtitle: "Base ativa e histórico" },
  orders: { title: "Pedidos", subtitle: "Vendas em andamento" },
  followups: { title: "Follow-ups", subtitle: "Retornos clínicos agendados" },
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

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-[hsl(220_20%_97%)]">
        <AdminSidebar tab={tab} setTab={setTab} onLogout={() => setUnlocked(false)} />

        <div className="flex min-h-screen flex-1 flex-col">
          {/* Top bar */}
          <header className="sticky top-0 z-20 flex h-16 items-center gap-4 border-b border-border/60 bg-background/95 px-5 backdrop-blur sm:px-8">
            <SidebarTrigger className="text-muted-foreground hover:text-foreground" />

            <nav className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <span className="uppercase tracking-[0.16em]">Auravit</span>
              <ChevronRight className="h-3 w-3 opacity-50" />
              <span className="uppercase tracking-[0.16em] text-foreground">Admin</span>
              <ChevronRight className="h-3 w-3 opacity-50" />
              <span className="uppercase tracking-[0.16em] text-primary">{meta.title}</span>
            </nav>

            <div className="ml-auto flex items-center gap-2">
              <Link
                to="/"
                className="inline-flex items-center gap-1.5 rounded-lg border border-border/60 bg-white px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-primary/30 hover:text-foreground"
              >
                Ver loja
                <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
              <div className="hidden items-center gap-2 rounded-lg border border-border/60 bg-white px-3 py-1.5 text-xs sm:flex">
                <Circle className="h-2 w-2 fill-leaf text-leaf" />
                <span className="font-medium text-foreground">Operando</span>
              </div>
            </div>
          </header>

          {/* Page title */}
          <div className="border-b border-border/60 bg-background px-5 py-6 sm:px-8 sm:py-8">
            <h1 className="font-display text-3xl leading-tight tracking-tight text-foreground sm:text-[2rem]">
              {meta.title}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">{meta.subtitle}</p>
          </div>

          {/* Content */}
          <main className="flex-1 px-5 py-8 sm:px-8">
            <div className="mx-auto max-w-6xl animate-fade-in">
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
      className="border-r-0 [&>[data-sidebar=sidebar]]:!bg-[hsl(220_35%_10%)] [&>[data-sidebar=sidebar]]:!text-slate-200"
    >
      <SidebarHeader className="border-b border-white/5 px-4 py-5">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-lg gradient-brand shadow-elegant">
            <span className="font-display text-sm font-bold text-primary-foreground">A</span>
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="font-display text-sm font-semibold text-white">Auravit</div>
              <div className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-400">
                Admin console
              </div>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2 py-4">
        {NAV.map((g) => (
          <SidebarGroup key={g.group} className="mb-1">
            {!collapsed && (
              <SidebarGroupLabel className="px-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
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
                        className={`relative h-9 rounded-lg px-2.5 text-sm transition ${
                          active
                            ? "!bg-white/10 !text-white font-medium data-[active=true]:!bg-white/10 data-[active=true]:!text-white"
                            : "!text-slate-300 hover:!bg-white/5 hover:!text-white"
                        }`}
                      >
                        {active && (
                          <span className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r-full bg-primary" />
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

      <SidebarFooter className="border-t border-white/5 p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Sair"
              onClick={onLogout}
              className="h-9 rounded-lg px-2.5 !text-slate-400 hover:!bg-white/5 hover:!text-white"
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
