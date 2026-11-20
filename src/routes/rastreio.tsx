import { createFileRoute, Link, useLocation, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Search,
  Truck,
  PackageCheck,
  MapPin,
  Clock,
  AlertCircle,
  RotateCw,
  ArrowLeft,
  ChevronLeft,
  Copy,
  LocateFixed,
  Navigation,
} from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/brand/Logo";
import { PickupMap, PickupRow, PickupStatus } from "@/hooks/use-mobile";
import { nearbyPickupPoints, trackOrder } from "@/lib/tracking.functions";
import {
  DAY_NAMES,
  pickupChoiceOf,
  pickupText,
  pointStatus,
  type PickupPoint,
  type PickupSearch,
  type TrackResult,
} from "@/utils/tracking";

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

/** /pontos usa o mesmo componente (rota registrada em src/router.tsx). */
function TrackPage() {
  const { pathname } = useLocation();
  return pathname.startsWith("/pontos") ? <PickupPage /> : <TrackOrderPage />;
}

/** Página das duas rotas: /rastreio?pedido=… (links antigos) e o curto /r/<pedido>. */
function TrackOrderPage() {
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

/* ---------------- Pontos de retirada: auravit.site/pontos ---------------- */

const maskCep = (v: string) => {
  const d = v.replace(/\D/g, "").slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
};

function PickupPage() {
  const run = useServerFn(nearbyPickupPoints);
  const [cep, setCep] = useState("");
  const [where, setWhere] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<PickupSearch | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [openNow, setOpenNow] = useState(false);
  const [saturday, setSaturday] = useState(false);

  const search = async (data: { cep: string } | { lat: number; lng: number }, label: string) => {
    setLoading(true);
    setSelectedId(null);
    try {
      setResult(await run({ data }));
      setWhere(label);
    } catch {
      setResult({ kind: "indisponivel" });
    } finally {
      setLoading(false);
    }
  };
  const byCep = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (cep.replace(/\D/g, "").length !== 8) return toast.error("Digite um CEP com 8 números.");
    void search({ cep }, `do CEP ${cep}`);
  };
  const byLocation = () => {
    if (!navigator.geolocation) return toast.error("Seu navegador não informa a localização.");
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => void search({ lat: pos.coords.latitude, lng: pos.coords.longitude }, "de você"),
      () => {
        setLoading(false);
        toast.error("Não foi possível pegar sua localização. Digite o CEP.");
      },
      { timeout: 10000, maximumAge: 300000 },
    );
  };

  const all = result?.kind === "ok" ? result.pontos : [];
  const shown = useMemo(
    () => all.filter((p) => (!openNow || pointStatus(p.horas).open) && (!saturday || !!p.horas[6])),
    [all, openNow, saturday],
  );
  const selected = all.find((p) => p.id === selectedId) ?? null;
  const origin = result?.kind === "ok" ? result.origem : null;

  return (
    <div className="flex h-dvh flex-col bg-background">
      <header className="flex h-[60px] shrink-0 items-center justify-between border-b border-border bg-card px-5">
        <Link
          to="/"
          aria-label="Voltar à loja"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
        >
          <ChevronLeft className="h-4 w-4" /> Loja
        </Link>
        <Logo tagline={false} />
      </header>
      <div className="grid min-h-0 flex-1 grid-rows-[38vh_minmax(0,1fr)] md:grid-cols-[400px_minmax(0,1fr)] md:grid-rows-1">
        <aside className="relative z-[1001] order-2 -mt-4 flex min-h-0 flex-col rounded-t-[18px] border-t border-border bg-card md:order-1 md:mt-0 md:rounded-none md:border-r md:border-t-0">
          {selected ? (
            <PickupDetail point={selected} onBack={() => setSelectedId(null)} />
          ) : (
            <>
              <div className="grid gap-3 border-b border-border px-4 pb-3.5 pt-4 md:px-5 md:pt-5">
                <div>
                  <h1 className="font-display text-lg font-extrabold tracking-tight text-foreground md:text-xl">
                    Pontos de retirada
                  </h1>
                  <p className="mt-0.5 hidden text-[13px] text-muted-foreground md:block">
                    Encontre um ponto perto de você para retirar seu pedido.
                  </p>
                </div>
                <form
                  onSubmit={byCep}
                  className="flex h-[46px] items-center gap-2 rounded-xl border border-border bg-card pl-3 pr-1.5 transition-shadow focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/15"
                >
                  <Search className="h-[18px] w-[18px] shrink-0 text-muted-foreground" />
                  <input
                    value={cep}
                    onChange={(e) => setCep(maskCep(e.target.value))}
                    inputMode="numeric"
                    autoComplete="postal-code"
                    placeholder="Digite seu CEP"
                    aria-label="CEP"
                    className="min-w-0 flex-1 bg-transparent text-[15px] font-semibold text-foreground outline-none placeholder:font-medium placeholder:text-muted-foreground/70"
                  />
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex h-[34px] shrink-0 items-center rounded-[9px] bg-primary px-3.5 text-[13px] font-bold text-primary-foreground disabled:opacity-60"
                  >
                    {loading ? <RotateCw className="h-4 w-4 animate-spin" /> : "Buscar"}
                  </button>
                </form>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={byLocation}
                    className="inline-flex items-center gap-1.5 text-[13px] font-bold text-primary"
                  >
                    <LocateFixed className="h-[15px] w-[15px]" /> Usar minha localização
                  </button>
                  {all.length > 0 && (
                    <div className="flex gap-1.5">
                      <Chip on={openNow} onClick={() => setOpenNow((v) => !v)}>
                        Aberto agora
                      </Chip>
                      <Chip on={saturday} onClick={() => setSaturday((v) => !v)}>
                        Sábado
                      </Chip>
                    </div>
                  )}
                </div>
              </div>
              {result?.kind === "ok" && (
                <p className="shrink-0 border-b border-border px-4 py-2.5 text-[12px] font-bold text-muted-foreground md:px-5">
                  {shown.length} {shown.length === 1 ? "ponto" : "pontos"} perto {where}
                </p>
              )}
              <div className="min-h-0 flex-1 overflow-auto">
                {shown.map((p) => (
                  <PickupRow
                    key={p.id}
                    point={p}
                    n={all.indexOf(p) + 1}
                    selected={false}
                    onClick={() => setSelectedId(p.id)}
                  />
                ))}
                {!loading && result && result.kind !== "ok" && (
                  <p className="px-5 py-6 text-center text-sm text-muted-foreground">
                    {result.kind === "cep_invalido"
                      ? "Não encontramos esse CEP. Confira os números e tente de novo."
                      : "Não foi possível carregar os pontos agora. Tente novamente em alguns minutos."}
                  </p>
                )}
                {!loading && result?.kind === "ok" && shown.length === 0 && (
                  <p className="px-5 py-6 text-center text-sm text-muted-foreground">
                    {all.length ? "Nenhum ponto com esse filtro." : "Nenhum ponto de retirada perto deste endereço."}
                  </p>
                )}
              </div>
            </>
          )}
        </aside>
        <PickupMap
          className="order-1 min-h-0 md:order-2"
          points={shown}
          origin={origin}
          selectedId={selectedId}
          onSelect={setSelectedId}
        />
      </div>
    </div>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full border px-2.5 py-1 text-[12px] font-bold transition-colors ${
        on ? "border-primary bg-primary/[0.07] text-primary" : "border-border bg-card text-muted-foreground"
      }`}
    >
      {children}
    </button>
  );
}

function PickupDetail({ point: p, onBack }: { point: PickupPoint; onBack: () => void }) {
  const today = new Date().toLocaleDateString("en-US", { timeZone: "America/Sao_Paulo", weekday: "long" });
  const todayIdx = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].indexOf(today);
  const copy = () => {
    void navigator.clipboard?.writeText(pickupText(pickupChoiceOf(p)));
    toast.success("Endereço copiado");
  };
  return (
    <div className="grid min-h-0 flex-1 content-start gap-[18px] overflow-auto px-4 pb-6 pt-4 md:px-5">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1 justify-self-start text-[13px] font-bold text-muted-foreground hover:text-foreground"
      >
        <ChevronLeft className="h-4 w-4" /> Todos os pontos
      </button>
      <div>
        <h2 className="font-display text-[19px] font-extrabold text-foreground">{p.nome}</h2>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          {p.rua}
          <br />
          {p.bairro}
          {p.cep ? ` · CEP ${p.cep}` : ""}
        </p>
        <PickupStatus point={p} className="mt-2" />
      </div>
      {p.foto && (
        <img
          src={p.foto}
          alt={`Fachada de ${p.nome}`}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-[170px] w-full rounded-[14px] bg-muted object-cover"
        />
      )}
      <div className="grid grid-cols-2 gap-2">
        <a
          href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-[42px] items-center justify-center gap-2 rounded-[11px] bg-primary text-[13.5px] font-bold text-primary-foreground"
        >
          <Navigation className="h-[15px] w-[15px]" /> Como chegar
        </a>
        <button
          type="button"
          onClick={copy}
          className="inline-flex h-[42px] items-center justify-center gap-2 rounded-[11px] border border-border bg-card text-[13.5px] font-bold text-foreground"
        >
          <Copy className="h-[15px] w-[15px]" /> Copiar endereço
        </button>
      </div>
      <div>
        <h3 className="mb-2 text-[12px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground">Horário</h3>
        <table className="w-full border-collapse text-sm">
          <tbody>
            {[1, 2, 3, 4, 5, 6, 0].map((d) => {
              const h = p.horas[d];
              return (
                <tr key={d} className={d === todayIdx ? "font-extrabold text-foreground" : "text-foreground/85"}>
                  <td className="border-b border-border py-[7px]">{DAY_NAMES[d]}</td>
                  <td className="border-b border-border py-[7px] text-right tabular-nums">
                    {h ? `${h[0]} – ${h[1]}` : "Fechado"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
