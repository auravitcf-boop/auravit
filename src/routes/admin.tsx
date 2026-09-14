import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import logoAsset from "@/assets/auravit-logo-transparent.png.asset.json";
import {
  AlarmClock, Activity, BarChart3, Calculator, FolderTree, LogOut, Package,
  ShoppingCart, Users, ArrowUpRight, Wallet, Scale, Route as RouteIcon, Settings2,
  ChevronRight, PanelLeft, PanelLeftClose,
} from "lucide-react";
import { toast } from "sonner";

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
type AdminTab =
  | "dashboard" | "operation" | "clients" | "products"
  | "categories" | "orders" | "routes" | "followups" | "expenses" | "comparator" | "feeCalculator" | "settings";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Painel administrativo — Auravit" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminLayout,
});

type Tab = AdminTab;

/** Cada seção do admin tem sua própria URL. */
export const TAB_PATH: Record<Tab, string> = {
  dashboard: "/admin",
  operation: "/admin/operacao",
  orders: "/admin/pedidos",
  clients: "/admin/clientes",
  products: "/admin/produtos",
  categories: "/admin/categorias",
  routes: "/admin/rotas",
  followups: "/admin/follow-ups",
  expenses: "/admin/despesas",
  comparator: "/admin/comparador",
  feeCalculator: "/admin/calculadora",
  settings: "/admin/configuracoes",
};

const PATH_TAB: Record<string, Tab> = Object.fromEntries(
  Object.entries(TAB_PATH).map(([tab, path]) => [path, tab as Tab]),
) as Record<string, Tab>;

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
    { id: "routes", label: "Rotas de Entrega", icon: RouteIcon },
  ]},
  { group: "Financeiro", items: [
    { id: "expenses", label: "Despesas", icon: Wallet },
    { id: "comparator", label: "Comparador", icon: Scale },
    { id: "feeCalculator", label: "Calculadora de Taxas", icon: Calculator },
  ]},
  { group: "Comercial", items: [
    { id: "followups", label: "Follow-ups", icon: AlarmClock },
  ]},
];

/** Padrão único de ícone/caixa para toda a navegação do admin. */
const NAV_ICON = "h-[18px] w-[18px] shrink-0";
const NAV_ICON_SLOT = "flex h-10 w-10 shrink-0 items-center justify-center";


export const TAB_META: Record<Tab, { title: string; subtitle: string; eyebrow: string }> = {
  dashboard: { eyebrow: "Visão geral", title: "Dashboard", subtitle: "Resumo do que aconteceu: vendas, lucro e o que precisa da sua atenção hoje." },
  operation: { eyebrow: "Visão geral", title: "Operação do Dia", subtitle: "Acompanhe em tempo real os pedidos, entregadores e pagamentos de hoje." },
  products:  { eyebrow: "Catálogo",    title: "Produtos", subtitle: "Cadastre pelo preço da caixa; a ampola é opcional e você pode ativar se desejar fracionar." },
  categories:{ eyebrow: "Catálogo",    title: "Categorias", subtitle: "Agrupe o catálogo para facilitar a busca na loja e no admin." },
  clients:   { eyebrow: "Vendas",      title: "Clientes", subtitle: "Base de contatos com histórico de pedidos e WhatsApp." },
  orders:    { eyebrow: "Vendas",      title: "Pedidos", subtitle: "Crie, edite e acompanhe o status de cada pedido — com lucro calculado." },
  routes:    { eyebrow: "Logística",   title: "Rotas de Entrega", subtitle: "Monte a rota do motoboy e compartilhe o link de acompanhamento." },
  followups: { eyebrow: "Vendas",      title: "Follow-ups", subtitle: "Retornos programados para reengajar clientes no momento certo." },
  expenses:  { eyebrow: "Financeiro",  title: "Despesas", subtitle: "Compras, fornecedores e formas de pagamento do mês." },
  comparator:{ eyebrow: "Financeiro",  title: "Comparador de custos", subtitle: "Compare preços entre cidades, lojas e freteiros para achar a melhor combinação." },
  feeCalculator: { eyebrow: "Financeiro", title: "Calculadora de Taxas", subtitle: "Informe quanto quer receber e veja o valor a cobrar do cliente de 1x a 12x." },
  settings:  { eyebrow: "Sistema",     title: "Configurações", subtitle: "Taxas de parcelamento e cálculo de entrega por KM ou região." },
};

