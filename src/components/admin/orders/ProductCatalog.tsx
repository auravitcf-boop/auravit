import { friendlyError } from "@/utils/validation";
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowLeft,
  Bike,
  Check,
  Copy,
  Eye,
  ListChecks,
  ListOrdered,
  Loader2,
  MessageCircle,
  MoreHorizontal,
  Package,
  PackageCheck,
  Printer,
  Route as RouteIcon,
  Search,
  Send,
  SkipForward,
  Truck,
  Undo2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { orderStatusLabel, type Client, type Order, type OrderItem } from "@/types";
import { cn } from "@/lib/utils";
import { brl, digitsOnly, normalizeText, orderCode, orderDisplayName, waLink } from "@/utils/format";
import {
  expeditionStage,
  labelText,
  orderAddress,
  pickItemKind,
  pickItemName,
  pickList,
  pickSignature,
  repeatedCodes,
  type ExpeditionStage,
} from "@/utils/delivery-kind";
import { orderTrackingLink } from "@/lib/whatsapp-message";
import { buildRouteLink } from "@/lib/public-url";
import {
  useAppSettings,
  useClients,
  useDeliverers,
  useExpeditionMutations,
  useOrders,
  useSentToday,
} from "@/hooks/useDb";
import { useRouteMutations, useRoutes } from "@/hooks/useRoutes";
import type { DeliveryRoute } from "@/services/routes";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { initials, OrderDetailView } from "./OrderDetailView";

const RoutesTab = lazy(() => import("@/components/admin/RoutesTab").then((m) => ({ default: m.RoutesTab })));

type Step = "pick" | "carrier" | "motoboy" | "routes";
type Panel =
  | null
  | { kind: "list"; orders: Order[] }
  | { kind: "route"; orders: Order[] }
  | { kind: "routeDone"; orders: Order[]; route: DeliveryRoute }
  | { kind: "notify"; orders: Order[]; codes: Record<string, string> };

const STAGE_TEXT: Record<ExpeditionStage, string> = {
  pick: "Separar",
  carrier: "Despachar",
  motoboy: "Montar rota",
  route: "Em rota, aguardando entregador",
};

const SKIP_KEY = "auravit:expedicao-pulados";
const readSkips = (): Record<string, number> => {
  try {
    return JSON.parse(localStorage.getItem(SKIP_KEY) || "{}");
  } catch {
    return {};
  }
};

const units = (o: Order) => o.items.reduce((n, i) => n + Number(i.quantity || 0), 0);
const unitsText = (o: Order) => `${units(o)} ${units(o) === 1 ? "unidade" : "unidades"}`;
const ordersText = (n: number) => `${n} ${n === 1 ? "pedido" : "pedidos"}`;
const isCarrier = (o: Order) => o.deliveryType === "standard";
const box = "rounded-xl border border-border bg-card";
const iconBtn =
  "tap grid h-10 w-10 shrink-0 place-items-center rounded-[10px] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-40";
const mainBtn = "h-11 rounded-[10px] font-bold";

async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(done);
  } catch {
    toast.error("Não foi possível copiar");
  }
}

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function Thumb({ image, size = "h-11 w-11" }: { image?: string; size?: string }) {
  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden rounded-[10px] bg-white p-1", size)}>
      {image ? (
        <img src={image} alt="" loading="lazy" className="h-full w-full object-contain" />
      ) : (
        <Package className="h-5 w-5 text-slate-400" />
      )}
    </span>
  );
}

function Marks({ o, delivery = true }: { o: Order; delivery?: boolean }) {
  const DeliveryIcon = isCarrier(o) ? Truck : Bike;
  return (
    <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-semibold">
      {delivery && (
        <span className="inline-flex items-center gap-1.5 text-muted-foreground">
          <DeliveryIcon className="h-4 w-4" />
          {isCarrier(o) ? "Transportadora" : o.deliveryType ? "Motoboy" : "Entrega a definir"}
        </span>
      )}
      {o.paymentReceived ? (
        <span className="inline-flex items-center gap-1.5 text-success">
          <Check className="h-4 w-4" /> Pago
        </span>
      ) : (
        <span className="text-warning">Não pago</span>
      )}
      {o.freightPending && <span className="text-warning">Frete a combinar</span>}
    </span>
  );
}

function Who({ o, city, onOpen }: { o: Order; city: string; onOpen?: () => void }) {
  const name = <span className="block truncate text-[15px] font-bold text-foreground">{orderDisplayName(o)}</span>;
  return (
    <div className="min-w-0 flex-1">
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          title="Ver pedido"
          className="block max-w-full text-left hover:underline"
        >
          {name}
        </button>
      ) : (
        name
      )}
      <span className="num block truncate text-[13px] text-muted-foreground">
        {[orderCode(o), city].filter(Boolean).join(" · ")}
      </span>
    </div>
  );
}

/** Miniaturas dos produtos, sem repetir a mesma foto. */
function Thumbs({ items, size, max = 3 }: { items: OrderItem[]; size?: string; max?: number }) {
  const seen = new Map<string, OrderItem>();
  for (const i of items) if (!seen.has(i.productId ?? i.name)) seen.set(i.productId ?? i.name, i);
  const list = [...seen.values()];
  return (
    <span className="flex items-center gap-1.5">
      {list.slice(0, max).map((i) => (
        <Thumb key={i.productId ?? i.name} image={i.productImage} size={size} />
      ))}
      {list.length > max && <span className="num text-[13px] text-muted-foreground">+{list.length - max}</span>}
    </span>
  );
}

