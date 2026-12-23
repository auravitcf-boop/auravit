import { createFileRoute, Link, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { runDailyFollowups } from "@/lib/whatsapp.functions";
import {
  AlarmClock,
  BarChart3,
  Calculator,
  FolderTree,
  Image,
  LogOut,
  MoreHorizontal,
  Package,
  ShoppingCart,
  Users,
  ArrowUpRight,
  PackageCheck,
  Settings2,
} from "lucide-react";
import { toast } from "sonner";
import { NoticeBell } from "@/components/admin/NoticeBell";

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import type { Client, Order, Product } from "@/types";
type AdminTab =
  | "dashboard"
  | "clients"
  | "products"
  | "categories"
  | "orders"
  | "routes"
  | "followups"
  | "feeCalculator"
  | "arts"
  | "settings";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Painel administrativo — Auravit" },
      { name: "description", content: "Gestão Auravit de pedidos, clientes, produtos e entregas." },
      { property: "og:title", content: "Painel administrativo — Auravit" },
      { property: "og:description", content: "Gestão Auravit de pedidos, clientes, produtos e entregas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminLayout,
});

type Tab = AdminTab;

/** Cada seção do admin tem sua própria URL. */
export const TAB_PATH: Record<Tab, string> = {
  dashboard: "/admin",
  orders: "/admin/pedidos",
  clients: "/admin/clientes",
  products: "/admin/produtos",
  categories: "/admin/categorias",
  routes: "/admin/rotas",
  followups: "/admin/follow-ups",
  feeCalculator: "/admin/calculadora",
  arts: "/admin/artes",
  settings: "/admin/configuracoes",
};

const PATH_TAB: Record<string, Tab> = Object.fromEntries(
  Object.entries(TAB_PATH).map(([tab, path]) => [path, tab as Tab]),
) as Record<string, Tab>;

type NavItem = { id: Tab; label: string; icon: any };

/** Menu principal (computador), na ordem de uso. */
const NAV: NavItem[] = [
  { id: "dashboard", label: "Início", icon: BarChart3 },
  { id: "orders", label: "Pedidos", icon: ShoppingCart },
  { id: "routes", label: "Expedição", icon: PackageCheck },
  { id: "clients", label: "Clientes", icon: Users },
  { id: "followups", label: "Lembretes", icon: AlarmClock },
  { id: "products", label: "Produtos", icon: Package },
  { id: "categories", label: "Categorias", icon: FolderTree },
  { id: "feeCalculator", label: "Calculadora", icon: Calculator },
  { id: "arts", label: "Criar artes", icon: Image },
];

/** Celular: os 4 mais usados ficam na barra de baixo; o resto vai para "Mais". */
const MOBILE_MAIN: Tab[] = ["dashboard", "orders", "routes", "clients"];

/** Padrão único de ícone/caixa para toda a navegação do admin. */
const NAV_ICON = "h-[18px] w-[18px] shrink-0";

export const TAB_META: Record<Tab, { title: string; subtitle: string; eyebrow: string }> = {
  dashboard: {
    eyebrow: "Visão geral",
    title: "Início",
    subtitle: "Resumo do que aconteceu: vendas, lucro e o que precisa da sua atenção hoje.",
  },
  products: {
    eyebrow: "Catálogo",
    title: "Produtos",
    subtitle: "Cadastre pelo preço da caixa; a ampola é opcional e você pode ativar se desejar fracionar.",
  },
  categories: {
    eyebrow: "Catálogo",
    title: "Categorias",
    subtitle: "Agrupe o catálogo para facilitar a busca na loja e no admin.",
  },
  clients: { eyebrow: "Vendas", title: "Clientes", subtitle: "Base de contatos com histórico de pedidos e WhatsApp." },
  orders: {
    eyebrow: "Vendas",
    title: "Pedidos",
    subtitle: "Crie, edite e acompanhe o status de cada pedido — com lucro calculado.",
  },
  routes: {
    eyebrow: "Logística",
    title: "Expedição",
    subtitle: "Separe, despache e monte as rotas em um só lugar.",
  },
  followups: {
    eyebrow: "Vendas",
    title: "Lembretes",
    subtitle: "Lembretes programados e anotações internas da equipe.",
  },
  feeCalculator: {
    eyebrow: "Financeiro",
    title: "Calculadora de Taxas",
    subtitle: "Informe quanto quer receber e veja o valor a cobrar do cliente de 1x a 12x.",
  },
  arts: {
    eyebrow: "Catálogo",
    title: "Criar artes",
    subtitle: "Imagens dos produtos prontas para postar.",
  },
  settings: {
    eyebrow: "Sistema",
    title: "Configurações",
    subtitle: "Taxas de parcelamento e cálculo de entrega por KM ou região.",
  },
};

