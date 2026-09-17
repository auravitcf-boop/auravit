import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { CalendarDays, Truck, ShieldAlert, UserRound, RefreshCw, Phone, LogOut, ArrowRight, Play, CircleCheck, LockKeyhole } from "lucide-react";

import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { brl, maskPhone } from "@/utils/format";
import { useRoutes, useRouteMutations, useRoutesByPhone, usePhoneRouteMutations } from "@/hooks/useRoutes";
import { StopCard } from "@/components/routes/StopCard";
import type { DeliveryRoute } from "@/services/routes";

const PHONE_KEY = "auravit:deliverer-phone";

export const Route = createFileRoute("/rotas")({
  validateSearch: (search: Record<string, unknown>): { id?: string; token?: string } => ({
    id: (search.id as string) || undefined,
    token: (search.token as string) || undefined,
  }),
  head: () => ({
    meta: [
      { title: "Minhas rotas de entrega | Auravit" },
      { name: "description", content: "Área do entregador Auravit: veja as entregas liberadas da sua rota, valores a cobrar e contatos." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Minhas rotas — Auravit" },
      { property: "og:description", content: "Área do entregador Auravit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: RotasPage,
});

function RotasPage() {
  const { id: routeId, token: secureToken } = Route.useSearch();
  const isTokenView = !!(routeId && secureToken);

  const [phone, setPhone] = useState<string | undefined>(undefined);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem(PHONE_KEY);
    if (saved) setPhone(saved);
    setReady(true);
  }, []);

  if (isTokenView) return <TokenRoutesView routeId={routeId!} token={secureToken!} />;
  if (!ready) return <div className="grid min-h-screen place-items-center bg-[#0f1113] text-sm text-[#8d99a6]">Carregando…</div>;
  if (!phone) {
    return (
      <PhoneGate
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
      onLogout={() => {
        window.localStorage.removeItem(PHONE_KEY);
        setPhone(undefined);
      }}
    />
  );
}

/* ------------------------------- Shell ------------------------------- */

function Shell({ name, onLogout, children }: { name?: string; onLogout?: () => void; children: React.ReactNode }) {
  return (
    <div className="min-h-screen admin-shell bg-[#0f1113] font-sans text-[#f5f7f8]">
      <header className="sticky top-0 z-30 border-b border-[#292e33] bg-[#0f1113]/80 px-6 py-4 backdrop-blur-md">
        <div className="container mx-auto flex max-w-5xl items-center justify-between">
          <Link to="/" aria-label="Início" className="transition-opacity hover:opacity-80"><Logo tagline={false} /></Link>
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#8d99a6]/40">Entregador</p>
              <p className="text-xs font-bold text-[#f5f7f8]">{name ?? "Acesso via Link"}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#292e33] bg-[#171a1d] shadow-sm">
              <UserRound className="h-5 w-5 text-[#8d99a6]/60" />
            </div>
            {onLogout && (
              <button
                type="button"
                onClick={onLogout}
                aria-label="Sair"
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#292e33] bg-[#171a1d] text-[#8d99a6] transition-colors hover:text-[#f5f7f8]"
              >
                <LogOut className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="container mx-auto max-w-3xl px-4 py-8 sm:px-6 sm:py-16">
        <div className="mb-8 space-y-2 sm:mb-12">
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#0870C9]">Logística & Entregas</p>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#f5f7f8] sm:text-4xl">Minhas rotas</h1>
          <p className="text-sm leading-relaxed text-[#8d99a6]">
            Acompanhe suas entregas, detalhes de cobrança e contatos dos clientes em tempo real.
          </p>
        </div>
        {children}
      </main>
    </div>
  );
}

function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="surface rounded-2xl border-dashed border-[#292e33] bg-[#171a1d] p-6 text-center sm:p-12">
      <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-xl border border-[#292e33] bg-[#202428]">
        <Truck className="h-8 w-8 text-[#8d99a6]/30" />
      </div>
      <h2 className="font-display text-xl font-bold text-[#f5f7f8]">{title}</h2>
      <p className="mx-auto mt-2 max-w-xs text-sm text-[#8d99a6]">{description}</p>
    </div>
  );
}

function RouteList({
  routes,
  onStart,
  startingRouteId,
  onToggleDone,
  onUpdatePayment,
}: {
  routes: DeliveryRoute[];
  onStart: (routeId: string) => void;
  startingRouteId?: string;
  onToggleDone: (stopId: string, done: boolean) => void;
  onUpdatePayment: (stopId: string, method: any, installments?: number | null) => void;
}) {
  return (
    <div className="space-y-8">
      {routes.map((r) => {
        const started = Boolean(r.startedAt);
        const total = r.stops.reduce((s, x) => s + x.amount, 0);
        const doneCount = r.stops.filter((s) => s.done).length;
        return (
          <section key={r.id} className="animate-in fade-in slide-in-from-bottom-4 overflow-hidden rounded-2xl border border-[#292e33] bg-[#171a1d] shadow-2xl duration-500">
            <div className="border-b border-[#292e33] bg-[#202428]/20 p-5 sm:p-8">
              <div className="flex flex-col gap-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between sm:gap-6">
                <div className="space-y-3">
                  <h2 className="font-display text-xl font-bold tracking-tight text-[#f5f7f8] sm:text-2xl">{r.name}</h2>
                  <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                    <span className="inline-flex items-center gap-2 rounded-lg border border-[#292e33] bg-[#171a1d] px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-[#8d99a6]">
                      <CalendarDays className="h-3.5 w-3.5 text-[#0870C9]" />
                      {new Date(`${r.routeDate}T12:00:00`).toLocaleDateString("pt-BR")}
                    </span>
                    <span className={started ? "rounded-lg bg-[#36d98b]/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-[#36d98b] ring-1 ring-[#36d98b]/20" : "rounded-lg bg-[#f5b942]/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-[#f5b942] ring-1 ring-[#f5b942]/20"}>
                      {started ? `${doneCount}/${r.stops.length} concluídas` : "Aguardando início"}
                    </span>
                  </div>
                <div className="mt-5 border-t border-[#292e33] pt-5">
                  {started ? (
                    <div className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#36d98b]/20 bg-[#36d98b]/10 px-4 text-xs font-bold text-[#36d98b]">
                      <CircleCheck className="h-4 w-4" /> Rota em andamento
                    </div>
                  ) : (
                    <Button
                      type="button"
                      onClick={() => onStart(r.id)}
                      disabled={startingRouteId === r.id}
                      className="h-11 rounded-xl bg-[#0870C9] px-6 font-bold text-white hover:bg-[#0870C9]/90"
                    >
                      {startingRouteId === r.id ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4" />}
                      {startingRouteId === r.id ? "Iniciando…" : "Iniciar rota"}
                    </Button>
                  )}
                </div>
                </div>
                {started && (
                  <div className="sm:text-right">
                    <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8d99a6]/40">Total a Cobrar</p>
                    <div className="num font-display text-2xl font-bold text-[#f5f7f8] sm:text-3xl">{brl(total)}</div>
                  </div>
                )}
              </div>
            </div>

            {started ? (
              <div className="space-y-px bg-[#292e33]/10 p-3 sm:p-8">
                {[...r.stops]
                .sort((a, b) => (a.done === b.done ? 0 : a.done ? 1 : -1))
                .map((s, i) => (
                  <StopCard
                    key={s.id}
                    index={i}
                    clientName={s.clientName}
                    whatsapp={s.whatsapp}
                    address={s.address}
                    amount={s.amount}
                    paymentMethod={s.paymentMethod}
                    installments={s.installments ?? undefined}
                    done={s.done}
                    onToggleDone={() => onToggleDone(s.id, !s.done)}
                    onUpdatePayment={(method) => onUpdatePayment(s.id, method, s.installments)}
                    onUpdateInstallments={(n) => onUpdatePayment(s.id, (s.paymentMethod as any) || "pix", n)}
                  />
                  ))}
              </div>
            ) : (
              <div className="flex flex-col items-center border-t border-[#292e33] bg-[#121518] px-6 py-10 text-center sm:py-14">
                <div className="grid h-14 w-14 place-items-center rounded-xl border border-[#f5b942]/20 bg-[#f5b942]/10 text-[#f5b942]">
                  <LockKeyhole className="h-6 w-6" />
                </div>
                <h3 className="mt-4 font-display text-base font-bold text-[#f5f7f8]">Entregas bloqueadas</h3>
                <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#8d99a6]">Inicie a rota para liberar os endereços, contatos, valores e ações das entregas.</p>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

/* --------------------------- Acesso por telefone --------------------------- */

function PhoneGate({ onSuccess }: { onSuccess: (phone: string) => void }) {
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
    <div className="admin-shell relative grid min-h-screen place-items-center overflow-hidden bg-[#0a0c0e] px-6 font-sans text-[#f5f7f8]">
      {/* Glows decorativos */}
      <div className="pointer-events-none absolute -left-32 top-0 h-96 w-96 rounded-full bg-[#0870C9]/10 blur-[120px]" />
      <div className="pointer-events-none absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-[#0870C9]/8 blur-[120px]" />
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0870C9]/5 blur-[140px]" />

      <div className="relative z-10 w-full max-w-md">



        <form
          onSubmit={submit}
          className="relative overflow-hidden rounded-3xl border border-[#292e33]/80 bg-[#14171a]/80 p-8 shadow-2xl backdrop-blur-xl sm:p-10"
        >
          {/* Borda brilhante superior */}
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#0870C9]/40 to-transparent" />

          <div className="flex flex-col items-center text-center">
            {/* Avatar/ícone com glow */}
            <div className="relative mb-6">
              <div className="absolute inset-0 rounded-2xl bg-[#0870C9]/20 blur-xl" />
              <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-[#0870C9]/30 bg-gradient-to-br from-[#0870C9]/20 to-[#0870C9]/5 shadow-lg shadow-[#0870C9]/10">
                <Truck className="h-9 w-9 text-[#0870C9]" />
              </div>
            </div>

            <p className="text-[10px] font-bold uppercase tracking-[0.25em] text-[#0870C9]">Área do Entregador</p>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#f5f7f8] sm:text-3xl">
              Acesso às rotas
            </h1>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[#8d99a6]">
              Digite o número de telefone cadastrado para visualizar suas entregas do dia.
            </p>
          </div>

          <div className="mt-8 space-y-4">
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-4 flex items-center">
                <Phone className="h-4 w-4 text-[#8d99a6]/50" />
              </div>
              <Input
                value={value}
                onChange={(e) => setValue(maskPhone(e.target.value))}
                inputMode="numeric"
                placeholder="(22) 99999-9999"
                autoFocus
                className="h-14 w-full rounded-xl border-[#292e33] bg-[#0f1113]/80 pl-11 pr-4 text-left text-base text-[#f5f7f8] placeholder:text-[#8d99a6]/40 focus:border-[#0870C9]/50 focus:ring-1 focus:ring-[#0870C9]/20"
              />
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/20 bg-rose-500/10 p-3 text-xs font-medium text-rose-300">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button
              type="submit"
              disabled={loading || !isValid}
              className="group relative h-14 w-full overflow-hidden rounded-xl bg-[#0870C9] font-bold text-white shadow-lg shadow-[#0870C9]/20 transition-all hover:bg-[#0870C9]/90 hover:shadow-[#0870C9]/30 disabled:opacity-50 disabled:shadow-none"
            >
              <span className="relative z-10 flex items-center justify-center gap-2">
                {loading ? "Verificando rotas…" : "Acessar minhas rotas"}
                {!loading && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
              </span>
            </Button>
          </div>

          <p className="mt-6 text-center text-[11px] leading-relaxed text-[#8d99a6]/50">
            Problemas com o acesso? Entre em contato com o administrador da Auravit.
          </p>
        </form>

        <p className="mt-8 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-[#8d99a6]/30">
          Acesso exclusivo para entregadores autorizados
        </p>
      </div>
    </div>
  );
}

function PhoneRoutesView({ phone, onLogout }: { phone: string; onLogout: () => void }) {
  const { data, isLoading, isError } = useRoutesByPhone(phone);
  const { start, stopDone, updatePayment } = usePhoneRouteMutations(phone);

  const routes = data?.routes ?? [];

  if (isError) {
    return (
      <Shell onLogout={onLogout}>
        <div className="rounded-2xl border border-[#292e33] bg-[#171a1d] p-12 text-center">
          <ShieldAlert className="mx-auto h-12 w-12 text-rose-500/50" />
          <h2 className="mt-4 font-display text-xl font-bold">Acesso não autorizado</h2>
          <p className="mx-auto mt-2 max-w-xs text-sm text-[#8d99a6]">Este telefone não está cadastrado ou o entregador está inativo.</p>
          <Button onClick={onLogout} className="mt-8 rounded-xl bg-[#0870C9] font-bold text-white hover:opacity-90">Informar outro telefone</Button>
        </div>
      </Shell>
    );
  }

  return (
    <Shell name={data?.delivererName} onLogout={onLogout}>
      {isLoading ? (
        <div className="flex items-center gap-3 rounded-2xl border border-[#292e33] bg-[#171a1d] p-6 text-sm text-[#8d99a6]">
          <RefreshCw className="h-4 w-4 animate-spin text-[#0870C9]" /> Sincronizando rotas...
        </div>
      ) : routes.length === 0 ? (
        <EmptyState title="Nenhuma rota ativa" description="Não há rotas liberadas para você no momento. Aguarde o despacho." />
      ) : (
        <RouteList
          routes={routes}
          onStart={(routeId) => start.mutate({ routeId })}
          startingRouteId={start.isPending ? start.variables?.routeId : undefined}
          onToggleDone={(id, done) => stopDone.mutate({ id, done })}
          onUpdatePayment={(id, method, installments) => updatePayment.mutate({ id, method, installments })}
        />
      )}
    </Shell>
  );
}

/* --------------------------- Acesso por link seguro --------------------------- */

function TokenRoutesView({ routeId, token }: { routeId: string; token: string }) {
  const { data: allRoutes = [], isLoading } = useRoutes(routeId, token);
  const { start, stopDone, updatePayment } = useRouteMutations({ routeId, token });

  const routes = useMemo(() => allRoutes.filter((r) => r.released && r.id === routeId), [allRoutes, routeId]);

  const hasExpired = useMemo(() => {
    const r = allRoutes.find((x) => x.id === routeId);
    if (!r?.expiresAt) return false;
    return new Date(r.expiresAt) < new Date();
  }, [allRoutes, routeId]);

  if (hasExpired) {
    return (
      <div className="admin-shell grid min-h-screen place-items-center bg-[#0f1113] p-6 text-center text-[#f5f7f8]">
        <div className="max-w-sm rounded-2xl border border-[#292e33] bg-[#171a1d] p-10 shadow-2xl">
          <ShieldAlert className="mx-auto h-12 w-12 text-rose-500/50" />
          <h1 className="mt-4 font-display text-xl">Link expirado</h1>
          <p className="mt-2 text-sm text-[#8d99a6]">Este link de acesso seguro não é mais válido. Peça um novo link ao administrador.</p>
          <Button asChild className="mt-6 w-full rounded-xl bg-[#0870C9] font-bold text-white hover:opacity-90"><Link to="/">Voltar ao início</Link></Button>
        </div>
      </div>
    );
  }

  return (
    <Shell>
      {isLoading ? (
        <div className="flex items-center gap-3 rounded-2xl border border-[#292e33] bg-[#171a1d] p-6 text-sm text-[#8d99a6]">
          <RefreshCw className="h-4 w-4 animate-spin text-[#0870C9]" /> Sincronizando rotas...
        </div>
      ) : routes.length === 0 ? (
        <EmptyState title="Rota finalizada ou indisponível" description="Todas as entregas desta rota foram concluídas ou o acesso foi bloqueado pelo administrador." />
      ) : (
        <RouteList
          routes={routes}
          onStart={(id) => start.mutate({ routeId: id, token })}
          startingRouteId={start.isPending ? routeId : undefined}
          onToggleDone={(id, done) => stopDone.mutate({ id, done })}
          onUpdatePayment={(id, method, installments) => updatePayment.mutate({ id, method, installments })}
        />
      )}
    </Shell>
  );
}
