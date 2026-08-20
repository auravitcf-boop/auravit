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
    <div className="min-h-screen rotas-shell admin-shell bg-background">
      <header className="border-b border-border bg-card/80 backdrop-blur-md sticky top-0 z-30 shadow-sm">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <Link to="/" aria-label="Início"><Logo tagline={false} /></Link>
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-[10px] font-bold text-muted-foreground/30 uppercase tracking-widest">Entregador</span>
              <span className="text-xs font-medium text-foreground">{me?.name ?? (session?.user?.email || "Acesso via Link")}</span>
            </div>
            <div className="h-9 w-9 rounded-md bg-muted/50 border border-border flex items-center justify-center text-muted-foreground/50">
              <UserRound className="h-4 w-4" />
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto max-w-3xl px-4 py-10">
        <div className="mb-10">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/30 mb-1">Logística</p>
          <h1 className="font-display text-4xl font-bold text-foreground tracking-tight">Minhas rotas</h1>
          <p className="mt-2 text-sm text-muted-foreground/60">
            Acompanhe e gerencie suas entregas do dia.
          </p>
        </div>

        {!me && !isPublicView && !isAdmin ? (
          <div className="surface rounded-lg p-12 text-center border-dashed border-border bg-card">
            <div className="h-16 w-16 bg-muted/30 border border-border rounded-lg flex items-center justify-center mx-auto mb-6">
              <Lock className="h-8 w-8 text-muted-foreground/30" />
            </div>
            <h2 className="font-display text-xl font-bold text-foreground">Acesso Restrito</h2>
            <p className="mt-2 text-sm text-muted-foreground/50 max-w-xs mx-auto">Sua conta ainda não possui um entregador vinculado. Solicite acesso ao administrador.</p>
            <Button asChild variant="outline" className="mt-8 rounded-md bg-muted/50 border border-border text-foreground hover:bg-muted transition-all"><Link to="/">Voltar ao início</Link></Button>
          </div>
        ) : isLoading ? (
          <div className="flex items-center gap-3 text-sm text-muted-foreground/60 bg-muted/30 p-6 rounded-lg border border-border">
            <RefreshCw className="h-4 w-4 animate-spin text-muted-foreground/40" />
            Sincronizando rotas...
          </div>
        ) : routes.length === 0 ? (
          <div className="surface rounded-lg p-12 text-center border-dashed border-border bg-card">
            <div className="h-16 w-16 bg-muted/30 border border-border rounded-lg flex items-center justify-center mx-auto mb-6">
              <Truck className="h-8 w-8 text-muted-foreground/30" />
            </div>
            <h2 className="font-display text-xl font-bold text-foreground">Nenhuma rota ativa</h2>
            <p className="mt-2 text-sm text-muted-foreground/50 max-w-xs mx-auto">Não há rotas liberadas para você no momento. Aguarde o despacho.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {routes.map((r) => {
              const total = r.stops.reduce((s, x) => s + x.amount, 0);
              const doneCount = r.stops.filter((s) => s.done).length;
              return (
                <section key={r.id} className="surface rounded-lg p-6 overflow-hidden border border-border bg-card shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
                    <div className="space-y-2">
                      <h2 className="font-display text-2xl font-bold text-foreground tracking-tight">{r.name}</h2>
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-muted-foreground/40 uppercase tracking-widest bg-muted px-2 py-1 rounded-md">
                          <CalendarDays className="h-3 w-3" />
                          {new Date(`${r.routeDate}T12:00:00`).toLocaleDateString("pt-BR")}
                        </span>
                        <span className="text-[10px] font-bold text-muted-foreground/40 uppercase tracking-widest">{doneCount}/{r.stops.length} concluídas</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold text-muted-foreground/30 uppercase tracking-widest mb-1">Total da Rota</p>
                      <div className="font-display text-2xl font-bold tabular-nums text-foreground">{brl(total)}</div>
                    </div>
                  </div>

                  <div className="space-y-4">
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
