import { createFileRoute, useLocation, useNavigate, useParams, useSearch } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import {
  ChevronDown,
  Truck,
  AlertCircle,
  RotateCw,
  Copy,
  LocateFixed,
  Navigation,
  MessageCircle,
  Package,
} from "lucide-react";
import { toast } from "sonner";
import { SiteFooter, SiteHeader } from "@/components/brand/Logo";
import { previewImageMeta } from "@/utils/format";
import { useCartCount } from "@/hooks/useCart";
import { PickupStatus, geocodeAddress } from "@/hooks/use-mobile";
import { nearbyPickupPoints, trackOrder } from "@/lib/tracking.functions";
import {
  DAY_NAMES,
  fmtDistance,
  pickupChoiceOf,
  pickupText,
  pointStatus,
  type PickupPoint,
  TRACK_STAGES,
  isDeliveredText,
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
      { title: "Rastrear pedido · Auravit" },
      { name: "description", content: "Veja o andamento da entrega do seu pedido." },
      { property: "og:title", content: "Rastrear pedido · Auravit" },
      { property: "og:description", content: "Veja o andamento da entrega do seu pedido." },
      { property: "og:type", content: "website" },
      ...previewImageMeta("rastreio"),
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

const CartDrawer = lazy(() => import("@/components/catalog/CartDrawer").then((m) => ({ default: m.CartDrawer })));

/** Cabeçalho e rodapé únicos do site, com o carrinho, em volta do rastreio e dos pontos. */
function SiteShell({ children }: { children: React.ReactNode }) {
  const cartCount = useCartCount();
  const [isCartOpen, setIsCartOpen] = useState(false);
  // Em /pontos nenhum item do menu fica marcado (antes marcava "Rastrear").
  const { pathname } = useLocation();
  const current = pathname.startsWith("/pontos") ? null : "rastreio";
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader cartCount={cartCount} onOpenCart={() => setIsCartOpen(true)} current={current} />
      <div className="flex-1">{children}</div>
      <SiteFooter />
      {isCartOpen && (
        <Suspense fallback={null}>
          <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}

/** Faixa azul com o título e a busca em pílula (rastreio e pontos). */
function SearchStrip({
  title,
  text,
  onSubmit,
  children,
}: {
  title: string;
  text?: string;
  onSubmit: (e: React.FormEvent) => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-b-[26px] pb-[72px] hero-blue sm:rounded-b-[36px] sm:pb-[88px]">
      <div className="mx-auto max-w-[1200px] px-4 pt-5 sm:px-6 sm:pt-9">
        <h1 className="text-[26px] font-extrabold leading-tight tracking-tight text-primary-foreground sm:text-[36px]">
          {title}
        </h1>
        {text && <p className="mt-1.5 max-w-[520px] text-sm leading-relaxed text-primary-foreground/80 sm:text-[15px]">{text}</p>}
        <form onSubmit={onSubmit} className="mt-4 flex max-w-[620px] flex-wrap items-center gap-2.5 sm:mt-5">
          {children}
        </form>
      </div>
    </div>
  );
}
const stripInput =
  "h-12 min-w-0 flex-1 rounded-full bg-card px-5 text-base font-semibold text-foreground outline-none transition-shadow placeholder:font-medium placeholder:text-muted-foreground/70 focus:ring-[3px] focus:ring-primary-foreground/40 sm:h-[52px]";
const stripButton =
  "inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-full bg-card px-6 text-sm font-extrabold text-primary transition hover:bg-primary-soft disabled:opacity-60 sm:h-[52px]";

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
  /** A consulta falhou (sem internet, por exemplo): não dá para dizer a etapa. */
  const [failed, setFailed] = useState(false);

  const search = async (num: string) => {
    if (!num.trim()) return;
    setLoading(true);
    setFailed(false);
    setResult(null);
    try {
      setResult(await run({ data: { number: num.slice(0, 40) } }));
    } catch {
      setFailed(true);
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

  const staged = hasStage(result) ? result : null;
  /** Volta para a busca vazia, para consultar outro pedido. */
  const other = () => {
    setValue("");
    setResult(null);
    navigate({ to: "/rastreio", search: { pedido: "" } });
  };

  return (
    <SiteShell>
      {staged ? (
        <StatusHero r={staged} onRetry={() => search(pedido || value)} onOther={other} />
      ) : (
        <SearchStrip
          title="Rastrear pedido"
          text="Acompanhe a entrega com o número do seu pedido."
          onSubmit={submit}
        >
          <input
            value={value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="#AV000000"
            maxLength={20}
            aria-label="Número do pedido"
            className={`${stripInput} uppercase`}
          />
          <button type="submit" disabled={loading} className={stripButton}>
            {loading && <RotateCw className="h-4 w-4 animate-spin" />} Rastrear
          </button>
        </SearchStrip>
      )}
      <main className="relative mx-auto -mt-[48px] max-w-[1200px] px-4 pb-12 sm:-mt-[56px] sm:px-6">
        {failed && (
          <Notice
            title="Não foi possível consultar agora"
            text="Confira sua internet e tente de novo."
            onRetry={() => search(pedido || value)}
          />
        )}
        {!loading && !result && !failed && (
          <div className="max-w-[860px] p-5 card-float sm:p-7">
            <p className="text-[17px] font-extrabold text-foreground">Onde encontro o número do pedido?</p>
            <ol className="mt-4 grid gap-3 sm:grid-cols-3">
              {[
                [MessageCircle, "No WhatsApp", "Enviamos o número na mensagem de confirmação do pedido."],
                [Package, "Começa com #AV", "É um código curto, como #AV171C61."],
                [Truck, "Depois do envio", "O histórico aparece assim que a transportadora coleta o pedido."],
              ].map(([Icon, title, text]) => {
                const I = Icon as typeof Truck;
                return (
                  <li key={title as string} className="rounded-[20px] bg-primary-soft p-4">
                    <span className="grid h-10 w-10 place-items-center rounded-full bg-card text-primary">
                      <I className="h-5 w-5" />
                    </span>
                    <b className="mt-3 block text-sm font-extrabold text-foreground">{title as string}</b>
                    <span className="mt-1 block text-[13px] leading-snug text-muted-foreground">{text as string}</span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {loading && (
          <div className="p-8 text-center text-sm text-muted-foreground card-float">
            Consultando a entrega…
          </div>
        )}
        {result && !staged && <ResultNotice r={result} />}
        {staged?.kind === "ok" && <History events={staged.events} delivered={trackStage(staged) === 3} />}
      </main>
    </SiteShell>
  );
}

const cardCls = "card-soft p-[18px] sm:p-[22px]";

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
    <div className={`${cardCls} mx-auto max-w-[640px] py-9 text-center sm:py-10`}>
      <Icon className="mx-auto h-8 w-8 text-primary" />
      <p className="mt-3 font-display text-lg font-bold text-foreground">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-primary-foreground"
        >
          <RotateCw className="h-4 w-4" /> Tentar novamente
        </button>
      )}
    </div>
  );
}

const TZ = "America/Sao_Paulo";
const dayKey = (d: Date) => d.toLocaleDateString("pt-BR", { timeZone: TZ });
/** "Hoje" ou "27 de dezembro" (horário de Brasília). */
const dayLabel = (iso: string) => (dayKey(new Date(iso)) === dayKey(new Date()) ? "Hoje" : fmt(iso, false));
/** "22/12, 08:40" */
const shortWhen = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleString("pt-BR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        timeZone: TZ,
      })
    : "";

/** Resultado com etapa (Pendente Envio até Entregue): faixa com o status e histórico sempre aberto. */
type StageResult = Extract<TrackResult, { kind: "ok" | "no_tracking" | "unavailable" }>;
const hasStage = (r: TrackResult | null): r is StageResult =>
  !!r &&
  (r.kind === "ok" || r.kind === "unavailable" || (r.kind === "no_tracking" && r.status !== "cancelled"));

/** Faixa do topo: etapa em destaque, as 4 barras e a previsão. Fica verde quando o pedido é entregue. */
function StatusHero({ r, onRetry, onOther }: { r: StageResult; onRetry: () => void; onOther: () => void }) {
  const at = trackStage(r);
  const events = r.kind === "ok" ? r.events : [];
  const text =
    r.kind === "ok"
      ? r.current
      : at === 3
        ? "Seu pedido foi entregue."
        : r.kind === "unavailable"
          ? "A transportadora ainda não mandou atualizações."
          : at === 1
            ? "Seu pedido foi enviado. O rastreio aparece aqui em breve."
            : "Estamos preparando seu pedido. Assim que ele for enviado, o rastreio aparece aqui.";
  const deliveredAt = at === 3 ? (events.find((e) => isDeliveredText(e.description))?.at ?? null) : null;
  const when: [string, string] | null =
    at === 3
      ? deliveredAt
        ? ["Entregue em", fmt(deliveredAt, false)]
        : null
      : r.kind === "ok" && r.eta
        ? ["Previsão de entrega", dayLabel(r.eta)]
        : at === 0
          ? ["Previsão de entrega", "Após o envio"]
          : null;
  return (
    <section
      aria-label="Situação do pedido"
      className={`rounded-b-[26px] text-primary-foreground sm:rounded-b-[36px] ${events.length ? "pb-[62px] sm:pb-[76px]" : "pb-7 sm:pb-10"} ${
        at === 3 ? "[background:var(--hero-delivery-gradient)]" : "hero-blue"
      }`}
    >
      <div className="mx-auto max-w-[1200px] px-4 pt-5 sm:px-6 sm:pt-9">
        <div className="flex items-center justify-between gap-3">
          <p className="text-[13.5px] font-bold text-primary-foreground/85">Pedido {r.code}</p>
          <button
            type="button"
            onClick={onOther}
            className="inline-flex h-11 shrink-0 items-center rounded-full border-[1.5px] border-primary-foreground/40 px-4 text-[13px] font-extrabold transition hover:bg-primary-foreground/15"
          >
            Rastrear outro
          </button>
        </div>
        <h1 className="mt-2 text-[32px] font-extrabold leading-tight tracking-tight sm:text-[42px]">{TRACK_STAGES[at]}</h1>
        <p className="mt-1 max-w-[560px] text-sm leading-relaxed text-primary-foreground/90 sm:text-[15px]">
          {text}
          {r.kind === "unavailable" && at !== 3 && (
            <button type="button" onClick={onRetry} className="ml-1.5 font-extrabold underline underline-offset-2">
              Tentar de novo
            </button>
          )}
        </p>
        <ol className="mt-5 grid grid-cols-4 gap-[7px] sm:gap-3">
          {TRACK_STAGES.map((name, i) => (
            <li
              key={name}
              aria-current={i === at ? "step" : undefined}
              className={`text-[11.5px] font-bold leading-tight sm:text-sm ${i <= at ? "" : "text-primary-foreground/75"}`}
            >
              <span
                aria-hidden
                className={`mb-2 block h-1.5 rounded-full ${i <= at ? "bg-primary-foreground" : "bg-primary-foreground/25"}`}
              />
              {name}
            </li>
          ))}
        </ol>
        {when && (
          <p className="mt-5 flex items-center justify-between gap-3 border-t border-primary-foreground/25 pt-4 text-sm font-semibold text-primary-foreground/85">
            {when[0]}
            <b className="text-right text-lg font-extrabold text-primary-foreground">{when[1]}</b>
          </p>
        )}
      </div>
    </section>
  );
}

/** Todas as movimentações, da mais nova para a mais antiga, sempre à vista. */
function History({ events, delivered }: { events: TrackEvent[]; delivered: boolean }) {
  return (
    <section className={cardCls}>
      <h2 className="text-base font-extrabold text-foreground">Histórico</h2>
      <ol className="mt-3.5">
        {events.map((e, i) => (
          <li key={i} className="relative pb-5 pl-[26px] last:pb-0.5">
            {i < events.length - 1 && <span aria-hidden className="absolute -bottom-1 left-[7px] top-[19px] w-0.5 bg-border" />}
            <span
              aria-hidden
              className={`absolute left-0.5 top-1 h-3 w-3 rounded-full ${
                i > 0 ? "bg-[#c3d3e3]" : delivered ? "bg-success" : "bg-primary"
              }`}
            />
            <b className={`block text-sm leading-snug text-foreground ${i === 0 ? "font-extrabold" : "font-semibold"}`}>
              {e.description}
            </b>
            <small className="mt-0.5 block text-[12.5px] text-muted-foreground">
              {[shortWhen(e.at), e.city && !e.description.includes(e.city) ? e.city : ""].filter(Boolean).join(" · ")}
            </small>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Pedido sem etapa para mostrar: não encontrado, motoboy ou cancelado. */
function ResultNotice({ r }: { r: TrackResult }) {
  if (r.kind === "not_found")
    return r.limited ? (
      <Notice title="Muitas tentativas" text="Aguarde alguns minutos e tente de novo, ou fale com a gente no WhatsApp." />
    ) : (
      <Notice title="Pedido não encontrado" text="Confira o número do pedido e tente de novo." />
    );
  if (r.kind === "motoboy")
    return (
      <Notice
        icon={Truck}
        title={`Pedido ${r.code}`}
        text="Este pedido é entregue pelo nosso próprio entregador. Em caso de dúvida, fale conosco pelo WhatsApp."
      />
    );
  if (r.kind === "no_tracking") return <Notice title={`Pedido ${r.code}`} text="Este pedido foi cancelado." />;
  return null;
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
  const [more, setMore] = useState(false);
  const [openNow, setOpenNow] = useState(false);
  const [saturday, setSaturday] = useState(false);

  const search = async (data: { cep: string; endereco?: string } | { lat: number; lng: number }, label: string) => {
    setLoading(true);
    setSelectedId(null);
    setMore(false);
    try {
      const geo = "endereco" in data && data.endereco ? await geocodeAddress(data.endereco) : null;
      const res = await run({ data: geo ?? data });
      setResult(res);
      // O mais perto já vem aberto.
      if (res.kind === "ok") setSelectedId(res.pontos[0]?.id ?? null);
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

  const all = result?.kind === "ok" ? result.pontos.slice(0, 10) : [];
  const filtered = useMemo(
    () => all.filter((p) => (!openNow || pointStatus(p.horas).open) && (!saturday || !!p.horas[6])),
    [all, openNow, saturday],
  );
  const shown = more ? filtered : filtered.slice(0, 5);

  return (
    <SiteShell>
      <SearchStrip title="Pontos de retirada" onSubmit={byCep}>
        <input
          value={cep}
          onChange={(e) => setCep(/^[\d.\s-]*$/.test(e.target.value) ? maskCep(e.target.value) : e.target.value)}
          placeholder="CEP ou endereço com número"
          aria-label="CEP ou endereço"
          className={stripInput}
        />
        <button type="submit" disabled={loading} className={stripButton}>
          {loading && <RotateCw className="h-4 w-4 animate-spin" />} Buscar
        </button>
        <button
          type="button"
          onClick={byLocation}
          disabled={loading}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary-foreground/15 px-5 text-sm font-extrabold text-primary-foreground transition hover:bg-primary-foreground/25 disabled:opacity-60 sm:h-[52px] sm:w-auto"
        >
          <LocateFixed className="h-[18px] w-[18px]" /> Minha localização
        </button>
      </SearchStrip>
      <main className="relative mx-auto -mt-[48px] max-w-[1200px] px-4 pb-12 sm:-mt-[56px] sm:px-6">
        {!loading && !result && (
          <p className="py-10 text-center text-sm text-muted-foreground">
            Encontre um ponto perto de você para retirar seu pedido.
          </p>
        )}
        {all.length > 0 && (
          <div className="mb-3.5 flex flex-wrap gap-2">
            <Chip
              on={!openNow && !saturday}
              onClick={() => {
                setOpenNow(false);
                setSaturday(false);
              }}
            >
              Todos
            </Chip>
            <Chip on={openNow} onClick={() => setOpenNow((v) => !v)}>
              Aberto agora
            </Chip>
            <Chip on={saturday} onClick={() => setSaturday((v) => !v)}>
              Sábado
            </Chip>
          </div>
        )}
        {result?.kind === "ok" && filtered.length > 0 && (
          <p className="mb-2 text-[12.5px] font-bold text-muted-foreground">
            {filtered.length} {filtered.length === 1 ? "ponto" : "pontos"} perto {where} · ordenado pela distância
          </p>
        )}
        {shown.length > 0 && (
          <div className="overflow-hidden card-soft">
            {shown.map((p, i) => {
              const on = p.id === selectedId;
              return (
                <div key={p.id} className="border-t border-border first:border-t-0">
                  <button
                    type="button"
                    aria-expanded={on}
                    onClick={() => setSelectedId(on ? null : p.id)}
                    className="grid w-full grid-cols-[30px_minmax(0,1fr)_auto_18px] items-center gap-3.5 px-4 py-4 text-left transition-colors hover:bg-secondary/40 sm:px-[22px]"
                  >
                    <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-primary-soft text-sm font-extrabold text-primary">
                      {i + 1}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[15px] font-bold text-foreground">{p.nome}</span>
                      <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">
                        {p.rua}, {p.bairro}
                      </span>
                      <PickupStatus point={p} className="mt-1.5" />
                    </span>
                    <span className="whitespace-nowrap text-sm font-extrabold text-foreground">
                      {fmtDistance(p.distancia)}
                    </span>
                    <ChevronDown
                      className={`h-[18px] w-[18px] text-primary transition-transform ${on ? "rotate-180" : ""}`}
                      aria-hidden
                    />
                  </button>
                  {on && <PickupDetail point={p} />}
                </div>
              );
            })}
            {!more && filtered.length > 5 && (
              <button
                type="button"
                onClick={() => setMore(true)}
                className="w-full border-t border-border py-[13px] text-[13.5px] font-bold text-primary hover:bg-secondary/60"
              >
                Ver mais {filtered.length - 5} {filtered.length - 5 === 1 ? "ponto" : "pontos"}
              </button>
            )}
          </div>
        )}
        {loading && !result && (
          <p className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
            <RotateCw className="h-4 w-4 animate-spin text-primary" /> Procurando pontos perto de você…
          </p>
        )}
        {!loading && result && result.kind !== "ok" && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {result.kind === "cep_invalido"
              ? "Não encontramos esse CEP ou endereço. Confira e tente de novo."
              : "Não foi possível carregar os pontos agora. Tente novamente em alguns minutos."}
          </p>
        )}
        {!loading && result?.kind === "ok" && filtered.length === 0 && (
          <p className="py-8 text-center text-sm text-muted-foreground">
            {all.length ? "Nenhum ponto com esse filtro." : "Nenhum ponto de retirada perto deste endereço."}
          </p>
        )}
      </main>
    </SiteShell>
  );
}

function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full border px-[17px] py-[9px] text-[13px] font-bold transition-colors ${
        on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card text-foreground"
      }`}
    >
      {children}
    </button>
  );
}

/** Detalhes do ponto, abertos dentro da própria linha da lista. */
function PickupDetail({ point: p }: { point: PickupPoint }) {
  const today = new Date().toLocaleDateString("en-US", { timeZone: "America/Sao_Paulo", weekday: "long" });
  const todayIdx = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].indexOf(today);
  const copy = () => {
    void navigator.clipboard?.writeText(pickupText(pickupChoiceOf(p)));
    toast.success("Endereço copiado");
  };
  return (
    <div className="grid items-start gap-5 px-4 pb-5 sm:px-[22px] md:grid-cols-2 md:pl-[66px]">
      <div className="grid gap-3">
        {p.foto && (
          <img
            src={p.foto}
            alt={`Fachada de ${p.nome}`}
            loading="lazy"
            referrerPolicy="no-referrer"
            className="h-[180px] w-full rounded-[12px] bg-muted object-cover"
          />
        )}
        <div className="grid grid-cols-2 gap-2">
          <a
            href={`https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-[42px] items-center justify-center gap-2 rounded-full bg-primary text-[13.5px] font-extrabold text-primary-foreground"
          >
            <Navigation className="h-[15px] w-[15px]" /> Como chegar
          </a>
          <button
            type="button"
            onClick={copy}
            className="inline-flex h-[42px] items-center justify-center gap-2 rounded-full border border-border bg-card text-[13.5px] font-bold text-foreground"
          >
            <Copy className="h-[15px] w-[15px]" /> Copiar endereço
          </button>
        </div>
        {p.cep && <p className="text-[12.5px] text-muted-foreground">CEP {p.cep}</p>}
      </div>
      <table className="w-full border-collapse text-[13.5px]">
        <tbody>
          {[1, 2, 3, 4, 5, 6, 0].map((d) => {
            const h = p.horas[d];
            return (
              <tr key={d} className={d === todayIdx ? "font-extrabold text-primary" : "text-foreground"}>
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
  );
}