function AdminLayout() {
  const navigate = useNavigate();
  const { session, isAdmin, loading, user } = useAuth();
  const location = useRouterState({ select: (s) => s.location });
  const pathname = location.pathname.replace(/\/$/, "") || "/admin";
  const tab: Tab = PATH_TAB[pathname] ?? "dashboard";
  const setTab = (next: Tab) => navigate({ to: TAB_PATH[next] });
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(true);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [session, loading, navigate]);

  // Compatibilidade com links antigos /admin?tab=pedidos
  const legacyTab = (location.search as any)?.tab as string | undefined;
  useEffect(() => {
    if (pathname === "/admin" && legacyTab && TAB_PATH[legacyTab as Tab]) {
      navigate({ to: TAB_PATH[legacyTab as Tab], replace: true });
    }
  }, [legacyTab, pathname, navigate]);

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
        <AdminSidebar tab={tab} setTab={setTab} onLogout={logout} email={user?.email ?? ""} mobileOpen={mobileSidebarOpen} setMobileOpen={setMobileSidebarOpen} />

        <main className="flex min-h-screen min-w-0 flex-1 flex-col overflow-x-hidden">
          <header className="sticky top-0 z-30 flex h-16 items-center border-b border-[#292e33] bg-[#0f1113]/80 px-4 backdrop-blur-md sm:px-8">
            <div className="flex w-full min-w-0 items-center gap-2 sm:gap-4">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen((o) => !o)}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#292e33] bg-[#14171a] text-[#8d99a6] transition-colors hover:text-[#f5f7f8] md:hidden"
                aria-label={mobileSidebarOpen ? "Fechar menu" : "Abrir menu"}
              >
                {mobileSidebarOpen ? <PanelLeftClose className="h-[18px] w-[18px]" /> : <PanelLeft className="h-[18px] w-[18px]" />}
              </button>
              <SidebarTrigger className="hidden shrink-0 text-[#8d99a6] transition-colors hover:text-[#f5f7f8] md:flex" />
              <div className="hidden h-4 w-px shrink-0 bg-[#292e33] sm:block" />

              <nav aria-label="breadcrumb" className="hidden min-w-0 items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] sm:flex">
                <Link to="/admin" className="text-[#8d99a6] transition hover:text-[#f5f7f8]">ADMIN</Link>
                <ChevronRight className="h-3 w-3 shrink-0 text-[#8d99a6]/30" />
                <span className="truncate text-[#f5f7f8]">{meta.title}</span>
              </nav>

              <span className="min-w-0 flex-1 truncate text-sm font-bold text-[#f5f7f8] sm:hidden">{meta.title}</span>

              <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-3">
                <Link
                  to="/admin/configuracoes"
                  className={`flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-card text-muted-foreground transition-all hover:bg-muted/50 hover:text-foreground ${tab === "settings" ? "ring-2 ring-primary/20 bg-muted/50 text-foreground" : ""}`}
                  title="Configurações do sistema"
                >
                  <Settings2 className="h-4 w-4" />
                </Link>
                <Link
                  to="/"
                  title="Ir para a loja"
                  className="inline-flex h-9 w-9 items-center justify-center gap-2 rounded-lg border border-border bg-card text-[11px] font-bold uppercase tracking-wider text-muted-foreground transition-all hover:bg-muted/50 hover:text-foreground sm:w-auto sm:px-3"
                >
                  <span className="hidden sm:inline">Loja</span>
                  <ArrowUpRight className="h-4 w-4" />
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

          <div className="flex-1 overflow-y-auto custom-scrollbar">
            <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
              <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-border/40 pb-5 sm:mb-8 sm:gap-6 sm:pb-6">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex min-w-0 items-center gap-3">
                    <h1 className="min-w-0 truncate font-display text-xl font-bold tracking-tight text-foreground sm:text-3xl">
                      {meta.title}
                    </h1>
                    <TabCount tab={tab} />
                  </div>
                  <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-sm">{meta.subtitle}</p>
                </div>

                <div className="hidden shrink-0 items-center gap-2 rounded-full border border-emerald-500/20 bg-emerald-500/5 px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-emerald-500 sm:flex">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                  <span>Sistema Online</span>
                </div>
              </div>

              <div className="animate-in fade-in slide-in-from-bottom-2 duration-500">
                <Outlet />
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
    dashboard: null, operation: null, followups: null, comparator: null, feeCalculator: null, settings: null, routes: null,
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
  tab, setTab, email, mobileOpen, setMobileOpen,
}: { tab: Tab; setTab: (t: Tab) => void; onLogout: () => void; email: string; mobileOpen: boolean; setMobileOpen: (v: boolean) => void }) {
  const { state, isMobile, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const handleSelect = (id: Tab) => {
    setTab(id);
    if (isMobile) {
      setOpenMobile(false);
      setMobileOpen(false);
    }
  };

  if (isMobile) {
    if (!mobileOpen) return null;
    return (
      <aside className="sticky top-0 z-40 flex h-screen w-16 shrink-0 flex-col border-r border-[#292e33] bg-[#14171a]">
        <div className="flex h-16 shrink-0 items-center justify-center border-b border-[#292e33]">
          <img src={logoAsset.url} alt="AuraVit" className="h-8 w-8 rounded-lg border border-[#292e33]" />
        </div>
        <nav className="custom-scrollbar flex-1 overflow-y-auto py-3">
          {NAV.map((g, gi) => (
            <div key={g.group} className={cn("flex flex-col items-center gap-1.5 py-2", gi > 0 && "border-t border-[#292e33]/70")}>
              {g.items.map((item) => {
                const active = tab === item.id;
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    title={item.label}
                    aria-label={item.label}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex h-10 w-10 items-center justify-center rounded-xl transition-colors",
                      active ? "bg-[#171a1d] text-[#f5f7f8]" : "text-[#8d99a6]/70 active:bg-[#171a1d]",
                    )}
                  >
                    {active && <span className="absolute -left-1.5 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-[#0870C9]" />}
                    <Icon className={NAV_ICON} />

                  </button>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="flex h-14 shrink-0 items-center justify-center border-t border-[#292e33]">
          <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#292e33] bg-[#202428]">
            <Users className="h-4 w-4 text-[#8d99a6]" />
          </div>
        </div>
      </aside>
    );
  }

  return (
    <Sidebar
      collapsible="icon"
      className="border-r border-[#292e33] !bg-[#14171a]"
    >

      <SidebarHeader className={cn("border-b border-[#292e33] bg-[#14171a]", collapsed ? "px-2 py-5" : "px-6 py-8")}>
        <div className={cn("flex items-center", collapsed ? "justify-center gap-0" : "gap-3")}>
          <img
            src={logoAsset.url}
            alt="Auravit"
            className="h-8 w-8 rounded-lg border border-[#292e33]"
            onError={(e) => {
              (e.target as HTMLImageElement).style.display = 'none';
              const placeholder = (e.target as HTMLImageElement).nextElementSibling as HTMLElement;
              if (placeholder) placeholder.style.display = 'flex';
            }}
          />
          <div className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0870C9] text-white font-bold">A</div>
          {!collapsed && (
            <div className="min-w-0 flex-1">
              <div className="font-display text-lg font-bold tracking-tight text-[#f5f7f8]">Auravit</div>
            </div>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent className={cn("custom-scrollbar overflow-y-auto py-6", collapsed ? "px-1" : "px-2")}>
        {NAV.map((g) => (
          <SidebarGroup key={g.group} className={cn("p-0", collapsed ? "mb-4" : "mb-6")}>
            {!collapsed && (
              <SidebarGroupLabel className="px-3 pb-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#8d99a6]/40">
                {g.group}
              </SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu className="gap-1.5">
                {g.items.map((item) => {
                  const active = tab === item.id;
                  const Icon = item.icon;
                  return (
                    <SidebarMenuItem key={item.id}>
                      <SidebarMenuButton
                        isActive={active}
                        tooltip={item.label}
                        onClick={() => handleSelect(item.id)}
                        className={cn(
                          "relative flex h-10 items-center gap-0 rounded-xl !p-0 text-sm font-medium transition-colors duration-200",
                          collapsed ? "w-10 mx-auto justify-center group-data-[collapsible=icon]:!size-10" : "w-full",
                          active

                            ? "!bg-[#171a1d] !text-[#f5f7f8]"
                            : "!text-[#8d99a6] hover:!bg-[#171a1d] hover:!text-[#f5f7f8]",
                        )}
                      >
                        {active && (
                          <span className="absolute left-0 top-1/2 h-5 w-[2px] -translate-y-1/2 rounded-full bg-[#0870C9]" />
                        )}

                        <span className={cn(NAV_ICON_SLOT, !collapsed && "ml-2")}>
                          <Icon className={cn(NAV_ICON, active ? "text-[#f5f7f8]" : "text-[#8d99a6]/60")} />
                        </span>
                        {!collapsed && <span className="truncate">{item.label}</span>}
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
