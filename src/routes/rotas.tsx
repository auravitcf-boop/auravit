import { createFileRoute, Link, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  LockKeyhole,
  LogOut,
  Moon,
  Phone,
  Play,
  RefreshCw,
  ShieldAlert,
  Sun,
  Truck,
} from "lucide-react";

import { AccessShell } from "@/components/auth/AccessShell";
import { Logo } from "@/components/brand/Logo";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { maskPhone, previewImageMeta } from "@/utils/format";
import {
  useRoutes,
  useRouteMutations,
  useRoutesByPhone,
  usePhoneRouteMutations,
} from "@/hooks/useRoutes";
import { PixConfirmed, PixWatcher } from "@/components/routes/PixConfirmed";
import { RouteStopCard } from "@/components/routes/RouteStopCard";
import { getRouteLinkByCode, type DeliveryRoute } from "@/services/routes";
import type { PaymentMethod } from "@/types";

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
        content:
          "Área do entregador Auravit: veja as entregas liberadas da sua rota, valores a cobrar e contatos.",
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

  if (state === "ok" && link)
    return <RotasView routeId={link.id} secureToken={link.token ?? undefined} />;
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
          {state === "error"
            ? "Verifique sua conexão e tente novamente."
            : "Confira se o link foi copiado inteiro."}
        </p>
        {state === "error" ? (
          <Button
            className="mt-6 h-12 w-full rounded-full font-semibold"
            onClick={() => setAttempt((a) => a + 1)}
          >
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
    return (
      <TokenRoutesView
        routeId={routeId}
        token={secureToken}
        theme={theme}
        onToggleTheme={toggleTheme}
      />
    );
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

/* ------------------------------- Tela ------------------------------- */

function HeaderButton({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      title={label}
      className="grid h-11 w-11 place-items-center rounded-full text-primary-foreground transition hover:bg-white/15"
    >
      {children}
    </button>
  );
}

function ThemeIcon({ theme }: { theme: RoutesTheme }) {
  return theme === "light" ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />;
}
const themeLabel = (theme: RoutesTheme) =>
  theme === "light" ? "Usar tema escuro" : "Usar tema claro";

function Shell({
  title = "Minhas rotas",
  subtitle,
  progress,
  onRefresh,
  refreshing,
  onLogout,
  theme,
  onToggleTheme,
  children,
}: {
  title?: string;
  subtitle?: string | null;
  /** Parte da rota já entregue, de 0 a 1 (sem valor = sem barra). */
  progress?: number;
  onRefresh?: () => void;
  refreshing?: boolean;
  onLogout?: () => void;
  theme: RoutesTheme;
  onToggleTheme: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-background pb-10 font-sans text-foreground">
      <header className="hero-blue rounded-b-[28px] pb-20 pt-2.5">
        <div className="mx-auto max-w-[1060px] px-4">
          <div className="flex items-center justify-between">
            <Link to="/" aria-label="Auravit, ir para a loja">
              <Logo size={38} onBlue className="text-lg" />
            </Link>
            <div className="flex items-center gap-1">
              {onRefresh && (
                <HeaderButton label="Atualizar" onClick={onRefresh} disabled={refreshing}>
                  <RefreshCw className={cn("h-5 w-5", refreshing && "animate-spin")} />
                </HeaderButton>
              )}
              <HeaderButton label={themeLabel(theme)} onClick={onToggleTheme}>
                <ThemeIcon theme={theme} />
              </HeaderButton>
              {onLogout && (
                <HeaderButton label="Sair" onClick={onLogout}>
                  <LogOut className="h-5 w-5" />
                </HeaderButton>
              )}
            </div>
          </div>
          <h1 className="mt-3.5 font-display text-[26px] font-extrabold leading-tight tracking-tight sm:text-[32px]">
            {title}
          </h1>
          {subtitle && <p className="text-[15px] text-primary-foreground/85">{subtitle}</p>}
          {progress !== undefined && (
            <div
              role="progressbar"
              aria-label="Entregas feitas"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              className="mt-3.5 h-[7px] overflow-hidden rounded-full bg-white/25"
            >
              <div
                className="h-full rounded-full bg-white transition-all"
                style={{ width: `${progress * 100}%` }}
              />
            </div>
          )}
        </div>
      </header>
      <main className="mx-auto -mt-14 max-w-[1060px] px-4">{children}</main>
    </div>
  );
}

function Notice({
  icon,
  title,
  text,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  text: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="card-float flex flex-col items-center px-6 py-9 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-full bg-primary/10 text-primary">
        {icon}
      </span>
      <h2 className="mt-3 font-display text-xl font-extrabold tracking-tight">{title}</h2>
      <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-muted-foreground">{text}</p>
      {children && <div className="mt-5 w-full max-w-[300px]">{children}</div>}
    </div>
  );
}

/** "Hoje, 23 de dezembro" ou "24 de dezembro". */
function routeDay(date: string) {
  const day = new Date(`${date}T12:00:00`).toLocaleDateString("pt-BR", {
    day: "numeric",
    month: "long",
  });
  return date === new Date().toLocaleDateString("en-CA") ? `Hoje, ${day}` : day;
}

function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: T;
  options: { id: T; name: string }[];
  onChange: (id: T) => void;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn("flex rounded-full bg-card p-[5px] shadow-[var(--shadow-soft)]", className)}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onChange(o.id)}
          className={cn(
            "h-11 min-w-0 flex-1 truncate rounded-full px-4 text-[15px] font-bold transition",
            value === o.id
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground",
          )}
        >
          {o.name}
        </button>
      ))}
    </div>
  );
}

