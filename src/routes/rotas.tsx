import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import { CalendarDays, Lock, Truck, ShieldAlert } from "lucide-react";

import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { brl } from "@/utils/format";
import { useAuth } from "@/hooks/useAuth";
import { useMyDeliverer, useRoutes, useRouteMutations } from "@/hooks/useRoutes";
import { StopCard } from "@/components/routes/StopCard";

export const Route = createFileRoute("/rotas")({
  validateSearch: (search: Record<string, unknown>): { id?: string } => ({
    id: (search.id as string) || undefined,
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
  const { id: routeId } = Route.useSearch();
  const { session, loading, isAdmin } = useAuth();
  const { data: me, isLoading: meLoading } = useMyDeliverer();
  const { data: allRoutes = [], isLoading } = useRoutes();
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

  // Acesso seguro para entregadores: se não houver ID na URL ou se não houver sessão, pede identificação.
  useEffect(() => {
    if (loading) return;
    if (!session && !routeId && !isAdmin) {
      navigate({ to: "/auth", search: { mode: "deliverer" }, replace: true });
    }
  }, [loading, session, routeId, navigate]);

  if (loading || meLoading) {
    return <div className="grid min-h-screen place-items-center text-sm text-muted-foreground">Carregando…</div>;
  }

  if (!session) return null;

  const isPublicView = false;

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
    <div className="min-h-screen bg-gradient-to-b from-secondary/40 via-background to-background">
      <header className="border-b border-border/60 bg-background/70 backdrop-blur-md">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <Link to="/" aria-label="Início"><Logo /></Link>
          <span className="text-xs text-muted-foreground">
            {isPublicView ? "Acesso à Rota" : (me?.name ?? session?.user?.email)}
          </span>
        </div>
      </header>

      <main className="container mx-auto max-w-3xl px-4 py-8">
        <h1 className="font-display text-2xl">Minhas rotas</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Gerencie suas entregas do dia com facilidade e segurança.
        </p>

        {!me && !isPublicView && !isAdmin ? (
          <div className="glass mt-8 rounded-3xl p-10 text-center">
            <Lock className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 font-display">Conta sem entregador vinculado</p>
            <p className="mt-1 text-sm text-muted-foreground">Peça ao administrador para vincular seu login a um entregador.</p>
            <Button asChild variant="outline" className="mt-4"><Link to="/">Voltar ao início</Link></Button>
          </div>
        ) : isLoading ? (
          <div className="mt-8 text-sm text-muted-foreground">Carregando rotas…</div>
        ) : routes.length === 0 ? (
          <div className="glass mt-8 rounded-3xl p-10 text-center">
            <Truck className="mx-auto h-8 w-8 text-muted-foreground" />
            <p className="mt-3 font-display">Nenhuma rota ativa no momento</p>
            <p className="mt-1 text-sm text-muted-foreground">Assim que o administrador liberar, ela aparece aqui.</p>
          </div>
        ) : (
          <div className="mt-6 space-y-5">
            {routes.map((r) => {
              const total = r.stops.reduce((s, x) => s + x.amount, 0);
              const done = r.stops.filter((s) => s.done).length;
              return (
                <section key={r.id} className="glass rounded-3xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="font-display text-lg">{r.name}</h2>
                      <div className="mt-1 flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays className="h-3.5 w-3.5" />
                          {new Date(`${r.routeDate}T12:00:00`).toLocaleDateString("pt-BR")}
                        </span>
                        <span>{done}/{r.stops.length} entregues</span>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-[11px] text-muted-foreground">Total a cobrar</div>
                      <div className="font-display text-xl font-bold tabular-nums">{brl(total)}</div>
                    </div>
                  </div>

                  <div className="mt-4 space-y-3">
                    {r.stops.map((s, i) => (
                      <StopCard key={s.id} index={i} clientName={s.clientName} whatsapp={s.whatsapp}
                        address={s.address} amount={s.amount} paymentMethod={s.paymentMethod} done={s.done}
                        onToggleDone={() => stopDone.mutate({ id: s.id, done: !s.done })}
                        onUpdatePayment={(method) => updatePayment.mutate({ id: s.id, method })} />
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