function AdminLayout() {
  const navigate = useNavigate();
  const { session, isAdmin, loading, user } = useAuth();
  const location = useRouterState({ select: (s) => s.location });
  const pathname = location.pathname.replace(/\/$/, "") || "/admin";
  const tab: Tab = PATH_TAB[pathname] ?? (pathname.startsWith("/admin/pedidos/") ? "orders" : "dashboard");
  const setTab = (next: Tab) => navigate({ to: TAB_PATH[next] });
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [session, loading, navigate]);

  // Envia os lembretes automáticos do dia (uma vez por dia, a partir das 10h).
  const runFollowups = useServerFn(runDailyFollowups);
  const queryClient = useQueryClient();
  useEffect(() => {
    if (!isAdmin) return;
    runFollowups()
      .then((r) => {
        if (r && r.sent > 0) {
          toast.success(`${r.sent} lembrete(s) enviados pelo WhatsApp`);
          queryClient.invalidateQueries();
        }
        if (r && r.failed > 0)
          toast.warning(`${r.failed} lembrete(s) não foram enviados pela API — envie pelo botão.`);
      })
      .catch(() => {});
  }, [isAdmin]);

  // Compatibilidade com links antigos /admin?tab=pedidos
  const legacyTab = (location.search as any)?.tab as string | undefined;
  useEffect(() => {
    if (pathname === "/admin" && legacyTab && TAB_PATH[legacyTab as Tab]) {
      navigate({ to: TAB_PATH[legacyTab as Tab], replace: true });
    }
  }, [legacyTab, pathname, navigate]);

  if (loading)
    return <div className="grid min-h-screen place-items-center text-sm text-muted-foreground">Carregando…</div>;
  if (!session) return null;

  if (!isAdmin) {
    return (
      <div className="grid min-h-screen place-items-center p-6">
        <div className="bg-card border border-border max-w-md rounded-lg p-10 text-center shadow-xl">
          <h1 className="font-display text-2xl">Acesso restrito</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sua conta ({user?.email}) ainda não tem permissão de admin. Peça a um admin existente para promover.
          </p>
          <button
            onClick={async () => {
              await supabase.auth.signOut();
              navigate({ to: "/auth" });
            }}
            className="mt-6 rounded-md bg-primary px-5 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 transition-all shadow-lg shadow-primary/10"
          >
            Sair
          </button>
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
    <TooltipProvider delayDuration={150}>
      <div className="admin-shell flex min-h-screen w-full bg-background font-sans text-foreground">
        <AdminRail tab={tab} setTab={setTab} onLogout={logout} />

        <main className="flex min-h-screen min-w-0 flex-1 flex-col overflow-x-hidden pb-24 md:pb-0 md:pl-[92px]">
          <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-8 sm:py-8">
            {tab !== "routes" &&
              tab !== "dashboard" &&
              tab !== "followups" &&
              tab !== "products" &&
              tab !== "categories" &&
              tab !== "feeCalculator" &&
              tab !== "arts" &&
              tab !== "orders" &&
              tab !== "clients" && (
                <div className="mb-5 flex min-w-0 items-center gap-3">
                  <h1 className="min-w-0 truncate font-display text-2xl font-extrabold tracking-tight text-foreground">
                    {meta.title}
                  </h1>
                  <TabCount tab={tab} />
                </div>
              )}

            <Outlet />
          </div>
        </main>

        <NoticeBell />
        <AdminTabBar tab={tab} setTab={setTab} onLogout={logout} moreOpen={moreOpen} setMoreOpen={setMoreOpen} />
      </div>
    </TooltipProvider>
  );
}

function TabCount({ tab }: { tab: Tab }) {
  // Observe only the data already loaded by each page; the header must not fetch private lists.
  const { data: products = [] } = useQuery<Product[]>({
    queryKey: ["products", "all"],
    enabled: false,
    queryFn: async () => [],
  });
  const { data: clients = [] } = useQuery<Client[]>({ queryKey: ["clients"], enabled: false, queryFn: async () => [] });
  const { data: orders = [] } = useQuery<Order[]>({ queryKey: ["orders"], enabled: false, queryFn: async () => [] });
  const { data: cats = [] } = useQuery<unknown[]>({
    queryKey: ["catalog-categories"],
    enabled: false,
    queryFn: async () => [],
  });

  const map: Record<Tab, number | null> = {
    dashboard: null,
    followups: null,
    feeCalculator: null,
    arts: null,
    settings: null,
    routes: null,
    products: products.length,
    clients: clients.length,
    orders: orders.length,
    categories: cats.length,
  };
  const n = map[tab];
  if (n == null) return null;
  return (
    <span className="num rounded-full bg-secondary px-2.5 py-0.5 text-xs font-bold text-muted-foreground">
      {n.toLocaleString("pt-BR")}
    </span>
  );
}

