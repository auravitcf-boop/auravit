import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";
import {
  AlarmClock, Activity, BarChart3, FolderTree, LogOut, Package,
  ShoppingCart, Users, ArrowUpRight, Circle, Wallet, Scale,
} from "lucide-react";
import { toast } from "sonner";

const DashboardTab  = lazy(() => import("@/components/admin/DashboardTab").then(m => ({ default: m.DashboardTab })));
const ClientsTab    = lazy(() => import("@/components/admin/ClientsTab").then(m => ({ default: m.ClientsTab })));
const ProductsTab   = lazy(() => import("@/components/admin/ProductsTab").then(m => ({ default: m.ProductsTab })));
const CategoriesTab = lazy(() => import("@/components/admin/CategoriesTab").then(m => ({ default: m.CategoriesTab })));
const OrdersTab     = lazy(() => import("@/components/admin/OrdersTab").then(m => ({ default: m.OrdersTab })));
const FollowUpsTab  = lazy(() => import("@/components/admin/FollowUpsTab").then(m => ({ default: m.FollowUpsTab })));
const ExpensesTab   = lazy(() => import("@/components/admin/ExpensesTab").then(m => ({ default: m.ExpensesTab })));
const OperationTab  = lazy(() => import("@/components/admin/OperationTab").then(m => ({ default: m.OperationTab })));
const ComparatorTab = lazy(() => import("@/components/admin/ComparatorTab").then(m => ({ default: m.ComparatorTab })));
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarHeader, SidebarMenu, SidebarMenuButton,
  SidebarMenuItem, SidebarProvider, SidebarTrigger, useSidebar,
} from "@/components/ui/sidebar";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import {
  useProducts, useClients, useOrders, useCategories, useExpenses,
} from "@/hooks/useDb";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Painel administrativo — Auravit" },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [{ rel: "canonical", href: "https://sunny-loops-hub.lovable.app/admin" }],
  }),
  component: AdminPage,
});

type Tab = "dashboard" | "operation" | "clients" | "products" | "categories" | "orders" | "followups" | "expenses" | "comparator";

const NAV: { group: string; items: { id: Tab; label: string; icon: any }[] }[] = [
  { group: "Visão geral", items: [
    { id: "dashboard", label: "Dashboard", icon: BarChart3 },
    { id: "operation", label: "Operação do Dia", icon: Activity },
  ]},
  { group: "Catálogo", items: [
    { id: "products", label: "Produtos", icon: Package },
    { id: "categories", label: "Categorias", icon: FolderTree },
  ]},
  { group: "Vendas", items: [
    { id: "orders", label: "Pedidos", icon: ShoppingCart },
    { id: "clients", label: "Clientes", icon: Users },
    { id: "followups", label: "Follow-ups", icon: AlarmClock },
  ]},
  { group: "Financeiro", items: [
    { id: "expenses", label: "Despesas", icon: Wallet },
  ]},
  { group: "Ferramentas", items: [
    { id: "comparator", label: "Comparador", icon: Scale },
  ]},
];

const TAB_META: Record<Tab, { title: string; subtitle: string; eyebrow: string }> = {
  dashboard: { eyebrow: "Visão geral", title: "Dashboard", subtitle: "Métricas consolidadas de vendas, catálogo e retenção." },
  operation: { eyebrow: "Visão geral", title: "Operação do Dia", subtitle: "Painel em tempo real dos pedidos, entregadores e pagamentos do dia." },
  products:  { eyebrow: "Catálogo",    title: "Produtos", subtitle: "Cadastro, estoque, custo e margens por item." },
  categories:{ eyebrow: "Catálogo",    title: "Categorias", subtitle: "Organização e agrupamento do catálogo." },
  clients:   { eyebrow: "Vendas",      title: "Clientes", subtitle: "Base ativa, contato e histórico de pedidos." },
  orders:    { eyebrow: "Vendas",      title: "Pedidos", subtitle: "Criação, descontos e status por operação." },
  followups: { eyebrow: "Vendas",      title: "Follow-ups", subtitle: "Retornos clínicos e reengajamento agendado." },
  expenses:  { eyebrow: "Financeiro",  title: "Despesas", subtitle: "Compras, fornecedores e formas de pagamento." },
  comparator:{ eyebrow: "Ferramentas", title: "Comparador de custos", subtitle: "Compare preços entre cidades, lojas e freteiros — encontre a melhor combinação." },
};

