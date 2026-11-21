import { createFileRoute, Link, useLocation, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  Search,
  Truck,
  AlertCircle,
  RotateCw,
  ChevronLeft,
  Copy,
  LocateFixed,
  Navigation,
  Check,
  CalendarDays,
  MessageCircle,
} from "lucide-react";
import { toast } from "sonner";
import { Logo } from "@/components/brand/Logo";
import { PickupMap, PickupRow, PickupStatus, geocodeAddress } from "@/hooks/use-mobile";
import { nearbyPickupPoints, setTrackingWhatsapp, trackOrder } from "@/lib/tracking.functions";
import {
  DAY_NAMES,
  pickupChoiceOf,
  pickupText,
  pointStatus,
  type PickupPoint,
  trackStage,
  type PickupSearch,
  type TrackEvent,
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
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex h-[60px] max-w-[720px] items-center justify-between px-4 sm:px-5">
          <Link
            to="/"
            aria-label="Voltar à loja"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-muted-foreground hover:text-foreground"
          >
            <ChevronLeft className="h-4 w-4" /> Loja
          </Link>
          <Logo tagline={false} />
        </div>
      </header>
      <main className="mx-auto grid max-w-[720px] gap-4 px-3.5 pb-16 pt-5 sm:px-5 sm:pt-7">
        <h1 className="font-display text-[22px] font-extrabold tracking-tight text-foreground">Rastrear pedido</h1>
        <form
          onSubmit={submit}
          className="flex h-[50px] items-center gap-2 rounded-2xl border border-border bg-card pl-3.5 pr-1.5 focus-within:border-primary"
        >
          <Search className="h-[18px] w-[18px] shrink-0 text-muted-foreground" />
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="#AV000000"
            maxLength={20}
            aria-label="Número do pedido"
            className="h-full min-w-0 flex-1 bg-transparent text-[15px] font-bold uppercase text-foreground outline-none placeholder:font-semibold placeholder:text-muted-foreground/60"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-[38px] shrink-0 items-center gap-2 rounded-[10px] bg-primary px-4 text-[13.5px] font-bold text-primary-foreground disabled:opacity-60"
          >
            {loading && <RotateCw className="h-4 w-4 animate-spin" />} Rastrear
          </button>
        </form>

        {loading && (
          <div className="rounded-[18px] border border-border bg-card p-6 text-center text-sm text-muted-foreground">
            Consultando a entrega…
          </div>
        )}
        {result && <ResultView r={result} number={value || pedido} onRetry={() => search(value || pedido)} />}
      </main>
    </div>
  );
}

const cardCls = "rounded-[18px] border border-border bg-card p-[18px] sm:p-[22px]";
const labelCls = "text-[11.5px] font-extrabold uppercase tracking-[0.1em] text-muted-foreground";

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
    <div className={`${cardCls} text-center`}>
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

const STAGES = ["Confirmado", "Enviado", "Em trânsito", "Entregue"];
const STAGE_TITLES = ["Pedido confirmado", "Pedido enviado", "A caminho", "Entregue"];

/** Barra de 4 etapas: Confirmado, Enviado, Em trânsito, Entregue. */
function Stages({ at }: { at: number }) {
  const done = at >= 3;
  return (
    <div className="relative mt-[22px] grid grid-cols-4">
      <div className="absolute left-[12.5%] right-[12.5%] top-[11px] h-[3px] rounded bg-muted">
        <i className="block h-full rounded bg-primary" style={{ width: `${(at / 3) * 100}%` }} />
      </div>
      {STAGES.map((n, i) => {
        const ok = i < at || (done && i === 3);
        const cur = i === at && !done;
        return (
          <div
            key={n}
            className={`relative grid justify-items-center gap-2 text-center text-[11px] font-bold sm:text-[12.5px] ${
              ok ? "text-foreground" : cur ? "text-primary" : "text-muted-foreground"
            }`}
          >
            <b
              className={`grid h-[25px] w-[25px] place-items-center rounded-full border-[3px] ${
                ok
                  ? "border-primary bg-primary text-primary-foreground"
                  : cur
                    ? "border-primary bg-card ring-[5px] ring-primary/15"
                    : "border-muted bg-card"
              }`}
            >
              {ok && <Check className="h-3 w-3" strokeWidth={3} />}
            </b>
            {n}
          </div>
        );
      })}
    </div>
  );
}

