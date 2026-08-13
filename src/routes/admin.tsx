import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect } from "react";
import { z } from "zod";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import {
  AlarmClock, Activity, BarChart3, FolderTree, LogOut, Package,
  ShoppingCart, Users, ArrowUpRight, Wallet, Scale, Route as RouteIcon, Settings2,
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
const RoutesTab     = lazy(() => import("@/components/admin/RoutesTab").then(m => ({ default: m.RoutesTab })));
const ComparatorTab = lazy(() => import("@/components/admin/ComparatorTab").then(m => ({ default: m.ComparatorTab })));
const SettingsTab = lazy(() => import("@/components/admin/SettingsTab").then(m => ({ default: m.SettingsTab })));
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
import {
  AdminCommandPalette, CommandKHint, useCommandPaletteHotkey, type AdminTab,
} from "@/components/admin/AdminCommandPalette";

const TABS = ["dashboard","operation","clients","products","categories","orders","routes","followups","expenses","comparator","settings"] as const;

const adminSearchSchema = z.object({
  tab: fallback(z.string(), "dashboard").default("dashboard"),
});

export const Route = createFileRoute("/admin")({
  validateSearch: zodValidator(adminSearchSchema),
  head: () => ({
    meta: [
      { title: "Painel administrativo — Auravit" },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [{ rel: "canonical", href: "https://sunny-loops-hub.lovable.app/admin" }],
  }),
  component: AdminPage,
});

type Tab = AdminTab;


const NAV: { group: string; items: { id: Tab; label: string; icon: any }[] }[] = [
  { group: "Operacional", items: [
    { id: "dashboard", label: "Dashboard", icon: BarChart3 },
    { id: "operation", label: "Operação do Dia", icon: Activity },
    { id: "orders", label: "Pedidos", icon: ShoppingCart },
  ]},
  { group: "Gestão", items: [
    { id: "clients", label: "Clientes", icon: Users },
    { id: "products", label: "Produtos", icon: Package },
    { id: "categories", label: "Categorias", icon: FolderTree },
  ]},
  { group: "Logística", items: [
    { id: "routes", label: "Rotas de entrega", icon: RouteIcon },
  ]},
  { group: "Financeiro", items: [
    { id: "expenses", label: "Despesas", icon: Wallet },
    { id: "comparator", label: "Comparador", icon: Scale },
  ]},
  { group: "Comercial", items: [
    { id: "followups", label: "Follow-ups", icon: AlarmClock },
  ]},
];

const TAB_META: Record<Tab, { title: string; subtitle: string; eyebrow: string }> = {
  dashboard: { eyebrow: "Visão geral", title: "Dashboard", subtitle: "Resumo do que aconteceu: vendas, lucro e o que precisa da sua atenção hoje." },
  operation: { eyebrow: "Visão geral", title: "Operação do Dia", subtitle: "Acompanhe em tempo real os pedidos, entregadores e pagamentos de hoje." },
  products:  { eyebrow: "Catálogo",    title: "Produtos", subtitle: "Cadastre pelo preço da caixa; a ampola é opcional e você pode ativar se desejar fracionar." },
  categories:{ eyebrow: "Catálogo",    title: "Categorias", subtitle: "Agrupe o catálogo para facilitar a busca na loja e no admin." },
  clients:   { eyebrow: "Vendas",      title: "Clientes", subtitle: "Base de contatos com histórico de pedidos e WhatsApp." },
  orders:    { eyebrow: "Vendas",      title: "Pedidos", subtitle: "Crie, edite e acompanhe o status de cada pedido — com lucro calculado." },
  routes:    { eyebrow: "Logística",   title: "Rotas de entrega", subtitle: "Monte a rota do motoboy e compartilhe o link de acompanhamento." },
  followups: { eyebrow: "Vendas",      title: "Follow-ups", subtitle: "Retornos programados para reengajar clientes no momento certo." },
  expenses:  { eyebrow: "Financeiro",  title: "Despesas", subtitle: "Compras, fornecedores e formas de pagamento do mês." },
  comparator:{ eyebrow: "Financeiro",  title: "Comparador de custos", subtitle: "Compare preços entre cidades, lojas e freteiros para achar a melhor combinação." },
  settings:  { eyebrow: "Sistema",     title: "Configurações", subtitle: "Taxas de parcelamento e áreas de entrega do motoboy." },
};

function AdminPage() {
  const navigate = useNavigate();
  const { session, isAdmin, loading, user } = useAuth();
  const search = Route.useSearch();
  const rawTab = search.tab as string;
  const tab: Tab = (TABS as readonly string[]).includes(rawTab) ? (rawTab as Tab) : "dashboard";
  const setTab = (next: Tab) => {
    navigate({ to: "/admin", search: { tab: next }, replace: false });
  };
  const [paletteOpen, setPaletteOpen] = useCommandPaletteHotkey();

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
  const goStore = () => navigate({ to: "/" });

  return (
    <SidebarProvider>
      <div className="admin-shell flex min-h-screen w-full">
        <AdminSidebar tab={tab} setTab={setTab} onLogout={logout} email={user?.email ?? ""} />

        <div className="flex min-h-screen flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center px-4 sm:px-8">
            <div className="flex h-12 w-full items-center gap-3 rounded-2xl border border-white/10 bg-[#1b1e22]/60 px-4 shadow-[0_8px_32px_rgba(0,0,0,0.3)] backdrop-blur-2xl">
              <SidebarTrigger className="text-white/40 hover:text-white" />
              <div className="hidden h-4 w-px bg-white/5 sm:block" />
              <nav aria-label="breadcrumb" className="hidden items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] sm:flex">
                <button
                  onClick={() => setTab("dashboard")}
                  className="text-white/40 transition hover:text-white"
                >
                  Admin
                </button>
                <span className="text-white/20">/</span>
                <span className="text-white">{meta.title}</span>
              </nav>
              <div className="ml-auto flex items-center gap-2">
                <button
                  onClick={() => setTab("settings")}
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white/60 transition hover:border-white/25 hover:bg-white/10 hover:text-white ${tab === "settings" ? "bg-white/10 text-white ring-1 ring-white/20" : ""}`}
                  title="Configurações do sistema"
                >
                  <Settings2 className="h-4 w-4" />
                </button>
                <Link to="/" className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-white/70 transition hover:border-white/25 hover:bg-white/10 hover:text-white">
                  Loja <ArrowUpRight className="h-3 w-3" />
                </Link>
                <button
                  onClick={logout}
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-red-500/20 bg-red-500/5 text-red-400/70 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-400"
                  title="Sair do sistema"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            </div>
          </header>

          <AdminCommandPalette
            open={paletteOpen}
            onOpenChange={setPaletteOpen}
            onNavigate={setTab}
            onLogout={logout}
            onViewStore={goStore}
          />

          <div className="px-4 pt-3 sm:px-8">
            <div className={`mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-white/[0.07] pb-4 ${tab === 'routes' && new URLSearchParams(window.location.search).get('demo') === 'true' ? 'hidden' : ''}`}>
              <div className="min-w-0">
                <div className="flex items-baseline gap-3">
                  <h1 className="font-display text-[22px] leading-tight tracking-tight text-white sm:text-[26px]">
                    {meta.title}
                  </h1>
                  <TabCount tab={tab} />
                </div>
                <p className="mt-1 max-w-2xl text-[12.5px] leading-relaxed text-white/50">{meta.subtitle}</p>
              </div>
              <div className="flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/5 px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
                </span>
                <span>Sistema operando</span>
              </div>
            </div>
          </div>

          <main className="flex-1 px-4 py-6 sm:px-8 sm:py-8">
            <div className="mx-auto max-w-7xl animate-fade-in p-0 sm:p-2">
              <Suspense fallback={<div className="grid min-h-[40vh] place-items-center text-sm text-muted-foreground">Carregando…</div>}>
                {tab === "dashboard" && <DashboardTab />}
                {tab === "operation" && <OperationTab />}
                {tab === "products" && <ProductsTab />}
                {tab === "categories" && <CategoriesTab />}
                {tab === "clients" && <ClientsTab />}
                {tab === "orders" && <OrdersTab />}
                {tab === "routes" && <RoutesTab />}
                {tab === "followups" && <FollowUpsTab />}
                {tab === "expenses" && <ExpensesTab />}
                {tab === "comparator" && <ComparatorTab />}
                {tab === "settings" && <SettingsTab />}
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
    dashboard: null, operation: null, followups: null, comparator: null, settings: null, routes: null,
    products: products.length, clients: clients.length,
    orders: orders.length,
    categories: cats.length + Array.from(new Set(products.map((p) => p.category))).length,
    expenses: expenses.length,
  };
  const n = map[tab];
  if (n == null) return null;
  return (
    <span className="num rounded-full border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[11px] font-semibold text-white/60">
      {n.toLocaleString("pt-BR")}
    </span>
  );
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
      <SidebarHeader className="border-b border-white/5 px-4 py-5">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/[0.05] shadow-[0_8px_20px_-8px_rgba(0,0,0,0.4)]">
            <span className="font-display text-[13px] font-bold text-white">A</span>
          </div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
            <div className="font-display text-[13px] font-bold tracking-tight text-white">Auravit</div>
              <div className="text-[9px] font-bold uppercase tracking-[0.25em] text-white/30">Admin console</div>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-2 py-4">
        {NAV.map((g) => (
          <SidebarGroup key={g.group} className="mb-2">
            {!collapsed && (
              <SidebarGroupLabel className="px-2 pb-1.5 text-[9px] font-bold uppercase tracking-[0.25em] text-white/20">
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
                        className={`relative h-10 rounded-xl px-3 text-[13px] font-medium transition-all duration-200 ${
                          active
                            ? "!bg-white/[0.05] !text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.05)] ring-1 ring-white/5 data-[active=true]:!bg-white/[0.05] data-[active=true]:!text-white"
                            : "!text-white/40 hover:!bg-white/[0.03] hover:!text-white"
                        }`}
                      >
                        {active && <span className="absolute left-0 top-1/2 h-4 w-[1.5px] -translate-y-1/2 rounded-r-full bg-[#1683f7] shadow-[0_0_8px_rgba(22,131,247,0.4)]" />}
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

      <SidebarFooter className="border-t border-white/10 p-2">
        {!collapsed && email && (
          <div className="mb-2 truncate px-2.5 text-[10px] font-medium tracking-wide text-white/20">{email}</div>
        )}
        <div className="h-px w-full bg-white/10" />

      </SidebarFooter>
    </Sidebar>
  );
}