function AdminPage() {
  const navigate = useNavigate();
  const { session, isAdmin, loading, user } = useAuth();
  const [tab, setTab] = useState<Tab>(() => {
    if (typeof window === "undefined") return "dashboard";
    const saved = window.localStorage.getItem("admin.tab") as Tab | null;
    return saved && saved in TAB_META ? saved : "dashboard";
  });
  useEffect(() => {
    if (typeof window !== "undefined") window.localStorage.setItem("admin.tab", tab);
  }, [tab]);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [session, loading, navigate]);

  if (loading) return <div className="grid min-h-screen place-items-center text-sm text-muted-foreground">Carregando…</div>;
  if (!session) return null;

  if (!isAdmin) {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <div className="glass max-w-md rounded-3xl p-10 text-center">
          <h1 className="font-display text-2xl">Acesso restrito</h1>
          <p className="mt-2 text-sm text-muted-foreground">Sua conta ({user?.email}) ainda não tem permissão de admin. Peça a um admin existente para promover.</p>
          <button
            onClick={async () => { await supabase.auth.signOut(); navigate({ to: "/auth" }); }}
            className="mt-6 rounded-full bg-primary px-5 py-2 text-sm font-medium text-primary-foreground"
          >Sair</button>
        </div>
      </div>
    );
  }

  const meta = TAB_META[tab];
  const logout = async () => {
    await supabase.auth.signOut();
    toast.success("Sessão encerrada");
    navigate({ to: "/auth" });
  };

  return (
    <SidebarProvider>
      <div className="admin-shell flex min-h-screen w-full bg-secondary/20">
        <AdminSidebar tab={tab} setTab={setTab} onLogout={logout} email={user?.email ?? ""} />

        <div className="flex min-h-screen flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center gap-3 px-4 sm:px-8">
            <div className="flex h-11 w-full items-center gap-3 rounded-2xl border border-border/60 bg-white/80 px-3 shadow-sm backdrop-blur sm:px-4">
              <SidebarTrigger className="text-muted-foreground hover:text-foreground" />
              <div className="h-5 w-px bg-border/60" />
              <nav aria-label="breadcrumb" className="flex items-center gap-2 text-[11px] font-medium">
                <span className="tracking-[0.14em] uppercase text-muted-foreground">Auravit</span>
                <span className="text-muted-foreground/50">/</span>
                <span className="tracking-[0.14em] uppercase text-muted-foreground">Admin</span>
                <span className="text-muted-foreground/50">/</span>
                <span className="tracking-[0.14em] uppercase text-foreground">{meta.title}</span>
              </nav>
              <div className="ml-auto flex items-center gap-2">
                <div className="hidden items-center gap-2 rounded-full border border-brand/25 bg-brand-soft px-2.5 py-1 text-[11px] font-medium text-brand sm:flex">
                  <Circle className="h-1.5 w-1.5 fill-brand text-brand" />
                  <span>Operando</span>
                </div>
                <Link to="/" className="inline-flex items-center gap-1.5 rounded-full border border-border/60 bg-white/70 px-3 py-1 text-[11px] font-medium text-muted-foreground transition hover:border-brand/40 hover:text-foreground">
                  Ver loja <ArrowUpRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          </header>

          <div className="px-4 pt-4 sm:px-8">
            <div className="mx-auto max-w-7xl">
              <div className="relative overflow-hidden rounded-3xl gradient-brand px-6 py-7 text-white shadow-elegant sm:px-9 sm:py-9">
                <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
                <div className="pointer-events-none absolute -bottom-20 -left-12 h-56 w-56 rounded-full bg-white/5 blur-3xl" />
                <div className="relative">
                  <div className="text-[10.5px] font-semibold uppercase tracking-[0.22em] text-white/70">{meta.eyebrow}</div>
                  <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
                    <div className="min-w-0">
                      <h1 className="font-display text-[28px] leading-[1.1] tracking-tight text-white sm:text-[34px]">
                        {meta.title}<TabCount tab={tab} />
                      </h1>
                      <p className="mt-2 max-w-2xl text-[13.5px] leading-relaxed text-white/80">{meta.subtitle}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>


          <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
            <div className="mx-auto max-w-7xl animate-fade-in">
              <Suspense fallback={<div className="grid min-h-[40vh] place-items-center text-sm text-muted-foreground">Carregando…</div>}>
                {tab === "dashboard" && <DashboardTab />}
                {tab === "operation" && <OperationTab />}
                {tab === "products" && <ProductsTab />}
                {tab === "categories" && <CategoriesTab />}
                {tab === "clients" && <ClientsTab />}
                {tab === "orders" && <OrdersTab />}
                {tab === "followups" && <FollowUpsTab />}
                {tab === "expenses" && <ExpensesTab />}
                {tab === "comparator" && <ComparatorTab />}
              </Suspense>
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}