/** Cartão "Receber atualizações no WhatsApp" com o botão liga/desliga. */
function WhatsappCard({ number, wa }: { number: string; wa: { on: boolean; phone: string } }) {
  const save = useServerFn(setTrackingWhatsapp);
  const [on, setOn] = useState(wa.on);
  const [busy, setBusy] = useState(false);
  const toggle = async () => {
    const next = !on;
    setOn(next);
    setBusy(true);
    try {
      const r = await save({ data: { number: number.slice(0, 40), on: next } });
      if (!r.ok) throw new Error(r.error);
      toast.success(
        next ? "Pronto! Você vai receber as atualizações no WhatsApp." : "Atualizações no WhatsApp desativadas.",
      );
    } catch (e) {
      setOn(!next);
      toast.error((e as Error).message || "Não foi possível salvar agora.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className={`${cardCls} flex items-center gap-3.5`}>
      <span className="grid h-[42px] w-[42px] shrink-0 place-items-center rounded-xl bg-[#16a34a]/10 text-[#16a34a]">
        <MessageCircle className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <b className="block text-[14.5px] font-bold text-foreground">Receber atualizações no WhatsApp</b>
        <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">
          {on
            ? `Ativado. Cada novidade da entrega chega no ${wa.phone}.`
            : "Avisamos no seu WhatsApp a cada novidade da entrega."}
        </span>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Receber atualizações no WhatsApp"
        disabled={busy}
        onClick={toggle}
        className={`relative h-7 w-[46px] shrink-0 rounded-full transition-colors disabled:opacity-70 ${
          on ? "bg-[#16a34a]" : "bg-border"
        }`}
      >
        <span
          className={`absolute left-[3px] top-[3px] h-[22px] w-[22px] rounded-full bg-white shadow transition-transform ${
            on ? "translate-x-[18px]" : ""
          }`}
        />
      </button>
    </div>
  );
}

/** "Hoje", "Ontem" ou "18 de novembro" (horário de Brasília). */
const dayLabel = (iso: string | null) => {
  if (!iso) return "Sem data";
  const key = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
  const d = new Date(iso);
  const today = new Date();
  if (key(d) === key(today)) return "Hoje";
  if (key(d) === key(new Date(today.getTime() - 86400000))) return "Ontem";
  return fmt(iso, false);
};
const hourOf = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })
    : "";

/** Histórico agrupado por dia; mostra os 2 primeiros dias e o resto no "Ver histórico completo". */
function History({ events }: { events: TrackEvent[] }) {
  const [all, setAll] = useState(false);
  const groups = useMemo(() => {
    const out: { day: string; items: TrackEvent[] }[] = [];
    for (const e of events) {
      const day = dayLabel(e.at);
      const last = out[out.length - 1];
      if (last && last.day === day) last.items.push(e);
      else out.push({ day, items: [e] });
    }
    return out;
  }, [events]);
  const shown = all ? groups : groups.slice(0, 2);
  return (
    <div className={cardCls}>
      <p className={`${labelCls} mb-4`}>Histórico</p>
      <ol className="m-0 list-none p-0">
        {shown.map((g, gi) => (
          <li key={g.day + gi} className="pb-1.5">
            <span className={`${labelCls} block pb-2.5 tracking-[0.08em]`}>{g.day}</span>
            <ol className="m-0 list-none p-0">
              {g.items.map((e, k) => {
                const first = gi === 0 && k === 0;
                const lastOfAll = gi === shown.length - 1 && k === g.items.length - 1;
                return (
                  <li key={k} className="relative grid grid-cols-[18px_minmax(0,1fr)] gap-3.5 pb-5 last:pb-4">
                    {!lastOfAll && <span className="absolute bottom-0 left-2 top-[18px] w-0.5 bg-muted" />}
                    <span
                      className={`relative z-[1] mt-px h-[18px] w-[18px] rounded-full border-[3px] ${
                        first ? "border-primary bg-primary ring-4 ring-primary/15" : "border-border bg-card"
                      }`}
                    />
                    <span>
                      <b className={`block text-sm text-foreground ${first ? "font-extrabold" : "font-semibold"}`}>
                        {e.description}
                      </b>
                      <small className="mt-[3px] block text-[12.5px] text-muted-foreground">
                        {[hourOf(e.at), e.city].filter(Boolean).join(" · ")}
                      </small>
                    </span>
                  </li>
                );
              })}
            </ol>
          </li>
        ))}
      </ol>
      {!all && groups.length > 2 && (
        <button onClick={() => setAll(true)} className="mt-1 text-[13.5px] font-bold text-primary">
          Ver histórico completo
        </button>
      )}
    </div>
  );
}

