import { createFileRoute, Link, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Search, Truck, PackageCheck, MapPin, Clock, AlertCircle, RotateCw, ArrowLeft } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { trackOrder } from "@/lib/tracking.functions";
import type { TrackResult } from "@/utils/tracking";

export const Route = createFileRoute("/rastreio")({
  // Lê ?pedido= sem a biblioteca zod (este trecho carrega em todas as páginas do site).
  validateSearch: (search: Record<string, unknown>): { pedido: string } => {
    const p = search.pedido;
    return { pedido: typeof p === "string" ? p : typeof p === "number" ? String(p) : "" };
  },
  head: () => ({
    meta: [
      { title: "Rastrear pedido | Auravit" },
      { name: "description", content: "Acompanhe a entrega do seu pedido Auravit pelo número do pedido." },
      { property: "og:title", content: "Rastrear pedido | Auravit" },
      { property: "og:description", content: "Acompanhe a entrega do seu pedido Auravit pelo número do pedido." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TrackPage,
});

const fmt = (iso: string | null, withTime = true) =>
  iso
    ? new Date(iso).toLocaleString(
        "pt-BR",
        withTime
          ? {
              day: "2-digit",
              month: "2-digit",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              timeZone: "America/Sao_Paulo",
            }
          : { day: "2-digit", month: "long", timeZone: "America/Sao_Paulo" },
      )
    : "";

/** Endereço curto do rastreio: auravit.site/r/AV876C6B (rota registrada em src/router.tsx). */
const trackPath = (code: string) => `/r/${encodeURIComponent(code.trim().replace(/^#/, ""))}`;

/** Página das duas rotas: /rastreio?pedido=… (links antigos) e o curto /r/<pedido>. */
function TrackPage() {
  const { code } = useParams({ strict: false }) as { code?: string };
  const query = useSearch({ strict: false }) as { pedido?: string };
  const pedido = (code ?? query.pedido ?? "").trim();
  const navigate = useNavigate();
  const run = useServerFn(trackOrder);
  const [value, setValue] = useState(pedido);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<TrackResult | null>(null);

  const search = async (num: string) => {
    if (!num.trim()) return;
    setLoading(true);
    setResult(null);
    try {
      setResult(await run({ data: { number: num.slice(0, 40) } }));
    } catch {
      setResult({ kind: "unavailable", code: num });
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => {
    if (pedido) search(pedido); /* eslint-disable-next-line */
  }, [pedido]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    if (value.trim() === pedido) search(value);
    else navigate({ to: trackPath(value) as never });
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-2xl items-center justify-between px-4 py-5">
        <Link
          to="/"
          aria-label="Voltar à loja"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> Loja
        </Link>
        <Logo tagline={false} />
      </header>
      <main className="mx-auto max-w-2xl space-y-5 px-4 pb-16">
        <section className="brand-gradient rounded-3xl p-6 text-primary-foreground sm:p-8">
          <Truck className="h-8 w-8 opacity-90" />
          <h1 className="mt-3 font-display text-2xl font-bold sm:text-3xl">Rastrear pedido</h1>
          <p className="mt-1 text-sm opacity-85">Digite o número do seu pedido, por exemplo #AV876C6B.</p>
          <form onSubmit={submit} className="mt-5 flex gap-2">
            <input
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="#AV000000"
              maxLength={20}
              aria-label="Número do pedido"
              className="h-12 min-w-0 flex-1 rounded-xl border-0 bg-background px-4 text-base font-semibold uppercase text-foreground outline-none"
            />
            <button
              type="submit"
              disabled={loading}
              className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-background px-4 text-sm font-bold text-primary disabled:opacity-60"
            >
              {loading ? <RotateCw className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              <span className="hidden sm:inline">Rastrear</span>
            </button>
          </form>
        </section>

        {loading && (
          <div className="glass-surface rounded-2xl p-6 text-center text-sm text-muted-foreground">
            Consultando a entrega…
          </div>
        )}
        {result && <ResultView r={result} onRetry={() => search(value || pedido)} />}
      </main>
    </div>
  );
}

function Notice({
  title,
  text,
  icon: Icon = AlertCircle,
  onRetry,
}: {
  title: string;
  text: string;
  icon?: any;
  onRetry?: () => void;
}) {
  return (
    <div className="glass-surface rounded-2xl p-6 text-center">
      <Icon className="mx-auto h-8 w-8 text-primary" />
      <p className="mt-3 font-display text-lg font-bold text-foreground">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
        >
          <RotateCw className="h-4 w-4" /> Tentar novamente
        </button>
      )}
    </div>
  );
}

function ResultView({ r, onRetry }: { r: TrackResult; onRetry: () => void }) {
  if (r.kind === "not_found")
    return <Notice title="Pedido não encontrado" text="Confira o número do pedido e tente de novo." />;
  if (r.kind === "motoboy")
    return (
      <Notice
        icon={Truck}
        title={`Pedido ${r.code}`}
        text="Este pedido é entregue pelo nosso próprio entregador. Em caso de dúvida, fale conosco pelo WhatsApp."
      />
    );
  if (r.kind === "no_tracking")
    return (
      <Notice
        icon={PackageCheck}
        title={`Pedido ${r.code}`}
        text="Seu pedido ainda não foi despachado. Assim que for enviado, o rastreio aparece aqui."
      />
    );
  if (r.kind === "unavailable")
    return (
      <Notice
        title="Rastreio indisponível no momento"
        text="Ainda não há atualizações ou a transportadora não respondeu. Tente novamente em alguns minutos."
        onRetry={onRetry}
      />
    );
  return (
    <div className="space-y-4">
      <div className="glass-surface rounded-2xl p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">Pedido {r.code}</p>
        <p className="mt-1 font-display text-xl font-bold text-foreground">{r.current}</p>
        {r.eta && (
          <p className="mt-2 inline-flex items-center gap-1.5 text-sm text-primary">
            <Clock className="h-4 w-4" /> Previsão de entrega: {fmt(r.eta, false)}
          </p>
        )}
      </div>
      <ol className="glass-surface rounded-2xl p-5">
        {r.events.map((e, i) => (
          <li key={i} className="relative flex gap-3 pb-5 last:pb-0">
            <span className={`mt-1 h-3 w-3 shrink-0 rounded-full ${i === 0 ? "bg-primary" : "bg-border"}`} />
            {i < r.events.length - 1 && <span className="absolute left-[5px] top-5 h-full w-px bg-border" />}
            <div className="min-w-0">
              <p className={`text-sm ${i === 0 ? "font-bold text-foreground" : "text-foreground/80"}`}>
                {e.description}
              </p>
              <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground">
                <span>{fmt(e.at)}</span>
                {e.city && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3 w-3" />
                    {e.city}
                  </span>
                )}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