/** Expedição: separar, despachar e montar rota em uma tela só. */
export function ExpeditionView() {
  const navigate = useNavigate();
  const { data: orders = [], isLoading } = useOrders();
  const { data: clients = [] } = useClients();
  const { data: routes = [], isLoading: routesLoading } = useRoutes();
  const { data: deliverers = [] } = useDeliverers();
  const { data: sentIds = [] } = useSentToday();
  const { data: settings } = useAppSettings();
  const { setPicked, dispatch } = useExpeditionMutations();
  const { save } = useRouteMutations();

  const [step, setStep] = useState<Step | null>(null);
  const [query, setQuery] = useState("");
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [queueOpen, setQueueOpen] = useState(false);
  const [skips, setSkips] = useState<Record<string, number>>(readSkips);
  const [codes, setCodes] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const codeInputs = useRef<Record<string, HTMLInputElement | null>>({});

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [step, currentId, queueOpen]);

  const clientOf = useMemo(() => {
    const byId = new Map(clients.map((c) => [c.id, c]));
    const byPhone = new Map(clients.filter((c) => digitsOnly(c.whatsapp)).map((c) => [digitsOnly(c.whatsapp), c]));
    return (o: Order): Client | null =>
      (o.clientId ? byId.get(o.clientId) : undefined) ?? byPhone.get(digitsOnly(o.clientPhone || "")) ?? null;
  }, [clients]);
  const cityOf = (o: Order) => o.deliveryCity || clientOf(o)?.city || "";

  // Um pedido que já está numa rota ativa não pode entrar em outra.
  const routeOf = useMemo(() => {
    const m = new Map<string, DeliveryRoute>();
    for (const r of routes)
      if (r.status !== "archived" && r.status !== "completed")
        for (const s of r.stops) if (s.orderId && !s.done) m.set(s.orderId, r);
    return m;
  }, [routes]);

  const groups = useMemo(() => {
    const g: Record<ExpeditionStage, Order[]> = { pick: [], carrier: [], motoboy: [], route: [] };
    for (const o of [...orders].sort((a, b) => a.createdAt - b.createdAt)) {
      const s = expeditionStage(o, routeOf.has(o.id));
      if (s) g[s].push(o);
    }
    g.pick.sort((a, b) => (skips[a.id] ?? 0) - (skips[b.id] ?? 0));
    return g;
  }, [orders, routeOf, skips]);

  const sent = useMemo(() => {
    const byId = new Map(orders.map((o) => [o.id, o]));
    return sentIds
      .map((id) => byId.get(id))
      .filter((o): o is Order => !!o && ["dispatched", "delivering", "delivered"].includes(o.status));
  }, [orders, sentIds]);

  const saveSkips = (next: Record<string, number>) => {
    setSkips(next);
    try {
      localStorage.setItem(SKIP_KEY, JSON.stringify(next));
    } catch {
      /* só um conforto deste aparelho */
    }
  };
  // Esquece os pulados que já saíram da fila.
  useEffect(() => {
    if (isLoading || orders.length === 0) return;
    const ids = new Set(groups.pick.map((o) => o.id));
    if (Object.keys(skips).some((id) => !ids.has(id)))
      saveSkips(Object.fromEntries(Object.entries(skips).filter(([id]) => ids.has(id))));
  }, [groups.pick, isLoading]);

  const go = (s: Step | null) => {
    setStep(s);
    setQueueOpen(false);
    setCurrentId(null);
    setChecked(new Set(s === "motoboy" ? groups.motoboy.map((o) => o.id) : []));
  };

  // Acabou uma etapa: segue direto para a próxima que tem pedidos (Separar → Despachar → Montar rota).
  // Só segue quando a lista esvazia nesta tela (não ao desfazer nem ao abrir uma etapa vazia).
  const stageCount = useRef<{ step: Step | null; count: number; pending: boolean }>({
    step: null,
    count: 0,
    pending: false,
  });
  useEffect(() => {
    const t = stageCount.current;
    const count = step === "pick" || step === "carrier" ? groups[step].length : 0;
    if (t.step !== step) Object.assign(t, { step, count, pending: false });
    else {
      if (t.count > 0 && count === 0) t.pending = true;
      if (count > 0) t.pending = false;
      t.count = count;
    }
    if (!t.pending || panel || busy) return;
    if (step !== "pick" && step !== "carrier") return;
    t.pending = false;
    const next = step === "pick" && groups.carrier.length ? "carrier" : groups.motoboy.length ? "motoboy" : null;
    if (!next) return;
    go(next);
    toast.success(
      `${step === "pick" ? "Separação concluída" : "Despacho concluído"} · agora ${STAGE_TEXT[next]}`,
    );
  }, [step, panel, busy, groups]);

  const nextAfter = (id: string) => {
    const i = groups.pick.findIndex((o) => o.id === id);
    return (groups.pick[i + 1] ?? groups.pick.find((o) => o.id !== id))?.id ?? null;
  };

  const pick = async (o: Order) => {
    const next = nextAfter(o.id);
    const before = skips;
    setCurrentId(next);
    if (skips[o.id]) {
      const { [o.id]: _gone, ...rest } = skips;
      saveSkips(rest);
    }
    try {
      await setPicked.mutateAsync({ id: o.id, pickedItems: pickSignature(o.items) });
      toast.success(`Separado: ${orderDisplayName(o)}`, {
        action: {
          label: "Desfazer",
          onClick: () => {
            saveSkips(before);
            // Se já tinha seguido para a próxima etapa, volta para Separar.
            setStep("pick");
            setQueueOpen(false);
            setCurrentId(o.id);
            void unpick(o, false);
          },
        },
      });
    } catch (e: any) {
      setCurrentId(o.id);
      saveSkips(before);
      toast.error(friendlyError(e, "Não foi possível marcar como separado"));
    }
  };

  const unpick = async (o: Order, tell = true) => {
    try {
      await setPicked.mutateAsync({ id: o.id, pickedItems: null });
      setChecked((c) => new Set([...c].filter((id) => id !== o.id)));
      if (tell) toast.success(`${orderDisplayName(o)} voltou para Separar`);
    } catch (e: any) {
      toast.error(friendlyError(e, "Não foi possível desfazer"));
    }
  };

  const skip = (o: Order) => {
    const before = skips;
    setCurrentId(nextAfter(o.id));
    saveSkips({ ...skips, [o.id]: Math.max(0, ...Object.values(skips)) + 1 });
    toast(`${orderDisplayName(o)} foi para o fim da fila`, {
      action: {
        label: "Desfazer",
        onClick: () => {
          saveSkips(before);
          setCurrentId(o.id);
        },
      },
    });
  };

  const pickAll = async (list: Order[]) => {
    setBusy(true);
    const failed: string[] = [];
    for (const o of list) {
      try {
        await setPicked.mutateAsync({ id: o.id, pickedItems: pickSignature(o.items) });
      } catch {
        failed.push(orderDisplayName(o));
      }
    }
    setBusy(false);
    setPanel(null);
    const ok = list.length - failed.length;
    if (ok) toast.success(ok === 1 ? "1 pedido separado" : `${ok} pedidos separados`);
    if (failed.length) toast.error(`Não foi possível separar: ${failed.join(", ")}`);
  };

  const codeOf = (o: Order) => (codes[o.id] ?? o.trackingCode ?? "").trim().toUpperCase();

  const send = async (list: Order[], withoutCode = false) => {
    const used = new Map(orders.filter((o) => o.trackingCode).map((o) => [o.trackingCode!.trim().toUpperCase(), o.id]));
    const repeated = repeatedCodes(list.map(codeOf));
    const taken = list.find((o) => used.has(codeOf(o)) && used.get(codeOf(o)) !== o.id);
    if (!withoutCode && (repeated.size || taken)) {
      toast.error(
        repeated.size ? "O mesmo rastreio está em dois pedidos" : "Este rastreio já foi usado em outro pedido",
      );
      const bad = list.find((o) => repeated.has(codeOf(o))) ?? taken;
      if (bad) codeInputs.current[bad.id]?.focus();
      return;
    }
    setBusy(true);
    const done: Order[] = [];
    const failed: string[] = [];
    const usedCodes: Record<string, string> = {};
    for (const o of list) {
      try {
        const code = withoutCode ? "" : codeOf(o);
        await dispatch.mutateAsync({ id: o.id, trackingCode: code });
        usedCodes[o.id] = code;
        done.push(o);
      } catch {
        failed.push(orderDisplayName(o));
      }
    }
    setBusy(false);
    if (failed.length) toast.error(`Não foi possível despachar: ${failed.join(", ")}`);
    if (done.length) {
      setCodes((c) => Object.fromEntries(Object.entries(c).filter(([id]) => !done.some((o) => o.id === id))));
      setPanel({ kind: "notify", orders: done, codes: usedCodes });
    }
  };

  const createRoute = async (list: Order[], form: { delivererId: string; name: string; routeDate: string }) => {
    const free = list.filter((o) => !routeOf.has(o.id));
    if (free.length < list.length) toast.error("Um dos pedidos já está em outra rota e ficou de fora");
    if (!free.length) return;
    setBusy(true);
    try {
      const route = await save.mutateAsync({
        route: { ...form, released: true },
        stops: free.map((o, position) => ({
          orderId: o.id,
          clientName: o.clientName,
          whatsapp: o.clientPhone || clientOf(o)?.whatsapp || "",
          address: orderAddress(o, clientOf(o)),
          amount: o.total ?? 0,
          paymentMethod: o.paymentMethod ?? null,
          installments: o.installments ?? null,
          position,
          done: false,
          notes: "",
        })),
      });
      setChecked(new Set());
      setPanel({ kind: "routeDone", orders: free, route });
    } catch (e: any) {
      toast.error(friendlyError(e, "Não foi possível criar a rota. Confira em Rotas antes de tentar de novo."));
    } finally {
      setBusy(false);
    }
  };

  const printList = (list: Order[]) => {
    const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
    const w = window.open("", "_blank", "width=720,height=800");
    if (!w) return toast.error("Libere as janelas do navegador para imprimir");
    w.document.write(
      `<!doctype html><meta charset="utf-8"><title>Lista de separação</title><style>body{font:15px/1.5 system-ui,sans-serif;margin:32px}h1{font-size:20px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:18px 0}td{border-bottom:1px solid #ccc;padding:8px 4px}td:first-child{font-size:20px;font-weight:700;width:64px}small{color:#555}</style><h1>Lista de separação</h1><small>${ordersText(list.length)} · ${new Date().toLocaleString("pt-BR")}</small><table>${pickList(
        list,
      )
        .map((i) => `<tr><td>${i.quantity}x</td><td>${esc(i.name)}<br><small>${esc(i.kind)}</small></td></tr>`)
        .join("")}</table>`,
    );
    w.document.close();
    w.focus();
    w.print();
  };

  const detail = detailId ? (orders.find((o) => o.id === detailId) ?? null) : null;
  const rowMenu = (o: Order, extra?: ReactNode) => (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`Mais ações de ${orderDisplayName(o)}`} className={iconBtn}>
          <MoreHorizontal className="h-4 w-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56 rounded-[10px] p-1.5">
        <DropdownMenuItem onClick={() => setDetailId(o.id)} className="gap-2.5 py-2 font-semibold">
          <Eye className="h-4 w-4" /> Ver pedido
        </DropdownMenuItem>
        {extra}
        <DropdownMenuItem onClick={() => void unpick(o)} className="gap-2.5 py-2 font-semibold">
          <Undo2 className="h-4 w-4" /> Voltar para separar
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const overlays = (
    <>
      <ExpeditionPanel
        panel={panel}
        busy={busy}
        deliverers={deliverers.filter((d) => d.active)}
        clientOf={clientOf}
        onClose={() => {
          setPanel(null);
          if (panel?.kind === "routeDone" && groups.motoboy.length === 0) go(null);
        }}
        onPrint={printList}
        onPickAll={pickAll}
        onCreateRoute={createRoute}
      />
      {detailId && (
        <OrderDetailView
          order={detail}
          loading={isLoading}
          settings={settings}
          onEdit={(o) => navigate({ to: "/admin/pedidos/$orderId", params: { orderId: o.id } })}
          onDelete={(o) => navigate({ to: "/admin/pedidos/$orderId", params: { orderId: o.id } })}
          onClose={() => setDetailId(null)}
        />
      )}
    </>
  );

  if (step === "routes")
    return (
      <Suspense fallback={<Loader2 className="mx-auto mt-24 h-6 w-6 animate-spin text-muted-foreground" />}>
        <RoutesTab onBack={() => go(null)} />
      </Suspense>
    );

  if (isLoading || routesLoading)
    return (
      <div className="grid min-h-[40vh] place-items-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );

  const top = (title: string, count: number, right?: ReactNode, back: () => void = () => go(null)) => (
    <div className="flex items-center gap-3">
      <button type="button" onClick={back} aria-label="Voltar" className={cn(iconBtn, "border border-border bg-card")}>
        <ArrowLeft className="h-4 w-4" />
      </button>
      <h1 className="min-w-0 flex-1 truncate font-display text-2xl font-extrabold tracking-tight text-foreground">
        {title}
      </h1>
      {right ?? <span className="num text-sm text-muted-foreground">{ordersText(count)}</span>}
    </div>
  );
  const empty = (
    <div className={cn(box, "mt-6 grid justify-items-center gap-4 px-6 py-14 text-center")}>
      <PackageCheck className="h-8 w-8 text-success" />
      <p className="text-lg font-bold text-foreground">Tudo certo por aqui</p>
      <Button onClick={() => go(null)} className={cn(mainBtn, "px-5")}>
        Voltar para a Expedição
      </Button>
    </div>
  );

  /* ---------- Separar ---------- */
  if (step === "pick") {
    const list = groups.pick;
    const o = list.find((x) => x.id === currentId) ?? list[0];
    const queueBtn = (
      <button
        type="button"
        onClick={() => setQueueOpen(!queueOpen)}
        aria-expanded={queueOpen}
        aria-label={`${queueOpen ? "Fechar" : "Abrir"} a fila, ${ordersText(list.length)}`}
        title={queueOpen ? "Fechar a fila" : "Abrir a fila"}
        className={cn(
          "flex h-10 items-center gap-2.5 rounded-[10px] border px-3.5 transition-colors",
          queueOpen
            ? "border-primary bg-primary/15 text-primary"
            : "border-border bg-card text-foreground hover:bg-accent",
        )}
      >
        {queueOpen ? <X className="h-4 w-4" /> : <ListOrdered className="h-4 w-4" />}
        <b className="num text-[13px]">{list.length}</b>
      </button>
    );
    return (
      <div className="mx-auto max-w-[760px]">
        {!o ? (
          <>
            {top("Separar produtos", 0)}
            {empty}
          </>
        ) : queueOpen ? (
          <>
            {top("Fila", list.length, queueBtn, () => setQueueOpen(false))}
            <div className="mb-3.5 mt-5 flex items-center gap-3">
              <span className="min-w-0 flex-1 text-sm text-muted-foreground">Escolha o pedido para separar</span>
              <Button
                variant="outline"
                onClick={() => setPanel({ kind: "list", orders: list })}
                className="h-10 rounded-[10px] font-bold"
              >
                <ListChecks className="mr-2 h-4 w-4" /> Lista de separação
              </Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {list.map((x) => (
                <button
                  key={x.id}
                  type="button"
                  aria-current={x.id === o.id ? "true" : undefined}
                  onClick={() => {
                    setCurrentId(x.id);
                    setQueueOpen(false);
                  }}
                  className={cn(
                    box,
                    "grid min-w-0 gap-3.5 p-4 text-left transition-colors hover:border-muted-foreground/60",
                    x.id === o.id && "border-primary",
                  )}
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <Who o={x} city={cityOf(x)} />
                    <span title={isCarrier(x) ? "Transportadora" : "Motoboy"} className="text-muted-foreground">
                      {isCarrier(x) ? <Truck className="h-4 w-4" /> : <Bike className="h-4 w-4" />}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <Thumbs items={x.items} size="h-9 w-9" />
                    </span>
                    {skips[x.id] ? (
                      <span className="text-[13px] font-semibold text-warning">Pulado</span>
                    ) : (
                      <span className="text-[13px] text-muted-foreground">{unitsText(x)}</span>
                    )}
                  </span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            {top("Separar produtos", list.length, queueBtn)}
            <div className={cn(box, "mt-5 p-4 sm:p-6")}>
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary/15 text-[13px] font-bold text-primary">
                  {initials(orderDisplayName(o))}
                </span>
                <Who o={o} city={cityOf(o)} onOpen={() => setDetailId(o.id)} />
                <button
                  type="button"
                  onClick={() => skip(o)}
                  disabled={list.length < 2}
                  title="Pular este pedido"
                  aria-label="Pular este pedido"
                  className={iconBtn}
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1">
                <Marks o={o} />
                {skips[o.id] && <span className="text-[13px] font-semibold text-warning">Pulado</span>}
              </div>
              {o.notes?.trim() && (
                <p className="mt-3.5 whitespace-pre-line break-words rounded-[10px] bg-secondary px-3.5 py-2.5 text-sm text-foreground">
                  {o.notes.trim()}
                </p>
              )}
              <ul className="my-5 grid gap-2.5">
                {o.items.map((i, n) => (
                  <li key={i.id ?? n} className="flex min-w-0 items-center gap-4">
                    <Thumb image={i.productImage} size="h-16 w-16" />
                    <b className="num w-10 shrink-0 text-xl text-foreground">{i.quantity}x</b>
                    <span className="min-w-0">
                      <span className="block break-words text-[15px] font-bold text-foreground">{pickItemName(i)}</span>
                      <span className="text-sm text-muted-foreground">{pickItemKind(i)}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <Button onClick={() => void pick(o)} className={cn(mainBtn, "h-12 w-full text-[15px]")}>
                Separado
              </Button>
            </div>
          </>
        )}
        {overlays}
      </div>
    );
  }

  /* ---------- Despachar ---------- */
  if (step === "carrier") {
    const list = groups.carrier;
    const ready = list.filter((o) => codeOf(o));
    const repeated = repeatedCodes(list.map(codeOf));
    return (
      <div className="mx-auto max-w-[860px]">
        {top("Despachar", list.length)}
        {!list.length ? (
          empty
        ) : (
          <>
            <div className={cn(box, "my-5 divide-y divide-border")}>
              {list.map((o, n) => (
                <div key={o.id} className="flex flex-wrap items-center gap-x-3 gap-y-3 p-4">
                  <div className="flex min-w-0 flex-1 basis-56 items-center gap-3">
                    <Who o={o} city={cityOf(o)} onOpen={() => setDetailId(o.id)} />
                  </div>
                  {(!o.paymentReceived || o.freightPending) && <Marks o={o} delivery={false} />}
                  <div className="flex w-full items-center gap-1.5 sm:w-auto">
                    <Input
                      ref={(el) => {
                        codeInputs.current[o.id] = el;
                      }}
                      value={codes[o.id] ?? o.trackingCode ?? ""}
                      onChange={(e) => setCodes((c) => ({ ...c, [o.id]: e.target.value }))}
                      onKeyDown={(e) => {
                        if (e.key !== "Enter") return;
                        e.preventDefault();
                        const next = list[n + 1];
                        if (next) codeInputs.current[next.id]?.focus();
                        else document.getElementById("exp-dispatch")?.focus();
                      }}
                      maxLength={60}
                      autoComplete="off"
                      placeholder="Código de rastreio"
                      aria-label={`Código de rastreio de ${orderDisplayName(o)}`}
                      aria-invalid={repeated.has(codeOf(o))}
                      className={cn(
                        "num h-11 min-w-0 flex-1 rounded-[10px] uppercase placeholder:normal-case sm:w-56 sm:flex-none",
                        repeated.has(codeOf(o)) && "border-destructive",
                      )}
                    />
                    <button
                      type="button"
                      title="Copiar dados da etiqueta"
                      aria-label={`Copiar dados da etiqueta de ${orderDisplayName(o)}`}
                      onClick={() => void copy(labelText(o, clientOf(o)), "Dados da etiqueta copiados")}
                      className={iconBtn}
                    >
                      <Copy className="h-4 w-4" />
                    </button>
                    {rowMenu(
                      o,
                      <DropdownMenuItem
                        disabled={busy}
                        onClick={() => void send([o], true)}
                        className="gap-2.5 py-2 font-semibold"
                      >
                        <Send className="h-4 w-4" /> Despachar sem rastreio
                      </DropdownMenuItem>,
                    )}
                  </div>
                </div>
              ))}
            </div>
            <Button
              id="exp-dispatch"
              disabled={busy || !ready.length}
              onClick={() => void send(ready)}
              className={cn(mainBtn, "h-12 w-full text-[15px]")}
            >
              {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Send className="mr-2 h-4 w-4" />}
              {ready.length ? `Despachar ${ready.length}` : "Despachar"}
            </Button>
          </>
        )}
        {overlays}
      </div>
    );
  }

  /* ---------- Montar rota ---------- */
  if (step === "motoboy") {
    const list = groups.motoboy;
    const chosen = list.filter((o) => checked.has(o.id));
    const all = chosen.length === list.length;
    return (
      <div className="mx-auto max-w-[860px]">
        {top("Montar rota", list.length)}
        {!list.length ? (
          empty
        ) : (
          <>
            <div className={cn(box, "my-5 divide-y divide-border")}>
              <label className="flex cursor-pointer items-center gap-3.5 px-4 py-3 text-sm font-semibold text-muted-foreground">
                <Checkbox
                  checked={all ? true : chosen.length ? "indeterminate" : false}
                  onCheckedChange={() => setChecked(new Set(all ? [] : list.map((o) => o.id)))}
                />
                Selecionar todos
              </label>
              {list.map((o) => (
                <div key={o.id} className="flex items-center gap-3.5 p-4">
                  <Checkbox
                    checked={checked.has(o.id)}
                    aria-label={`Selecionar ${orderDisplayName(o)}`}
                    onCheckedChange={() =>
                      setChecked((c) => {
                        const n = new Set(c);
                        if (!n.delete(o.id)) n.add(o.id);
                        return n;
                      })
                    }
                  />
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1.5">
                    <div className="flex min-w-0 flex-1 basis-40">
                      <Who
                        o={o}
                        city={[o.deliveryNeighborhood, cityOf(o)].filter(Boolean).join(", ")}
                        onOpen={() => setDetailId(o.id)}
                      />
                    </div>
                    {!o.deliveryType && (
                      <span className="text-[13px] font-semibold text-warning">Entrega a definir</span>
                    )}
                    <Marks o={o} delivery={false} />
                  </div>
                  {rowMenu(o)}
                </div>
              ))}
            </div>
            <Button
              disabled={busy || !chosen.length}
              onClick={() => setPanel({ kind: "route", orders: chosen })}
              className={cn(mainBtn, "h-12 w-full text-[15px]")}
            >
              <Bike className="mr-2 h-4 w-4" />
              {chosen.length ? `Criar rota com ${chosen.length}` : "Selecione os pedidos"}
            </Button>
          </>
        )}
        {overlays}
      </div>
    );
  }

  /* ---------- Início ---------- */
  const skipped = groups.pick.filter((o) => skips[o.id]).length;
  const cards = [
    {
      step: "pick" as const,
      icon: PackageCheck,
      list: groups.pick,
      title: "Separar produtos",
      text: `Pedidos confirmados${skipped ? ` · ${skipped} ${skipped > 1 ? "pulados" : "pulado"}` : ""}`,
      action: "Começar a separar",
    },
    {
      step: "carrier" as const,
      icon: Truck,
      list: groups.carrier,
      title: "Despachar",
      text: "Pacotes para a transportadora",
      action: "Informar rastreios",
    },
    {
      step: "motoboy" as const,
      icon: Bike,
      list: groups.motoboy,
      title: "Montar rota",
      text: "Pacotes para o motoboy",
      action: "Montar rota",
    },
  ];
  const q = normalizeText(query);
  const found = q
    ? (Object.keys(groups) as ExpeditionStage[]).flatMap((s) =>
        groups[s]
          .filter((o) => normalizeText(orderDisplayName(o)).includes(q) || normalizeText(orderCode(o)).includes(q))
          .map((o) => ({ o, s })),
      )
    : [];
  const openFound = (o: Order, s: ExpeditionStage) => {
    setQuery("");
    if (s === "route") return setDetailId(o.id);
    go(s);
    if (s === "pick") setCurrentId(o.id);
  };
  const rows = (list: Order[], side: (o: Order) => ReactNode) => (
    <div className={cn(box, "divide-y divide-border")}>
      {list.map((o) => (
        <div key={o.id} className="flex items-center gap-3.5 p-4">
          <Who o={o} city={cityOf(o)} onOpen={() => setDetailId(o.id)} />
          <span className="hidden sm:block">
            <Thumbs items={o.items} size="h-9 w-9" />
          </span>
          <span className="shrink-0 text-right text-[13px] font-semibold text-muted-foreground">{side(o)}</span>
        </div>
      ))}
    </div>
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2.5">
        <h1 className="mr-auto font-display text-2xl font-extrabold tracking-tight text-foreground">Expedição</h1>
        <div className="relative order-last w-full sm:order-none sm:w-64">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar cliente"
            aria-label="Buscar cliente"
            className="h-11 rounded-[10px] border-border bg-card pl-10"
          />
        </div>
        <Button variant="outline" onClick={() => go("routes")} className={mainBtn}>
          <RouteIcon className="mr-2 h-4 w-4" /> Rotas
        </Button>
      </div>

      {q ? (
        found.length ? (
          <div className={cn(box, "divide-y divide-border")}>
            {found.map(({ o, s }) => (
              <button
                key={o.id}
                type="button"
                onClick={() => openFound(o, s)}
                className="flex w-full items-center gap-3.5 p-4 text-left hover:bg-accent/40"
              >
                <Who o={o} city={cityOf(o)} />
                <span className="text-right text-[13px] font-semibold text-muted-foreground">{STAGE_TEXT[s]}</span>
              </button>
            ))}
          </div>
        ) : (
          <div className={cn(box, "p-10 text-center text-sm text-muted-foreground")}>
            Nenhum pedido na Expedição com esse nome.
          </div>
        )
      ) : (
        <>
          <div className="grid gap-3.5 md:grid-cols-3">
            {cards.map((c) => (
              <section key={c.step} className={cn(box, "flex flex-col p-5")}>
                <div className="flex items-center justify-between">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary/15 text-primary">
                    <c.icon className="h-5 w-5" />
                  </span>
                  <span className="num text-[32px] font-extrabold leading-none text-foreground">{c.list.length}</span>
                </div>
                <h2 className="mt-4 text-lg font-bold text-foreground">{c.title}</h2>
                <p className="text-sm text-muted-foreground">{c.text}</p>
                <div className="my-4 hidden min-h-11 items-center md:flex">
                  <Thumbs items={c.list.flatMap((o) => o.items)} max={4} />
                </div>
                <Button
                  disabled={!c.list.length}
                  onClick={() => go(c.step)}
                  className={cn(mainBtn, "mt-4 w-full md:mt-auto")}
                >
                  {c.action}
                </Button>
              </section>
            ))}
          </div>

          {groups.route.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-foreground">Em rota, aguardando entregador</h2>
              {rows(groups.route, (o) => routeOf.get(o.id)?.name ?? "Rota")}
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-lg font-bold text-foreground">Enviados hoje</h2>
            {sent.length ? (
              rows(sent, (o) => (
                <>
                  <span className={o.status === "delivered" ? "text-success" : undefined}>
                    {orderStatusLabel(o.status)}
                  </span>
                  {o.trackingCode && <span className="num block font-normal">{o.trackingCode}</span>}
                </>
              ))
            ) : (
              <div className={cn(box, "p-8 text-center text-sm text-muted-foreground")}>Nada enviado ainda.</div>
            )}
          </section>
        </>
      )}
      {overlays}
    </div>
  );
}

/** Painel lateral: lista de separação, criar rota e avisar clientes. */
function ExpeditionPanel({
  panel,
  busy,
  deliverers,
  clientOf,
  onClose,
  onPrint,
  onPickAll,
  onCreateRoute,
}: {
  panel: Panel;
  busy: boolean;
  deliverers: { id: string; name: string }[];
  clientOf: (o: Order) => Client | null;
  onClose: () => void;
  onPrint: (l: Order[]) => void;
  onPickAll: (l: Order[]) => void;
  onCreateRoute: (l: Order[], f: { delivererId: string; name: string; routeDate: string }) => void;
}) {
  const [delivererId, setDelivererId] = useState("");
  const [name, setName] = useState("");
  const [routeDate, setRouteDate] = useState(todayIso());
  const [order, setOrder] = useState<Order[]>([]);
  const [notified, setNotified] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!panel) return;
    if (panel.kind === "route") {
      setDelivererId(deliverers.length === 1 ? deliverers[0].id : "");
      setName(`Rota ${new Date().toLocaleDateString("pt-BR")}`);
      setRouteDate(todayIso());
      setOrder(panel.orders);
    }
    if (panel.kind === "notify" || panel.kind === "routeDone") setNotified(new Set());
  }, [panel]);

  const move = (i: number, d: number) =>
    setOrder((l) => {
      const n = [...l];
      [n[i], n[i + d]] = [n[i + d], n[i]];
      return n;
    });

  const message = (o: Order) => {
    const hi = `Olá${o.clientName ? `, ${o.clientName.split(" ")[0]}` : ""}!`;
    const link = `Acompanhe por aqui: ${orderTrackingLink(o.id)}`;
    if (panel?.kind === "routeDone") {
      const [y, m, d] = panel.route.routeDate.split("-");
      const when = panel.route.routeDate === todayIso() ? "de hoje" : `do dia ${d}/${m}/${y}`;
      return `${hi} Seu pedido da Auravit está separado e entrou na rota de entrega ${when}.\n\n${link}`;
    }
    const code = panel?.kind === "notify" ? panel.codes[o.id] : "";
    return `${hi} Seu pedido da Auravit foi despachado.${code ? `\n\nCódigo de rastreio: ${code}` : ""}\n\n${link}`;
  };

  const notifyRows = (list: Order[]) => (
    <>
      <p className="mb-2 text-sm text-muted-foreground">
        Abre a mensagem pronta no WhatsApp.
        {panel?.kind === "notify" &&
          " Se o WhatsApp automático estiver ligado, o cliente já recebe o aviso do status sozinho."}
      </p>
      {list.map((o) => {
        const href = waLink(o.clientPhone || clientOf(o)?.whatsapp, message(o));
        return (
          <div key={o.id} className="flex items-center gap-3 border-b border-border py-3 last:border-0">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-bold text-foreground">{orderDisplayName(o)}</p>
              <p className="num truncate text-[13px] text-muted-foreground">
                {panel?.kind === "notify"
                  ? panel.codes[o.id]
                    ? `Rastreio ${panel.codes[o.id]}`
                    : "Sem rastreio"
                  : "Motoboy"}
              </p>
            </div>
            {href ? (
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                onClick={() => setNotified((s) => new Set(s).add(o.id))}
                className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-border px-3.5 text-sm font-bold text-success hover:bg-accent"
              >
                {notified.has(o.id) ? <Check className="h-4 w-4" /> : <MessageCircle className="h-4 w-4" />}
                {notified.has(o.id) ? "Aberto" : "Avisar"}
              </a>
            ) : (
              <span className="text-[13px] text-muted-foreground">Sem WhatsApp</span>
            )}
          </div>
        );
      })}
    </>
  );

  const field =
    "h-11 w-full rounded-[10px] border border-border bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40 [&>option]:bg-popover";
  const title =
    panel?.kind === "list"
      ? "Lista de separação"
      : panel?.kind === "route"
        ? "Criar rota"
        : panel?.kind === "routeDone"
          ? "Rota criada"
          : "Avisar clientes";

  return (
    <Sheet open={!!panel} onOpenChange={(v) => !v && !busy && onClose()}>
      <SheetContent className="admin-shell-content flex w-full flex-col gap-0 border-border bg-card p-0 text-foreground sm:max-w-[440px]">
        <header className="border-b border-border px-5 py-5 pr-12">
          <SheetTitle className="text-lg font-bold">{title}</SheetTitle>
          <SheetDescription className="num text-[13px]">
            {panel ? ordersText(panel.orders.length) : ""}
          </SheetDescription>
        </header>
        <div className="custom-scrollbar min-h-0 flex-1 overflow-y-auto px-5 py-4">
          {panel?.kind === "list" &&
            pickList(panel.orders).map((i) => (
              <div key={i.key} className="flex items-center gap-3.5 border-b border-border py-3 last:border-0">
                <Thumb image={i.image} />
                <span className="min-w-0 flex-1">
                  <span className="block break-words text-sm font-bold">{i.name}</span>
                  <span className="text-[13px] text-muted-foreground">{i.kind}</span>
                </span>
                <b className="num text-[22px]">{i.quantity}x</b>
              </div>
            ))}
          {panel?.kind === "route" && (
            <div className="grid gap-4">
              <label className="grid gap-1.5 text-[13px] font-semibold text-muted-foreground">
                Entregador
                <select className={field} value={delivererId} onChange={(e) => setDelivererId(e.target.value)}>
                  <option value="">Selecione</option>
                  {deliverers.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="grid gap-1.5 text-[13px] font-semibold text-muted-foreground">
                  Nome da rota
                  <input className={cn(field, "min-w-0")} value={name} onChange={(e) => setName(e.target.value)} />
                </label>
                <label className="grid gap-1.5 text-[13px] font-semibold text-muted-foreground">
                  Data
                  <input
                    type="date"
                    className={cn(field, "min-w-0")}
                    value={routeDate}
                    onChange={(e) => setRouteDate(e.target.value)}
                  />
                </label>
              </div>
              <div>
                <h3 className="mb-1 mt-2 text-[15px] font-bold">Entregas</h3>
                {order.map((o, i) => {
                  const address = orderAddress(o, clientOf(o));
                  return (
                    <div key={o.id} className="flex items-center gap-3 border-b border-border py-3 last:border-0">
                      <b className="num w-5 text-primary">{i + 1}</b>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-bold">{orderDisplayName(o)}</span>
                        <span
                          className={cn(
                            "block break-words text-[13px]",
                            address ? "text-muted-foreground" : "text-warning",
                          )}
                        >
                          {address || "Sem endereço"}
                        </span>
                        <span className="num text-[13px] text-muted-foreground">
                          {o.paymentReceived ? "Pago" : `Cobrar ${brl(o.total)}`}
                        </span>
                      </span>
                      <span className="flex flex-col">
                        <button
                          type="button"
                          disabled={i === 0}
                          onClick={() => move(i, -1)}
                          aria-label={`Subir ${orderDisplayName(o)}`}
                          className="tap grid h-8 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent disabled:opacity-30"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          disabled={i === order.length - 1}
                          onClick={() => move(i, 1)}
                          aria-label={`Descer ${orderDisplayName(o)}`}
                          className="tap grid h-8 w-9 place-items-center rounded-lg text-muted-foreground hover:bg-accent disabled:opacity-30"
                        >
                          ↓
                        </button>
                      </span>
                    </div>
                  );
                })}
              </div>
              <p className="text-[13px] text-muted-foreground">
                O status muda para Motoboy quando o entregador iniciar a rota.
              </p>
            </div>
          )}
          {panel?.kind === "routeDone" && (
            <>
              <Button
                onClick={() => void copy(buildRouteLink(panel.route), "Link do entregador copiado")}
                className={cn(mainBtn, "mb-6 w-full")}
              >
                <Copy className="mr-2 h-4 w-4" /> Copiar link do entregador
              </Button>
              <h3 className="mb-2 text-[15px] font-bold">Avisar clientes</h3>
              {notifyRows(panel.orders)}
            </>
          )}
          {panel?.kind === "notify" && notifyRows(panel.orders)}
        </div>
        <footer className="flex gap-2.5 border-t border-border p-4">
          {panel?.kind === "list" ? (
            <>
              <Button variant="outline" onClick={() => onPrint(panel.orders)} className={mainBtn}>
                <Printer className="mr-2 h-4 w-4" /> Imprimir
              </Button>
              <Button disabled={busy} onClick={() => onPickAll(panel.orders)} className={cn(mainBtn, "flex-1")}>
                {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />} Marcar todos separados
              </Button>
            </>
          ) : panel?.kind === "route" ? (
            <Button
              disabled={busy || !delivererId || !routeDate}
              onClick={() => onCreateRoute(order, { delivererId, name, routeDate })}
              className={cn(mainBtn, "w-full")}
            >
              {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {delivererId ? "Criar rota" : "Escolha o entregador"}
            </Button>
          ) : (
            <Button variant="outline" onClick={onClose} className={cn(mainBtn, "w-full")}>
              Concluir
            </Button>
          )}
        </footer>
      </SheetContent>
    </Sheet>
  );
}
