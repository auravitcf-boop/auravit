import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import { CalendarDays, Lock, Truck, ShieldAlert, UserRound, RefreshCw } from "lucide-react";

import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { brl } from "@/utils/format";
import { useAuth } from "@/hooks/useAuth";
import { useMyDeliverer, useRoutes, useRouteMutations } from "@/hooks/useRoutes";
import { StopCard } from "@/components/routes/StopCard";


export const Route = createFileRoute("/rotas")({
  validateSearch: (search: Record<string, unknown>): { id?: string; token?: string; demo?: boolean } => ({
    id: (search.id as string) || undefined,
    token: (search.token as string) || undefined,
    demo: search.demo === true || search.demo === "true",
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
  const navigate = useNavigate();
  const { id: routeId, token: secureToken, demo: isDemo } = Route.useSearch();
  const { session, loading, isAdmin } = useAuth();
  const { data: me, isLoading: meLoading } = useMyDeliverer();
  const { data: allRoutes = [], isLoading } = useRoutes(routeId, secureToken);
  const { stopDone, updatePayment } = useRouteMutations();

  const routes = useMemo(() => {
    return allRoutes.filter((r) => {
      if (!r.released) return false;
      if (routeId) return r.id === routeId;
      return true; // RLS garante que só vêm as rotas do próprio entregador
    });
  }, [allRoutes, routeId]);

  const hasExpired = useMemo(() => {
    if (!routeId) return false;
    const r = allRoutes.find((x) => x.id === routeId);
    if (!r?.expiresAt) return false;
    return new Date(r.expiresAt) < new Date();
  }, [allRoutes, routeId]);

  // Acesso seguro para entregadores: se não houver ID+token na URL ou se não houver sessão, pede identificação.
  useEffect(() => {
    if (loading) return;
    const hasValidToken = !!(routeId && secureToken);
    if (!session && !hasValidToken && !isAdmin) {
      navigate({ to: "/auth", search: { mode: "deliverer" }, replace: true });
    }
  }, [loading, session, routeId, secureToken, isAdmin, navigate]);

  if (loading || meLoading) {
    return <div className="grid min-h-screen place-items-center text-sm text-muted-foreground">Carregando…</div>;
  }

  if (!session && !(routeId && secureToken)) return null;

  const isPublicView = !!(routeId && secureToken);

  if (routeId && hasExpired) {
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center">
        <div className="glass max-w-sm rounded-3xl p-10">
          <ShieldAlert className="mx-auto h-12 w-12 text-rose-500/50" />
          <h1 className="mt-4 font-display text-xl">Link expirado</h1>
          <p className="mt-2 text-sm text-muted-foreground">Este link de acesso seguro não é mais válido. Peça um novo link ao administrador.</p>
          <Button asChild variant="outline" className="mt-6 w-full"><Link to="/">Voltar ao início</Link></Button>
        </div>
      </div>
    );
  }



  return (
    <div className="min-h-screen rotas-shell admin-shell">
      <header className="border-b border-white/5 bg-[#111316]/80 backdrop-blur-xl sticky top-0 z-30">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <Link to="/" aria-label="Início"><Logo tagline={false} /></Link>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-[10px] font-bold text-white/20 uppercase tracking-widest">Entregador</span>
              <span className="text-xs font-medium text-white/80">{me?.name ?? (session?.user?.email || "Acesso via Link")}</span>
            </div>
            <div className="h-9 w-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <UserRound className="h-4 w-4" />
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto max-w-3xl px-4 py-10">
        <div className="mb-10">
          <p className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">Logística</p>
          <h1 className="font-display text-3xl font-bold text-white">Minhas rotas</h1>
          <p className="mt-2 text-sm text-white/40">
            Acompanhe e gerencie suas entregas do dia.
          </p>
        </div>

        {!me && !isPublicView && !isAdmin ? (
          <div className="surface rounded-3xl p-12 text-center border-dashed border-white/5">
            <div className="h-16 w-16 bg-white/[0.02] border border-white/5 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <Lock className="h-8 w-8 text-white/20" />
            </div>
            <h2 className="font-display text-xl font-bold text-white">Acesso Restrito</h2>
            <p className="mt-2 text-sm text-white/40 max-w-xs mx-auto">Sua conta ainda não possui um entregador vinculado. Solicite acesso ao administrador.</p>
            <Button asChild variant="outline" className="mt-8 rounded-xl bg-white/5 border-white/5 text-white/80"><Link to="/">Voltar ao início</Link></Button>
          </div>
        ) : isLoading ? (
          <div className="flex items-center gap-3 text-sm text-white/40 bg-white/[0.02] p-6 rounded-2xl border border-white/5">
            <RefreshCw className="h-4 w-4 animate-spin text-primary" />
            Sincronizando rotas...
          </div>
        ) : routes.length === 0 ? (
          <div className="surface rounded-3xl p-12 text-center border-dashed border-white/5">
            <div className="h-16 w-16 bg-white/[0.02] border border-white/5 rounded-2xl flex items-center justify-center mx-auto mb-6">
              <Truck className="h-8 w-8 text-white/20" />
            </div>
            <h2 className="font-display text-xl font-bold text-white">Nenhuma rota ativa</h2>
            <p className="mt-2 text-sm text-white/40 max-w-xs mx-auto">Não há rotas liberadas para você no momento. Aguarde o despacho.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {routes.map((r) => {
              const total = r.stops.reduce((s, x) => s + x.amount, 0);
              const doneCount = r.stops.filter((s) => s.done).length;
              
              // Sort stops: items that are NOT 'done' come first, then 'done' items.
              const sortedStops = [...r.stops].sort((a, b) => {
                if (a.done === b.done) return 0;
                return a.done ? 1 : -1;
              });

              return (
                <section key={r.id} className="surface rounded-3xl p-6 overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
                    <div className="space-y-2">
                      <h2 className="font-display text-xl font-bold text-white">{r.name}</h2>
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-white/20 uppercase tracking-widest bg-white/[0.03] px-2 py-1 rounded-lg">
                          <CalendarDays className="h-3 w-3" />
                          {new Date(`${r.routeDate}T12:00:00`).toLocaleDateString("pt-BR")}
                        </span>
                        <span className="text-[10px] font-bold text-primary uppercase tracking-widest">{doneCount}/{r.stops.length} concluídas</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold text-white/20 uppercase tracking-widest mb-1">Total da Rota</p>
                      <div className="font-display text-2xl font-bold tabular-nums text-white">{brl(total)}</div>
                    </div>
                  </div>

                  <div className="space-y-4">
                    {sortedStops.map((s) => {
                      // Find original index for display
                      const originalIndex = r.stops.findIndex(x => x.id === s.id);
                      
                      return (
                        <StopCard key={s.id} index={originalIndex} clientName={s.clientName} whatsapp={s.whatsapp}
                          address={s.address} amount={s.amount} paymentMethod={s.paymentMethod} 
                          installments={s.installments ?? undefined} 
                          paymentMethod2={s.paymentMethod2}
                          amount2={s.amount2}
                          installments2={s.installments2}
                          done={s.done}
                          onToggleDone={() => stopDone.mutate({ id: s.id, done: !s.done })}
                          onUpdatePayment={(method) => updatePayment.mutate({ 
                            id: s.id, method, 
                            installments: s.installments,
                            method2: s.paymentMethod2,
                            amount2: s.amount2,
                            installments2: s.installments2
                          })}
                          onUpdateInstallments={(n) => updatePayment.mutate({ 
                            id: s.id, method: (s.paymentMethod as any) || 'pix', 
                            installments: n,
                            method2: s.paymentMethod2,
                            amount2: s.amount2,
                            installments2: s.installments2
                          })}
                          onUpdateMultiPayment={(data) => updatePayment.mutate({
                            id: s.id,
                            method: (s.paymentMethod as any) || 'pix',
                            installments: s.installments,
                            method2: data.method2,
                            amount2: data.amount2,
                            installments2: data.installments2
                          })}
                        />
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
