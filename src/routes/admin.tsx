import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  AlarmClock, BarChart3, FolderTree, LogOut, Package,
  ShoppingCart, Users, ArrowLeft,
} from "lucide-react";

import { Logo } from "@/components/brand/Logo";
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
  dashboard: { title: "Dashboard", subtitle: "Resumo de vendas, estoque e clientes." },
  products: { title: "Produtos", subtitle: "Cadastre e organize seu catálogo." },
  categories: { title: "Categorias", subtitle: "Estruture os grupos do catálogo." },
  clients: { title: "Clientes", subtitle: "Base completa com histórico de compras." },
  orders: { title: "Pedidos", subtitle: "Acompanhe cada venda em andamento." },
  followups: { title: "Follow-ups", subtitle: "Retornos clínicos programados." },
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
      <div className="flex min-h-screen w-full">
        <AdminSidebar tab={tab} setTab={setTab} onLogout={() => setUnlocked(false)} />

        <div className="flex min-h-screen flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-border/60 bg-background/80 px-4 backdrop-blur sm:px-6">
            <SidebarTrigger className="text-muted-foreground hover:text-foreground" />
            <div className="mx-1 h-5 w-px bg-border" />
            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-lg leading-tight">{meta.title}</h1>
              <p className="hidden truncate text-xs text-muted-foreground sm:block">
                {meta.subtitle}
              </p>
            </div>
          </header>

          <main className="flex-1 px-4 py-8 sm:px-8">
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
    <Sidebar collapsible="icon" className="border-r border-border/60">
      <SidebarHeader className="border-b border-border/60 p-3">
        <div className="flex items-center gap-2">
          <Link
            to="/"
            aria-label="Voltar para o site"
            className="grid h-8 w-8 place-items-center rounded-lg text-muted-foreground transition hover:bg-secondary hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <Logo size={26} />
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-1 py-2">
        {NAV.map((g) => (
          <SidebarGroup key={g.group}>
            {!collapsed && (
              <SidebarGroupLabel className="px-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground/70">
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
                        className={
                          active
                            ? "bg-primary/10 font-medium text-primary hover:bg-primary/15 hover:text-primary data-[active=true]:bg-primary/10 data-[active=true]:text-primary"
                            : ""
                        }
                      >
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

      <SidebarFooter className="border-t border-border/60 p-2">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Sair"
              onClick={onLogout}
              className="text-muted-foreground hover:text-destructive"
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