function ResultView({ r, number, onRetry }: { r: TrackResult; number: string; onRetry: () => void }) {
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
  if (r.kind === "no_tracking" && r.status === "cancelled")
    return <Notice title={`Pedido ${r.code}`} text="Este pedido foi cancelado." />;
  const at = trackStage(r);
  const title = STAGE_TITLES[at];
  return (
    <div className="grid gap-4">
      <div className={cardCls}>
        <span className={labelCls}>Pedido {r.code}</span>
        <p className="mt-1.5 font-display text-[21px] font-extrabold tracking-tight text-foreground sm:text-2xl">
          {title}
        </p>
        {r.kind === "ok" && r.eta && at < 3 && (
          <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-primary">
            <CalendarDays className="h-4 w-4" /> Previsão de entrega: {fmt(r.eta, false)}
          </span>
        )}
        {r.kind === "no_tracking" && (
          <p className="mt-2 text-sm text-muted-foreground">
            Estamos preparando seu pedido. Assim que ele for enviado, o rastreio aparece aqui.
          </p>
        )}
        {r.kind === "unavailable" && (
          <p className="mt-2 text-sm text-muted-foreground">
            A transportadora ainda não mandou atualizações.{" "}
            <button onClick={onRetry} className="font-bold text-primary">
              Tentar de novo
            </button>
          </p>
        )}
        <Stages at={at} />
      </div>
      {r.wa && <WhatsappCard number={number} wa={r.wa} />}
      {r.kind === "ok" && <History events={r.events} />}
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

  const search = async (data: { cep: string; endereco?: string } | { lat: number; lng: number }, label: string) => {
    setLoading(true);
    setSelectedId(null);
    try {
      const geo = "endereco" in data && data.endereco ? await geocodeAddress(data.endereco) : null;
      setResult(await run({ data: geo ?? data }));
      setWhere(label);
    } catch {
      setResult({ kind: "indisponivel" });
    } finally {
      setLoading(false);
    }
  };
  const byCep = (e?: React.FormEvent) => {
    e?.preventDefault();
    const v = cep.trim();
    if (/^[\d.\s-]+$/.test(v)) {
      if (v.replace(/\D/g, "").length !== 8) return toast.error("Digite um CEP com 8 números.");
      return void search({ cep: v }, `do CEP ${v}`);
    }
    if (v.length < 5) return toast.error("Digite o CEP ou o endereço com número.");
    void search({ cep: "", endereco: v }, "do endereço");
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
                    onChange={(e) =>
                      setCep(/^[\d.\s-]*$/.test(e.target.value) ? maskCep(e.target.value) : e.target.value)
                    }
                    placeholder="CEP ou endereço com número"
                    aria-label="CEP ou endereço"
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
                      ? "Não encontramos esse CEP ou endereço. Confira e tente de novo."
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
