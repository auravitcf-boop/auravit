import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect } from "react";
import { z } from "zod";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import {
  AlarmClock, Activity, BarChart3, FolderTree, LogOut, Package,
  ShoppingCart, Users, ArrowUpRight, Wallet, Scale, Route as RouteIcon, Settings2,
  ChevronRight, RefreshCw,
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
import { cn } from "@/lib/utils";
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
  settings:  { eyebrow: "Sistema",     title: "Configurações", subtitle: "Taxas de parcelamento e cálculo de entrega por KM ou região." },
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
        <div className="bg-card border border-border max-w-md rounded-lg p-10 text-center shadow-xl">
          <h1 className="font-display text-2xl">Acesso restrito</h1>
          <p className="mt-2 text-sm text-muted-foreground">Sua conta ({user?.email}) ainda não tem permissão de admin. Peça a um admin existente para promover.</p>
          <button
            onClick={async () => { await supabase.auth.signOut(); navigate({ to: "/auth" }); }}
            className="mt-6 rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 transition-all shadow-lg shadow-primary/10"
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
      <div className="admin-shell flex min-h-screen w-full bg-[#0f1113] font-sans text-[#f5f7f8]">
        <AdminSidebar tab={tab} setTab={setTab} onLogout={logout} email={user?.email ?? ""} />

        <main className="flex min-h-screen flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 items-center border-b border-[#292e33] bg-[#0f1113]/80 px-6 backdrop-blur-md sm:px-8">
            <div className="flex w-full items-center gap-4">
              <SidebarTrigger className="text-[#8d99a6] transition-colors hover:text-[#f5f7f8]" />
              <div className="h-4 w-px bg-[#292e33]" />
              
              <nav aria-label="breadcrumb" className="hidden items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] sm:flex">
                <button
                  onClick={() => setTab("dashboard")}
                  className="text-[#8d99a6] transition hover:text-[#f5f7f8]"
                >
                  Painel Administrativo
                </button>
                <ChevronRight className="h-3 w-3 text-[#8d99a6]/30" />
                <span className="text-[#f5f7f8]">{meta.title}</span>
              </nav>


              <div className="ml-auto flex items-center gap-3">
                <CommandKHint onClick={() => setPaletteOpen(true)} />
                <button
                  onClick={() => setTab("settings")}
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-all hover:bg-muted/50 hover:text-foreground ${tab === "settings" ? "ring-2 ring-primary/20 bg-muted/50 text-foreground" : ""}`}
                  title="Configurações do sistema"
                >
                  <Settings2 className="h-4 w-4" />
                </button>
                <Link 
                  to="/" 
                  className="inline-flex h-9 items-center gap-2 rounded-lg border border-border bg-card px-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground transition-all hover:bg-muted/50 hover:text-foreground"
                >
                  Loja <ArrowUpRight className="h-3 w-3" />
                </Link>
                <button
                  onClick={logout}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-destructive/20 bg-destructive/5 text-destructive transition-all hover:bg-destructive/10"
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

          <div className="flex-1 overflow-y-auto custom-scrollbar">
            <div className="mx-auto max-w-7xl px-6 py-8 sm:px-8">
              <div className="mb-8 flex flex-wrap items-end justify-between gap-6 border-b border-border/40 pb-6">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                      {meta.title}
                    </h1>
                    <TabCount tab={tab} />
                  </div>
                  <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">{meta.subtitle}</p>
                </div>
                
                <div className="flex items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/5 px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-emerald-500">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                  <span>Sistema Online</span>
                </div>
              </div>

              <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                <Suspense fallback={
                  <div className="grid min-h-[40vh] place-items-center">
                    <RefreshCw className="h-6 w-6 animate-spin text-muted-foreground/40" />
                  </div>
                }>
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
            </div>
          </div>
        </main>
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
    <span className="num rounded-md border border-border bg-muted/50 px-2 py-0.5 text-[11px] font-semibold text-muted-foreground">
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
      className="border-r border-[#292e33] !bg-[#14171a]"
    >
      <SidebarHeader className="border-b border-[#292e33] px-6 py-8 bg-[#14171a]">
        <div className="flex items-center gap-3">
          <img
            src="/assets/logo_auravit.jpeg" 
            alt="AuraVit"
            className="h-8 w-8 rounded-lg border border-[#292e33]"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
              const placeholder = (e.target as HTMLImageElement).nextElementSibling as HTMLElement;
              if (placeholder) placeholder.style.display = 'flex';
            }}
          />
          <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2f806f] text-white font-bold">A</div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="font-display text-lg font-bold tracking-tight text-[#f5f7f8]">AuraVit</div>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className="px-3 py-6">
        {NAV.map((g) => (
          <SidebarGroup key={g.group} className="mb-6">
            {!collapsed && (
              <SidebarGroupLabel className="px-3 pb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#8d99a6]/40">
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
                        className={`relative flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-all duration-200 ${
                          active
                            ? "!bg-[#171a1d] !text-[#f5f7f8] border-l-2 border-[#2f806f] rounded-l-none"
                            : "!text-[#8d99a6] hover:!bg-[#171a1d] hover:!text-[#f5f7f8]"
                        }`}
                      >
                        <Icon className={cn("h-4 w-4", active ? "text-[#f5f7f8]" : "text-[#8d99a6]/60")} />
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

      <SidebarFooter className="border-t border-[#292e33] p-4 bg-[#14171a]">
        {!collapsed && email && (
          <div className="flex items-center gap-3 px-2">
            <div className="h-8 w-8 rounded-full bg-[#202428] flex items-center justify-center border border-[#292e33]">
              <Users className="h-4 w-4 text-[#8d99a6]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-bold text-[#f5f7f8]">Administrador</div>
              <div className="truncate text-[10px] text-[#8d99a6]">{email}</div>
            </div>
          </div>
        )}
      </SidebarFooter>
    </Sidebar>
  );
}


