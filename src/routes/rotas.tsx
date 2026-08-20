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
  const { stopDone, updatePayment } = useRouteMutations({ routeId, token: secureToken });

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
      navigate({ to: "/auth", search: { mode: "login" }, replace: true });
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
        <div className="bg-card border border-border max-w-sm rounded-lg p-10 shadow-2xl">
          <ShieldAlert className="mx-auto h-12 w-12 text-rose-500/50" />
          <h1 className="mt-4 font-display text-xl">Link expirado</h1>
          <p className="mt-2 text-sm text-muted-foreground">Este link de acesso seguro não é mais válido. Peça um novo link ao administrador.</p>
          <Button asChild variant="outline" className="mt-6 w-full rounded-md bg-primary text-primary-foreground hover:opacity-90 border-0 font-bold transition-all"><Link to="/">Voltar ao início</Link></Button>
        </div>
      </div>
    );
  }



  return (
    <div className="min-h-screen admin-shell bg-[#0f1113] font-sans text-[#f5f7f8]">
      <header className="sticky top-0 z-30 border-b border-[#292e33] bg-[#0f1113]/80 px-6 py-4 backdrop-blur-md">
        <div className="container mx-auto flex max-w-5xl items-center justify-between">
          <Link to="/" aria-label="Início" className="transition-opacity hover:opacity-80"><Logo tagline={false} /></Link>
          <div className="flex items-center gap-4">
            <div className="hidden text-right sm:block">
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-[#8d99a6]/40">Entregador</p>
              <p className="text-xs font-bold text-[#f5f7f8]">{me?.name ?? (session?.user?.email || "Acesso via Link")}</p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#292e33] bg-[#171a1d] shadow-sm">
              <UserRound className="h-5 w-5 text-[#8d99a6]/60" />
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto max-w-3xl px-6 py-10 sm:py-16">
        <div className="mb-12 space-y-2">
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#0870C9]">Logística & Entregas</p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#f5f7f8] sm:text-4xl">Minhas rotas</h1>
          <p className="text-sm leading-relaxed text-[#8d99a6]">
            Acompanhe suas entregas, detalhes de cobrança e contatos dos clientes em tempo real.
          </p>
        </div>

        {!me && !isPublicView && !isAdmin ? (
          <div className="surface rounded-2xl p-12 text-center border-dashed border-[#292e33] bg-[#171a1d]">
            <div className="h-16 w-16 bg-[#202428] border border-[#292e33] rounded-xl flex items-center justify-center mx-auto mb-6">
              <Lock className="h-8 w-8 text-[#8d99a6]/30" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#f5f7f8]">Acesso Restrito</h2>
            <p className="mt-2 text-sm text-[#8d99a6] max-w-xs mx-auto">Sua conta ainda não possui um entregador vinculado. Solicite acesso ao administrador.</p>
            <Button asChild className="mt-8 rounded-xl bg-[#202428] border border-[#292e33] text-[#f5f7f8] hover:bg-[#0870C9] hover:text-white transition-all"><Link to="/">Voltar ao início</Link></Button>
          </div>
        ) : isLoading ? (
          <div className="flex items-center gap-3 text-sm text-[#8d99a6] bg-[#171a1d] p-6 rounded-2xl border border-[#292e33]">
            <RefreshCw className="h-4 w-4 animate-spin text-[#0870C9]" />
            Sincronizando rotas...
          </div>
        ) : routes.length === 0 ? (
          <div className="surface rounded-2xl p-12 text-center border-dashed border-[#292e33] bg-[#171a1d]">
            <div className="h-16 w-16 bg-[#202428] border border-[#292e33] rounded-xl flex items-center justify-center mx-auto mb-6">
              <Truck className="h-8 w-8 text-[#8d99a6]/30" />
            </div>
            <h2 className="font-display text-xl font-bold text-[#f5f7f8]">Nenhuma rota ativa</h2>
            <p className="mt-2 text-sm text-[#8d99a6] max-w-xs mx-auto">Não há rotas liberadas para você no momento. Aguarde o despacho.</p>
          </div>
        ) : (
          <div className="space-y-8">
            {routes.map((r) => {
              const total = r.stops.reduce((s, x) => s + x.amount, 0);
              const doneCount = r.stops.filter((s) => s.done).length;
              return (
                <section key={r.id} className="overflow-hidden rounded-2xl border border-[#292e33] bg-[#171a1d] shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-500">
                  <div className="border-b border-[#292e33] bg-[#202428]/20 p-8">
                    <div className="flex flex-wrap items-center justify-between gap-6">
                      <div className="space-y-3">
                        <h2 className="font-display text-2xl font-bold tracking-tight text-[#f5f7f8]">{r.name}</h2>
                        <div className="flex items-center gap-3">
                          <span className="inline-flex items-center gap-2 rounded-lg border border-[#292e33] bg-[#171a1d] px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-[#8d99a6]">
                            <CalendarDays className="h-3.5 w-3.5 text-[#0870C9]" />
                            {new Date(`${r.routeDate}T12:00:00`).toLocaleDateString("pt-BR")}
                          </span>
                          <span className="rounded-lg bg-[#36d98b]/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-widest text-[#36d98b] ring-1 ring-[#36d98b]/20">
                            {doneCount}/{r.stops.length} concluídas
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#8d99a6]/40">Total a Cobrar</p>
                        <div className="num font-display text-3xl font-bold text-[#f5f7f8]">{brl(total)}</div>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-px bg-[#292e33]/10 p-6 sm:p-8">
                    {r.stops
                      .sort((a, b) => {
                        if (a.done === b.done) return 0;
                        return a.done ? 1 : -1;
                      })
                      .map((s, i) => (
                        <StopCard key={s.id} index={i} clientName={s.clientName} whatsapp={s.whatsapp}
                          address={s.address} amount={s.amount} paymentMethod={s.paymentMethod} 
                          installments={s.installments ?? undefined} done={s.done}
                          onToggleDone={() => stopDone.mutate({ id: s.id, done: !s.done })}
                          onUpdatePayment={(method) => updatePayment.mutate({ id: s.id, method, installments: s.installments })}
                          onUpdateInstallments={(n) => updatePayment.mutate({ id: s.id, method: (s.paymentMethod as any) || 'pix', installments: n })} />
                      ))}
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