/** Computador: trilho de ícones à esquerda; o nome aparece ao passar o mouse. */
function AdminRail({ tab, setTab, onLogout }: { tab: Tab; setTab: (t: Tab) => void; onLogout: () => void }) {
  const icon = (
    label: string,
    active: boolean,
    Icon: any,
    props: { onClick?: () => void; to?: string; danger?: boolean },
  ) => (
    <Tooltip key={label}>
      <TooltipTrigger asChild>
        {props.to ? (
          <Link
            to={props.to}
            aria-label={label}
            className="flex h-10 w-10 items-center justify-center rounded-[10px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Icon className={NAV_ICON} />
          </Link>
        ) : (
          <button
            type="button"
            onClick={props.onClick}
            aria-label={label}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-10 w-10 items-center justify-center rounded-[10px] transition-colors",
              active
                ? "bg-primary text-primary-foreground"
                : props.danger
                  ? "text-destructive hover:bg-destructive/10"
                  : "text-muted-foreground hover:bg-accent hover:text-foreground",
            )}
          >
            <Icon className={NAV_ICON} />
          </button>
        )}
      </TooltipTrigger>
      <TooltipContent side="right">{label}</TooltipContent>
    </Tooltip>
  );

  return (
    <nav
      aria-label="Menu do painel"
      className="fixed bottom-3 left-3 top-3 z-40 hidden w-16 flex-col items-center rounded-2xl border border-border bg-card px-2 py-3 md:flex"
    >
      <div className="custom-scrollbar flex min-h-0 flex-1 flex-col items-center gap-1 overflow-y-auto">
        {NAV.map((item) => icon(item.label, tab === item.id, item.icon, { onClick: () => setTab(item.id) }))}
      </div>
      <div className="mt-2 flex flex-col items-center gap-1 border-t border-border pt-2">
        {icon("Configurações", tab === "settings", Settings2, { onClick: () => setTab("settings") })}
        {icon("Ver loja", false, ArrowUpRight, { to: "/" })}
        {icon("Sair", false, LogOut, { onClick: onLogout, danger: true })}
      </div>
    </nav>
  );
}

/** Celular: barra embaixo com os 4 mais usados e "Mais" para o resto. */
function AdminTabBar({
  tab,
  setTab,
  onLogout,
  moreOpen,
  setMoreOpen,
}: {
  tab: Tab;
  setTab: (t: Tab) => void;
  onLogout: () => void;
  moreOpen: boolean;
  setMoreOpen: (v: boolean) => void;
}) {
  const byId = Object.fromEntries(NAV.map((n) => [n.id, n])) as Record<Tab, NavItem>;
  const main = MOBILE_MAIN.map((id) => byId[id]);
  const rest = NAV.filter((n) => !MOBILE_MAIN.includes(n.id));
  const inMore = !MOBILE_MAIN.includes(tab);
  const go = (id: Tab) => {
    setTab(id);
    setMoreOpen(false);
  };
  const row = "flex h-12 w-full items-center gap-3 rounded-[10px] px-3 text-[15px] font-semibold transition-colors";

  return (
    <div className="md:hidden">
      {moreOpen && (
        <div className="fixed inset-0 z-40" onClick={() => setMoreOpen(false)}>
          <div className="absolute inset-0 bg-black/55" />
          <div
            className="absolute bottom-[84px] left-3 right-3 rounded-2xl border border-border bg-card p-2 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {rest.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => go(n.id)}
                className={cn(
                  row,
                  tab === n.id ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent",
                )}
              >
                <n.icon className={NAV_ICON} /> {n.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => go("settings")}
              className={cn(
                row,
                tab === "settings" ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-accent",
              )}
            >
              <Settings2 className={NAV_ICON} /> Configurações
            </button>
            <Link to="/" className={cn(row, "text-foreground hover:bg-accent")}>
              <ArrowUpRight className={NAV_ICON} /> Ver loja
            </Link>
            <button type="button" onClick={onLogout} className={cn(row, "text-destructive hover:bg-destructive/10")}>
              <LogOut className={NAV_ICON} /> Sair
            </button>
          </div>
        </div>
      )}

      <nav
        aria-label="Menu do painel"
        className="fixed bottom-3 left-3 right-3 z-40 flex h-[62px] items-center justify-around rounded-2xl border border-border bg-card shadow-2xl"
      >
        {main.map((n) => (
          <button
            key={n.id}
            type="button"
            onClick={() => go(n.id)}
            aria-current={tab === n.id ? "page" : undefined}
            className={cn(
              "tap flex w-16 flex-col items-center gap-1 text-[11px] font-semibold",
              tab === n.id ? "text-primary" : "text-muted-foreground",
            )}
          >
            <n.icon className={NAV_ICON} />
            {n.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setMoreOpen(!moreOpen)}
          aria-expanded={moreOpen}
          className={cn(
            "tap flex w-16 flex-col items-center gap-1 text-[11px] font-semibold",
            moreOpen || inMore ? "text-primary" : "text-muted-foreground",
          )}
        >
          <MoreHorizontal className={NAV_ICON} />
          Mais
        </button>
      </nav>
    </div>
  );
}
