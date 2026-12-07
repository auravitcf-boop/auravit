import { createFileRoute, Link, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Truck,
  ShieldAlert,
  UserRound,
  RefreshCw,
  Phone,
  LogOut,
  ArrowRight,
  Play,
  CircleCheck,
  LockKeyhole,
  Moon,
  Sun,
  Package,
  Wallet,
} from "lucide-react";

import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { brl, maskPhone, previewImageMeta } from "@/utils/format";
import { useRoutes, useRouteMutations, useRoutesByPhone, usePhoneRouteMutations } from "@/hooks/useRoutes";
import { StopCard } from "@/components/routes/StopCard";
import { getRouteLinkByCode, type DeliveryRoute } from "@/services/routes";

const PHONE_KEY = "auravit:deliverer-phone";
const THEME_KEY = "auravit:routes-theme";
type RoutesTheme = "light" | "dark";

export const Route = createFileRoute("/rotas")({
  validateSearch: (search: Record<string, unknown>): { id?: string; token?: string } => ({
    id: (search.id as string) || undefined,
    token: (search.token as string) || undefined,
  }),
  head: () => ({
    meta: [
      { title: "Minhas rotas de entrega | Auravit" },
      {
        name: "description",
        content: "Área do entregador Auravit: veja as entregas liberadas da sua rota, valores a cobrar e contatos.",
      },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Rota de entrega · Auravit" },
      { property: "og:description", content: "Lista de paradas, endereços e botões de entregue." },
      { property: "og:type", content: "website" },
      ...previewImageMeta("entregador"),
    ],
  }),
  component: RotasPage,
});

/** Página das duas rotas: /rotas?id=…&token=… (links antigos) e o link curto /e/<código> (src/router.tsx). */
function RotasPage() {
  const { code } = useParams({ strict: false }) as { code?: string };
  const search = useSearch({ strict: false }) as { id?: string; token?: string };
  if (code !== undefined) return <ShortRouteLink code={code} />;
  return <RotasView routeId={search.id} secureToken={search.token} />;
}

/** Link curto: troca o código pelo número e senha da rota e abre a mesma tela do link longo. */
function ShortRouteLink({ code }: { code: string }) {
  const [state, setState] = useState<"loading" | "ok" | "notfound" | "error">("loading");
  const [link, setLink] = useState<{ id: string; token: string | null } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setState("loading");
    getRouteLinkByCode(code, controller.signal)
      .then((l) => {
        setLink(l);
        setState(l ? "ok" : "notfound");
      })
      .catch(() => {
        if (!controller.signal.aborted) setState("error");
      });
    return () => controller.abort();
  }, [code, attempt]);

  if (state === "ok" && link) return <RotasView routeId={link.id} secureToken={link.token ?? undefined} />;
  if (state === "loading")
    return (
      <div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">
        Carregando…
      </div>
    );
  return (
    <div className="grid min-h-screen place-items-center bg-background px-4">
      <div className="w-full max-w-sm rounded-3xl border border-border bg-card p-8 text-center">
        <Logo size={30} className="mx-auto" />
        <p className="mt-6 font-display text-lg font-bold text-foreground">
          {state === "error" ? "Não foi possível abrir a rota" : "Rota não encontrada"}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          {state === "error" ? "Verifique sua conexão e tente novamente." : "Confira se o link foi copiado inteiro."}
        </p>
        {state === "error" ? (
          <Button className="mt-6 h-12 w-full rounded-full font-semibold" onClick={() => setAttempt((a) => a + 1)}>
            Tentar novamente
          </Button>
        ) : (
          <Button asChild className="mt-6 h-12 w-full rounded-full font-semibold">
            <Link to="/rotas">Entrar com meu telefone</Link>
          </Button>
        )}
      </div>
    </div>
  );
}

function RotasView({ routeId, secureToken }: { routeId?: string; secureToken?: string }) {
  const isTokenView = !!(routeId && secureToken);

  const [phone, setPhone] = useState<string | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [theme, setTheme] = useState<RoutesTheme>("light");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem(PHONE_KEY);
    const savedTheme = window.localStorage.getItem(THEME_KEY);
    if (saved) setPhone(saved);
    if (savedTheme === "dark") setTheme("dark");
    setReady(true);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    return () => document.documentElement.classList.remove("dark");
  }, [theme]);

  const toggleTheme = () => {
    setTheme((current) => {
      const next = current === "light" ? "dark" : "light";
      window.localStorage.setItem(THEME_KEY, next);
      return next;
    });
  };

  if (!ready)
    return (
      <div className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">
        Carregando…
      </div>
    );
  if (isTokenView && routeId && secureToken)
    return <TokenRoutesView routeId={routeId} token={secureToken} theme={theme} onToggleTheme={toggleTheme} />;
  if (!phone) {
    return (
      <PhoneGate
        theme={theme}
        onToggleTheme={toggleTheme}
        onSuccess={(p) => {
          window.localStorage.setItem(PHONE_KEY, p);
          setPhone(p);
        }}
      />
    );
  }

  return (
    <PhoneRoutesView
      phone={phone}
      theme={theme}
      onToggleTheme={toggleTheme}
      onLogout={() => {
        window.localStorage.removeItem(PHONE_KEY);
        setPhone(undefined);
      }}
    />
  );
}