/** Rotas do entregador (por telefone ou por link): uma rota por vez, com "Faltam" e "Entregues". */
function RoutesScreen({
  routes,
  loading,
  emptyTitle,
  emptyText,
  onRefresh,
  refreshing,
  onLogout,
  theme,
  onToggleTheme,
  onStart,
  startingRouteId,
  onToggleDone,
  onUpdatePayment,
}: {
  routes: DeliveryRoute[];
  loading: boolean;
  emptyTitle: string;
  emptyText: string;
  onRefresh: () => void;
  refreshing: boolean;
  onLogout?: () => void;
  theme: RoutesTheme;
  onToggleTheme: () => void;
  onStart: (routeId: string) => void;
  startingRouteId?: string;
  onToggleDone: (stopId: string, done: boolean) => Promise<unknown>;
  onUpdatePayment: (stopId: string, method: PaymentMethod, installments: number | null) => void;
}) {
  const [picked, setPicked] = useState<string | null>(null);
  const [tab, setTab] = useState<"faltam" | "entregues">("faltam");
  /** Entregas com Pix confirmado agora: não voltam a mostrar "Cobrar" ao trocar de aba. */
  const [pixPaid, setPixPaid] = useState<string[]>([]);
  /** Entregas com QR Code já mostrado: o Pix continua sendo conferido com a janela fechada. */
  const [waiting, setWaiting] = useState<string[]>([]);
  const [qrOpen, setQrOpen] = useState<string | null>(null);
  /** Avisos de Pix confirmado, na ordem em que caíram (o primeiro ocupa a tela). */
  const [confirmed, setConfirmed] = useState<
    { id: string; name: string; amount: number; saving: "saving" | "saved" | "failed" }[]
  >([]);
  const handled = useRef(new Set<string>());

  const toggleDone = (id: string, done: boolean) => {
    if (done) setWaiting((ids) => ids.filter((x) => x !== id));
    return onToggleDone(id, done).catch(() => {
      toast.error(
        done
          ? "Não deu para marcar a entrega. Tente de novo."
          : "Não deu para desfazer. Tente de novo.",
      );
    });
  };
  const saveConfirmed = (id: string) => {
    const mark = (saving: "saving" | "saved" | "failed") =>
      setConfirmed((list) => list.map((c) => (c.id === id ? { ...c, saving } : c)));
    mark("saving");
    onToggleDone(id, true).then(
      () => mark("saved"),
      () => mark("failed"),
    );
  };
  /** O Pix caiu: avisa o motoboy e já marca a entrega como feita (uma vez só por entrega). */
  const pixArrived = (id: string) => {
    setWaiting((ids) => ids.filter((x) => x !== id));
    setQrOpen(null);
    setPixPaid((ids) => (ids.includes(id) ? ids : [...ids, id]));
    const stop = routes.flatMap((r) => r.stops).find((s) => s.id === id);
    if (!stop || stop.done || handled.current.has(id)) return;
    handled.current.add(id);
    setConfirmed((list) => [
      ...list,
      { id, name: stop.clientName || "Cliente", amount: stop.amount, saving: "saving" },
    ]);
    saveConfirmed(id);
  };
  const closeConfirmed = () => {
    setConfirmed((list) => list.slice(1));
    setTab("faltam");
    window.scrollTo({ top: 0 });
  };
  const notice = confirmed[0];
  const noticeRoute = notice && routes.find((r) => r.stops.some((s) => s.id === notice.id));
  const pixLayer = (
    <>
      {waiting
        .filter((id) => id !== qrOpen)
        .map((id) => (
          <PixWatcher key={id} stopId={id} onPaid={() => pixArrived(id)} />
        ))}
      {notice && (
        <PixConfirmed
          key={notice.id}
          name={notice.name}
          amount={notice.amount}
          saving={notice.saving}
          next={
            noticeRoute?.stops.find((s) => !s.done && s.id !== notice.id)?.clientName || undefined
          }
          onContinue={closeConfirmed}
          onRetry={() => saveConfirmed(notice.id)}
          onUndo={() => {
            void toggleDone(notice.id, false);
            closeConfirmed();
          }}
        />
      )}
    </>
  );
  const shell = { onRefresh, refreshing, onLogout, theme, onToggleTheme };
  const route = routes.find((r) => r.id === picked) ?? routes[0];

  if (loading || !route)
    return (
      <Shell {...shell}>
        {loading ? (
          <div className="card-float flex items-center gap-3 p-6 text-sm text-muted-foreground">
            <RefreshCw className="h-4 w-4 animate-spin text-primary" /> Carregando suas rotas…
          </div>
        ) : (
          <Notice icon={<Truck className="h-6 w-6" />} title={emptyTitle} text={emptyText} />
        )}
        {pixLayer}
      </Shell>
    );

  const started = Boolean(route.startedAt);
  const stops = route.stops.map((stop, i) => ({ stop, number: i + 1 }));
  const left = stops.filter((s) => !s.stop.done);
  const delivered = stops.filter((s) => s.stop.done);

  return (
    <Shell
      {...shell}
      title={route.name}
      subtitle={route.routeDate ? routeDay(route.routeDate) : null}
      progress={started && stops.length ? delivered.length / stops.length : undefined}
    >
      {pixLayer}
      {routes.length > 1 && (
        <Segmented
          label="Escolher a rota"
          value={route.id}
          options={routes.map((r) => ({ id: r.id, name: r.name }))}
          onChange={(id) => {
            setPicked(id);
            setTab("faltam");
          }}
          className="mb-3 overflow-x-auto [&>button]:min-w-[120px]"
        />
      )}
      {!started ? (
        <Notice
          icon={<LockKeyhole className="h-6 w-6" />}
          title="Entregas bloqueadas"
          text="Inicie a rota para ver endereços, contatos e valores."
        >
          <Button
            type="button"
            onClick={() => onStart(route.id)}
            disabled={startingRouteId === route.id}
            className="h-12 w-full rounded-full text-[15px] font-extrabold shadow-none"
          >
            {startingRouteId === route.id ? (
              <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <Play className="mr-2 h-4 w-4" />
            )}
            {startingRouteId === route.id ? "Iniciando…" : "Iniciar rota"}
          </Button>
        </Notice>
      ) : (
        <>
          <Segmented
            label="Ver entregas"
            value={tab}
            options={[
              { id: "faltam", name: "Faltam" },
              { id: "entregues", name: "Entregues" },
            ]}
            onChange={setTab}
            className="mb-3.5 sm:max-w-[380px]"
          />
          {tab === "faltam" ? (
            left.length ? (
              <div className="grid items-start gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
                {left.map(({ stop, number }) => (
                  <RouteStopCard
                    key={stop.id}
                    stop={stop}
                    number={number}
                    pixPaid={pixPaid.includes(stop.id)}
                    onPixPaid={() => pixArrived(stop.id)}
                    onQr={(state) => {
                      setQrOpen(state === "open" ? stop.id : null);
                      setWaiting((ids) =>
                        state === "cancelled"
                          ? ids.filter((x) => x !== stop.id)
                          : [...new Set([...ids, stop.id])],
                      );
                    }}
                    onDone={() => void toggleDone(stop.id, true)}
                    onUpdatePayment={(method, n) => onUpdatePayment(stop.id, method, n)}
                  />
                ))}
              </div>
            ) : (
              <Notice
                icon={<Check className="h-6 w-6" />}
                title={stops.length ? "Rota concluída" : "Nenhuma entrega"}
                text={
                  stops.length
                    ? "Todas as entregas foram feitas."
                    : "Esta rota ainda não tem entregas."
                }
              />
            )
          ) : delivered.length ? (
            <ul className="card-float divide-y divide-border px-4 sm:px-6">
              {delivered.map(({ stop }) => (
                <li key={stop.id} className="flex items-center gap-3 py-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-emerald-600 text-white">
                    <Check className="h-5 w-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[15px] font-extrabold">
                      {stop.clientName || "Cliente"}
                    </p>
                    <p className="text-[13px] text-muted-foreground">Entregue</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void toggleDone(stop.id, false)}
                    className="h-11 px-2 text-sm font-bold text-primary"
                  >
                    Desfazer
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <Notice
              icon={<Truck className="h-6 w-6" />}
              title="Nenhuma entrega feita"
              text="As entregas concluídas aparecem aqui."
            />
          )}
        </>
      )}
    </Shell>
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
    <AccessShell
      title="Área do entregador"
      text="Suas entregas do dia em um só lugar."
      action={
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={onToggleTheme}
          aria-label={themeLabel(theme)}
          title={themeLabel(theme)}
          className="h-11 w-11 rounded-full text-muted-foreground"
        >
          <ThemeIcon theme={theme} />
        </Button>
      }
    >
      <form onSubmit={submit}>
        <h1 className="pr-12 font-display text-2xl font-extrabold tracking-tight">
          Entrar com telefone
        </h1>
        <p className="mb-6 mt-1.5 text-sm text-muted-foreground">
          Use o número cadastrado como entregador.
        </p>
        <label htmlFor="route-phone" className="mb-2 block text-[13.5px] font-bold">
          Telefone
        </label>
        <div className="relative">
          <Phone className="pointer-events-none absolute left-5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input
            id="route-phone"
            value={value}
            onChange={(e) => setValue(maskPhone(e.target.value))}
            inputMode="tel"
            autoComplete="tel"
            placeholder="(22) 99999-9999"
            autoFocus
            className="h-[52px] rounded-full border-border bg-card pl-[52px] pr-5 text-base shadow-none"
          />
        </div>
        {error && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2.5 rounded-[16px] border border-destructive/25 bg-destructive/10 p-3 text-[13px] font-medium text-destructive"
          >
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}
        <Button
          type="submit"
          disabled={loading || !isValid}
          className="mt-5 h-[52px] w-full rounded-full text-[15px] font-extrabold shadow-none"
        >
          {loading ? "Verificando rotas…" : "Ver minhas rotas"}
          {!loading && <ArrowRight className="ml-2 h-[18px] w-[18px]" />}
        </Button>
        <p className="mt-4 text-center text-[13px] text-muted-foreground">
          Número não entrou? Fale com a Auravit.
        </p>
      </form>
    </AccessShell>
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
        <Notice
          icon={<ShieldAlert className="h-6 w-6" />}
          title="Acesso não autorizado"
          text="Este telefone não está cadastrado ou o entregador está inativo."
        >
          <Button
            onClick={onLogout}
            className="h-12 w-full rounded-full font-extrabold shadow-none"
          >
            Informar outro telefone
          </Button>
        </Notice>
      </Shell>
    );
  }

  return (
    <RoutesScreen
      routes={routes}
      loading={isLoading}
      emptyTitle="Nenhuma rota ativa"
      emptyText="Quando sua rota for liberada, ela aparece aqui."
      onRefresh={() => void refetch()}
      refreshing={isFetching}
      onLogout={onLogout}
      theme={theme}
      onToggleTheme={onToggleTheme}
      onStart={(routeId) => start.mutate({ routeId })}
      startingRouteId={start.isPending ? start.variables?.routeId : undefined}
      onToggleDone={(id, done) => stopDone.mutateAsync({ id, done })}
      onUpdatePayment={(id, method, installments) =>
        updatePayment.mutate({ id, method, installments })
      }
    />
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

  const routes = useMemo(
    () => allRoutes.filter((r) => r.released && r.id === routeId),
    [allRoutes, routeId],
  );

  const hasExpired = useMemo(() => {
    const r = allRoutes.find((x) => x.id === routeId);
    if (!r?.expiresAt) return false;
    return new Date(r.expiresAt) < new Date();
  }, [allRoutes, routeId]);

  if (hasExpired) {
    return (
      <Shell theme={theme} onToggleTheme={onToggleTheme}>
        <Notice
          icon={<ShieldAlert className="h-6 w-6" />}
          title="Link expirado"
          text="Este link não vale mais. Peça um novo à Auravit."
        >
          <Button asChild className="h-12 w-full rounded-full font-extrabold shadow-none">
            <Link to="/">Voltar ao início</Link>
          </Button>
        </Notice>
      </Shell>
    );
  }

  return (
    <RoutesScreen
      routes={routes}
      loading={isLoading}
      emptyTitle="Rota finalizada ou indisponível"
      emptyText="As entregas foram concluídas ou o acesso foi bloqueado."
      onRefresh={() => void refetch()}
      refreshing={isFetching}
      theme={theme}
      onToggleTheme={onToggleTheme}
      onStart={(id) => start.mutate({ routeId: id, token })}
      startingRouteId={start.isPending ? routeId : undefined}
      onToggleDone={(id, done) => stopDone.mutateAsync({ id, done })}
      onUpdatePayment={(id, method, installments) =>
        updatePayment.mutate({ id, method, installments })
      }
    />
  );
}