function TabCount({ tab }: { tab: Tab }) {
  const { data: products = [] } = useProducts();
  const { data: clients = [] } = useClients();
  const { data: orders = [] } = useOrders();
  const { data: cats = [] } = useCategories();
  const { data: expenses = [] } = useExpenses();
  const map: Record<Tab, number | null> = {
    dashboard: null, operation: null, followups: null, comparator: null,
    products: products.length, clients: clients.length,
    orders: orders.length,
    categories: cats.length + Array.from(new Set(products.map((p) => p.category))).length,
    expenses: expenses.length,
  };
  const n = map[tab];
  if (n == null) return null;
  return <span className="num ml-3 align-middle text-base font-medium text-muted-foreground">{n.toLocaleString("pt-BR")}</span>;
}

function AdminSidebar({
  tab, setTab, onLogout, email,
}: { tab: Tab; setTab: (t: Tab) => void; onLogout: () => void; email: string }) {
  const { state } = useSidebar();
  const collapsed = state === "collapsed";

  return (
    <Sidebar
      collapsible="icon"
      className="border-r-0 [&>[data-sidebar=sidebar]]:!bg-transparent [&_[data-sidebar=sidebar]]:admin-sidebar-inner"
    >
      <SidebarHeader className="border-b border-white/40 px-4 py-5">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl gradient-brand shadow-elegant">
            <span className="font-display text-[13px] font-bold text-primary-foreground">A</span>
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="font-display text-[13px] font-semibold tracking-tight text-foreground">Auravit</div>
              <div className="text-[9.5px] font-semibold uppercase tracking-[0.2em] text-muted-foreground">Admin console</div>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2 py-4">
        {NAV.map((g) => (
          <SidebarGroup key={g.group} className="mb-2">
            {!collapsed && (
              <SidebarGroupLabel className="px-2 pb-1.5 text-[9.5px] font-semibold uppercase tracking-[0.2em] text-muted-foreground/80">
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
                        className={`relative h-9 rounded-xl px-2.5 text-[13px] font-medium transition ${
                          active
                            ? "!bg-white/80 !text-foreground shadow-[0_1px_0_0_rgba(255,255,255,0.9)_inset,0_8px_20px_-12px_color-mix(in_oklab,var(--brand)_30%,transparent)] data-[active=true]:!bg-white/80 data-[active=true]:!text-foreground"
                            : "!text-muted-foreground hover:!bg-white/50 hover:!text-foreground"
                        }`}
                      >
                        {active && <span className="absolute left-0 top-1/2 h-4 w-[2px] -translate-y-1/2 rounded-r-full bg-primary" />}
                        <Icon className="h-4 w-4" /><span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t border-white/40 p-2">
        {!collapsed && email && (
          <div className="mb-2 truncate px-2.5 text-[10.5px] text-muted-foreground">{email}</div>
        )}
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Sair"
              onClick={onLogout}
              className="h-9 rounded-xl px-2.5 text-[13px] font-medium !text-muted-foreground hover:!bg-white/50 hover:!text-foreground"
            >
              <LogOut className="h-4 w-4" /><span>Sair</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </Sidebar>
  );
}