/* ------------------------------- Shell ------------------------------- */

function ThemeToggle({ theme, onToggle }: { theme: RoutesTheme; onToggle: () => void }) {
  const label = theme === "light" ? "Usar tema escuro" : "Usar tema claro";
  return (
    <TooltipProvider delayDuration={300}>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onToggle}
            aria-label={label}
            className="h-10 w-10 rounded-lg text-muted-foreground hover:text-foreground"
          >
            {theme === "light" ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </Button>
        </TooltipTrigger>
        <TooltipContent side="bottom">{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}

function Shell({
  name,
  onLogout,
  theme,
  onToggleTheme,
  children,
}: {
  name?: string;
  onLogout?: () => void;
  theme: RoutesTheme;
  onToggleTheme: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-secondary font-sans text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 px-4 py-3 shadow-subtle backdrop-blur-md sm:px-6 sm:py-4">
        <div className="container mx-auto flex max-w-5xl items-center justify-between">
          <Link to="/" aria-label="Início" className="transition-opacity hover:opacity-80">
            <Logo tagline={false} />
          </Link>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-muted-foreground">Entregador</p>
              <p className="text-xs font-bold text-foreground">{name ?? "Acesso via Link"}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card shadow-sm">
              <UserRound className="h-5 w-5 text-muted-foreground" />
            </div>
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
            {onLogout && (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={onLogout}
                aria-label="Sair"
                className="h-10 w-10 rounded-lg text-muted-foreground hover:text-foreground"
              >
                <LogOut className="h-4 w-4" />
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="container mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-16">
        <div className="mb-8 space-y-2 text-center sm:mb-10">
          <p className="text-[11px] font-bold uppercase tracking-[0.3em] text-primary">Logística & Entregas</p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-5xl">Minhas rotas</h1>
        </div>
        {children}
      </main>
    </div>
  );
}

function RoutesOverview({
  routes,
  onRefresh,
  refreshing,
  emptyTitle,
  emptyText,
}: {
  routes: {
    name?: string | null;
    routeDate?: string | null;
    stops: { done: boolean; amount: number; prepaid?: boolean }[];
  }[];
  onRefresh: () => void;
  refreshing?: boolean;
  emptyTitle: string;
  emptyText: string;
}) {
  const todayIso = new Date().toLocaleDateString("en-CA");
  const stops = routes.flatMap((r) => r.stops);
  const todayStops = routes.filter((r) => !r.routeDate || r.routeDate === todayIso).flatMap((r) => r.stops);
  const done = stops.filter((s) => s.done).length;
  const toReceive = stops.filter((s) => !s.done && !s.prepaid).reduce((a, s) => a + (Number(s.amount) || 0), 0);
  const has = routes.length > 0;
  return (
    <div className="mb-8 space-y-4">
      <section className="relative overflow-hidden rounded-[24px] brand-gradient p-6 text-primary-foreground shadow-none sm:p-10">
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-40"
          style={{
            backgroundImage: "radial-gradient(currentColor 1.5px, transparent 1.5px)",
            backgroundSize: "22px 22px",
            maskImage: "linear-gradient(to left, black, transparent)",
          }}
        />
        <div className="relative">
          <Truck className="h-12 w-12 sm:h-14 sm:w-14" />
          <h2 className="mt-4 font-display text-2xl font-bold sm:text-3xl">
            {has
              ? routes.length === 1
                ? routes[0].name || "Rota ativa"
                : `${routes.length} rotas ativas`
              : emptyTitle}
          </h2>
          <p className="mt-1 text-sm opacity-90 sm:text-base">
            {has ? `${done} de ${stops.length} entregas concluídas` : emptyText}
          </p>
          <Button
            type="button"
            variant="secondary"
            onClick={onRefresh}
            disabled={refreshing}
            className="mt-6 h-11 rounded-full bg-background px-6 font-semibold text-primary hover:bg-background/90"
          >
            <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} /> Atualizar
          </Button>
        </div>
      </section>
    </div>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="rounded-lg border border-dashed border-border bg-card p-6 text-center shadow-subtle sm:p-12">
      <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-lg border border-border bg-muted">
        <Truck className="h-8 w-8 text-muted-foreground" />
      </div>
      <h2 className="font-display text-xl font-bold text-foreground">{title}</h2>
      <p className="mx-auto mt-2 max-w-xs text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

function RouteList({
  routes,
  onStart,
  startingRouteId,
  onToggleDone,
  onUpdatePayment,
  onRefresh,
  refreshing,
}: {
  routes: DeliveryRoute[];
  onRefresh: () => void;
  refreshing?: boolean;
  onStart: (routeId: string) => void;
  startingRouteId?: string;
  onToggleDone: (stopId: string, done: boolean) => void;
  onUpdatePayment: (stopId: string, method: any, installments?: number | null) => void;
}) {
  const [openStopId, setOpenStopId] = useState<string | null>(null);
  return (
    <div className="space-y-8">
      {routes.map((r) => {
        const started = Boolean(r.startedAt);
        const total = r.stops.reduce((s, x) => s + (x.prepaid ? 0 : x.amount), 0);
        const doneCount = r.stops.filter((s) => s.done).length;
        const pct = r.stops.length ? Math.round((doneCount / r.stops.length) * 100) : 0;
        return (
          <section key={r.id} className="overflow-hidden rounded-2xl border border-border bg-card">
            <div className="relative overflow-hidden brand-gradient p-5 text-primary-foreground sm:p-7">
              <div
                className="pointer-events-none absolute inset-y-0 right-0 w-1/2 opacity-40"
                style={{
                  backgroundImage: "radial-gradient(currentColor 1.5px, transparent 1.5px)",
                  backgroundSize: "22px 22px",
                  maskImage: "linear-gradient(to left, black, transparent)",
                }}
              />
              <div className="relative flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Truck className="mb-3 h-10 w-10 sm:h-12 sm:w-12" />
                  <h2 className="font-display text-xl font-bold tracking-tight sm:text-2xl">{r.name}</h2>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-foreground/15 px-3 py-1 text-xs font-semibold">
                      <CalendarDays className="h-3.5 w-3.5" />
                      {new Date(`${r.routeDate}T12:00:00`).toLocaleDateString("pt-BR")}
                    </span>
                    <span className="rounded-full bg-primary-foreground/15 px-3 py-1 text-xs font-semibold">
                      {started ? `${doneCount}/${r.stops.length} concluídas` : "Aguardando início"}
                    </span>
                  </div>
                </div>
                {!started && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => onStart(r.id)}
                    disabled={startingRouteId === r.id}
                    className="h-11 rounded-full px-6 font-bold"
                  >
                    {startingRouteId === r.id ? (
                      <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Play className="mr-2 h-4 w-4" />
                    )}
                    {startingRouteId === r.id ? "Iniciando…" : "Iniciar rota"}
                  </Button>
                )}
              </div>
              <Button
                type="button"
                variant="secondary"
                onClick={onRefresh}
                disabled={refreshing}
                className="relative mt-4 h-10 rounded-full bg-background px-5 font-semibold text-primary hover:bg-background/90"
              >
                <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} /> Atualizar
              </Button>
              {started && (
                <div className="relative mt-5">
                  <p className="text-xs opacity-80">Total a cobrar</p>
                  <div className="num font-display text-3xl font-bold">{brl(total)}</div>
                  <div className="mt-3 flex items-center gap-3">
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-primary-foreground/25">
                      <div
                        className="h-full rounded-full bg-primary-foreground transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <span className="text-xs font-semibold">{pct}%</span>
                  </div>
                </div>
              )}
            </div>

            {started ? (
              <div className="space-y-3 bg-secondary p-3 sm:p-6">
                {[...r.stops]
                  .sort((a, b) => (a.done === b.done ? 0 : a.done ? 1 : -1))
                  .map((s, i) => (
                    <StopCard
                      key={s.id}
                      stopId={s.id}
                      index={i}
                      clientName={s.clientName}
                      whatsapp={s.whatsapp}
                      address={s.address}
                      amount={s.amount}
                      prepaid={s.prepaid}
                      paymentMethod={s.paymentMethod}
                      installments={s.installments ?? undefined}
                      done={s.done}
                      open={openStopId === s.id}
                      onOpenChange={(v) => setOpenStopId(v ? s.id : null)}
                      onToggleDone={() => {
                        onToggleDone(s.id, !s.done);
                        setOpenStopId(null);
                      }}
                      onUpdatePayment={(method) =>
                        onUpdatePayment(s.id, method, method === "cartao" ? s.installments : null)
                      }
                      onUpdateInstallments={(n) => onUpdatePayment(s.id, "cartao", n)}
                    />
                  ))}
              </div>
            ) : (
              <div className="flex flex-col items-center border-t border-border bg-muted px-6 py-10 text-center sm:py-14">
                <div className="grid h-14 w-14 place-items-center rounded-lg border border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-500/25 dark:bg-amber-500/10 dark:text-amber-300">
                  <LockKeyhole className="h-6 w-6" />
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-foreground">Entregas bloqueadas</h3>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-muted-foreground">
                  Inicie a rota para liberar os endereços, contatos, valores e ações das entregas.
                </p>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

/* --------------------------- Acesso por telefone --------------------------- */

function PhoneGate({
  onSuccess,
  theme,
  onToggleTheme,
}: {
  onSuccess: (phone: string) => void;
  theme: RoutesTheme;
  onToggleTheme: () => void;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { listRoutesByPhone } = await import("@/lib/routes-access.functions");
      await listRoutesByPhone({ data: { phone: value } });
      onSuccess(value);
    } catch {
      setError("Não encontramos rotas ativas para este telefone. Verifique o número cadastrado.");
    } finally {
      setLoading(false);
    }
  };

  const rawPhone = value.replace(/\D/g, "");
  const isValid = rawPhone.length >= 11;

  return (
    <div className="relative grid min-h-screen place-items-center bg-secondary px-6 py-10 font-sans text-foreground">
      <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>
      <div className="w-full max-w-4xl">
        <div className="grid overflow-hidden rounded-2xl border border-border bg-card md:grid-cols-2">
          <div
            className="relative flex flex-col justify-center gap-4 bg-primary p-8 text-primary-foreground sm:p-12"
            style={{
              backgroundImage:
                "radial-gradient(color-mix(in oklab, var(--primary-foreground) 22%, transparent) 1.5px, transparent 1.5px)",
              backgroundSize: "22px 22px",
            }}
          >
            <Truck className="h-12 w-12 sm:h-16 sm:w-16" />
            <h2 className="font-display text-3xl font-bold leading-tight sm:text-4xl">Área do entregador</h2>
            <p className="max-w-xs text-sm leading-relaxed text-primary-foreground/85 sm:text-base">
              Acesse suas rotas, confira entregas e mantenha tudo em dia, de forma rápida e segura.
            </p>
          </div>
          <form onSubmit={submit} className="flex flex-col justify-center p-8 sm:p-12">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Acesso às rotas
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Informe o telefone cadastrado para acessar suas entregas.
              </p>
            </div>

            <div className="mt-8">
              <div className="space-y-4">
                <label className="mb-2 block text-sm font-semibold text-foreground">Telefone</label>
                <div className="relative !mt-0">
                  <div className="pointer-events-none absolute inset-y-0 left-5 flex items-center">
                    <Phone className="h-4 w-4 text-muted-foreground" />
                  </div>
                  <Input
                    value={value}
                    onChange={(e) => setValue(maskPhone(e.target.value))}
                    inputMode="numeric"
                    placeholder="(22) 99999-9999"
                    autoFocus
                    className="h-14 w-full rounded-xl border-border bg-background pl-14 pr-4 text-left text-base text-foreground placeholder:text-muted-foreground focus-visible:ring-primary/30"
                  />
                </div>

                {error && (
                  <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/20 bg-rose-500/10 p-3 text-xs font-medium text-rose-700 dark:text-rose-300">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}
              </div>

              <Button
                type="submit"
                disabled={loading || !isValid}
                className="group mt-8 h-14 w-full rounded-lg font-bold shadow-sm disabled:shadow-none"
              >
                <span className="relative z-10 flex items-center justify-center gap-2">
                  {loading ? "Verificando rotas…" : "Acessar minhas rotas"}
                  {!loading && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
                </span>
              </Button>
            </div>

            <p className="mt-6 text-center text-[11px] leading-relaxed text-muted-foreground">
              Problemas com o acesso? Entre em contato com o administrador da Auravit.
            </p>
          </form>
        </div>

        <p className="mt-8 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
          Acesso exclusivo para entregadores autorizados
        </p>
      </div>
    </div>
  );
}

function PhoneRoutesView({
  phone,
  onLogout,
  theme,
  onToggleTheme,
}: {
  phone: string;
  onLogout: () => void;
  theme: RoutesTheme;
  onToggleTheme: () => void;
}) {
  const { data, isLoading, isError, refetch, isFetching } = useRoutesByPhone(phone);
  const { start, stopDone, updatePayment } = usePhoneRouteMutations(phone);

  const routes = data?.routes ?? [];

  if (isError) {
    return (
      <Shell onLogout={onLogout} theme={theme} onToggleTheme={onToggleTheme}>
        <div className="rounded-lg border border-border bg-card p-12 text-center shadow-subtle">
          <ShieldAlert className="mx-auto h-12 w-12 text-rose-500/50" />
          <h2 className="mt-4 font-display text-xl font-bold">Acesso não autorizado</h2>
          <p className="mx-auto mt-2 max-w-xs text-sm text-muted-foreground">
            Este telefone não está cadastrado ou o entregador está inativo.
          </p>
          <Button onClick={onLogout} className="mt-8 rounded-lg font-bold">
            Informar outro telefone
          </Button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell name={data?.delivererName} onLogout={onLogout} theme={theme} onToggleTheme={onToggleTheme}>
      {isLoading ? (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground shadow-subtle">
          <RefreshCw className="h-4 w-4 animate-spin text-primary" /> Sincronizando rotas...
        </div>
      ) : (
        <>
          {routes.length === 0 && (
            <RoutesOverview
              routes={routes}
              onRefresh={() => void refetch()}
              refreshing={isFetching}
              emptyTitle="Nenhuma rota ativa"
              emptyText="Aguarde o despacho"
            />
          )}
          {routes.length > 0 && (
            <RouteList
              routes={routes}
              onRefresh={() => void refetch()}
              refreshing={isFetching}
              onStart={(routeId) => start.mutate({ routeId })}
              startingRouteId={start.isPending ? start.variables?.routeId : undefined}
              onToggleDone={(id, done) => stopDone.mutate({ id, done })}
              onUpdatePayment={(id, method, installments) => updatePayment.mutate({ id, method, installments })}
            />
          )}
        </>
      )}
    </Shell>
  );
}

/* --------------------------- Acesso por link seguro --------------------------- */

function TokenRoutesView({
  routeId,
  token,
  theme,
  onToggleTheme,
}: {
  routeId: string;
  token: string;
  theme: RoutesTheme;
  onToggleTheme: () => void;
}) {
  const { data: allRoutes = [], isLoading, refetch, isFetching } = useRoutes(routeId, token);
  const { start, stopDone, updatePayment } = useRouteMutations({ routeId, token });

  const routes = useMemo(() => allRoutes.filter((r) => r.released && r.id === routeId), [allRoutes, routeId]);

  const hasExpired = useMemo(() => {
    const r = allRoutes.find((x) => x.id === routeId);
    if (!r?.expiresAt) return false;
    return new Date(r.expiresAt) < new Date();
  }, [allRoutes, routeId]);

  if (hasExpired) {
    return (
      <div className="relative grid min-h-screen place-items-center bg-secondary p-6 text-center text-foreground">
        <div className="absolute right-4 top-4 sm:right-6 sm:top-6">
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
        <div className="max-w-sm rounded-lg border border-border bg-card p-10 shadow-card">
          <ShieldAlert className="mx-auto h-12 w-12 text-rose-500/50" />
          <h1 className="mt-4 font-display text-xl">Link expirado</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Este link de acesso seguro não é mais válido. Peça um novo link ao administrador.
          </p>
          <Button asChild className="mt-6 w-full rounded-lg font-bold">
            <Link to="/">Voltar ao início</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <Shell theme={theme} onToggleTheme={onToggleTheme}>
      {isLoading ? (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-card p-6 text-sm text-muted-foreground shadow-subtle">
          <RefreshCw className="h-4 w-4 animate-spin text-primary" /> Sincronizando rotas...
        </div>
      ) : (
        <>
          {routes.length === 0 && (
            <RoutesOverview
              routes={routes}
              onRefresh={() => void refetch()}
              refreshing={isFetching}
              emptyTitle="Rota finalizada ou indisponível"
              emptyText="As entregas foram concluídas ou o acesso foi bloqueado"
            />
          )}
          {routes.length > 0 && (
            <RouteList
              routes={routes}
              onRefresh={() => void refetch()}
              refreshing={isFetching}
              onStart={(id) => start.mutate({ routeId: id, token })}
              startingRouteId={start.isPending ? routeId : undefined}
              onToggleDone={(id, done) => stopDone.mutate({ id, done })}
              onUpdatePayment={(id, method, installments) => updatePayment.mutate({ id, method, installments })}
            />
          )}
        </>
      )}
    </Shell>
  );
}
