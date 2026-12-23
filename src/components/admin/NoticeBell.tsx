import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bell, BellOff, Check } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { holdNotices, listHeldNotices, noticeTarget, onStatusChange, type HeldNotice } from "@/services/notice-hold";

const RING = 2 * Math.PI * 27;
/** Folga para o clique chegar ao banco antes de a mensagem ser liberada. */
const MARGIN_MS = 1500;

type Phase = "waiting" | "skipped" | "released";

/** Sino do canto: aparece ao mudar o status e deixa não avisar o cliente (igual ao da extensão). */
export function NoticeBell() {
  const [list, setList] = useState<HeldNotice[]>([]);
  const [phase, setPhase] = useState<Phase>("waiting");
  const [busy, setBusy] = useState(false);
  const ring = useRef<SVGCircleElement>(null);
  const waitMs = list.length ? Math.min(...list.map((n) => n.falta_ms)) - MARGIN_MS : 0;

  // A mensagem entra na fila 1 ou 2 segundos depois da mudança: procura até achar.
  useEffect(() => {
    let search = 0;
    const look = async () => {
      const turn = ++search;
      for (let i = 0; i < 8; i++) {
        await new Promise((r) => setTimeout(r, i ? 900 : 500));
        if (turn !== search) return;
        const found = await listHeldNotices().catch(() => [] as HeldNotice[]);
        if (turn !== search) return;
        const usable = found.filter((n) => n.falta_ms > MARGIN_MS);
        if (usable.length) {
          setPhase("waiting");
          setList(usable);
          return;
        }
      }
    };
    const off = onStatusChange(() => void look());
    return () => {
      search++;
      off();
    };
  }, []);

  useEffect(() => {
    if (!list.length) return;
    const wait = phase === "waiting" ? waitMs : phase === "skipped" ? 5000 : 1500;
    const anim =
      phase === "waiting"
        ? ring.current?.animate([{ strokeDashoffset: 0 }, { strokeDashoffset: RING }], { duration: wait, fill: "forwards" })
        : undefined;
    const t = setTimeout(() => (phase === "waiting" ? setPhase("released") : setList([])), wait);
    return () => {
      clearTimeout(t);
      anim?.cancel();
    };
  }, [list, phase, waitMs]);

  // Com uma janela aberta, tocar no sino não pode fechá-la.
  const setButton = useCallback((el: HTMLButtonElement | null) => {
    el?.addEventListener("pointerdown", (e) => e.stopPropagation());
  }, []);

  if (!list.length) return null;
  const who = noticeTarget(list);
  const label =
    phase === "waiting"
      ? `Toque para não avisar ${who}`
      : phase === "skipped"
        ? "Sem aviso · toque para desfazer"
        : "Mensagem liberada";

  const click = async () => {
    if (busy || phase === "released") return;
    const skip = phase === "waiting";
    setBusy(true);
    try {
      const n = await holdNotices(list.map((x) => x.id), skip);
      if (n === 0) {
        toast.error(skip ? "A mensagem já tinha saído" : "Não deu para desfazer");
        setList([]);
      } else {
        if (n < list.length) toast.error(`${list.length - n} já tinha saído`);
        setPhase(skip ? "skipped" : "released");
      }
    } catch {
      toast.error("Não foi possível falar com o site. Tente de novo.");
    } finally {
      setBusy(false);
    }
  };

  const Icon = phase === "waiting" ? Bell : phase === "skipped" ? BellOff : Check;
  return createPortal(
    <button
      ref={setButton}
      type="button"
      onClick={() => void click()}
      disabled={busy}
      className="admin-shell-content pointer-events-auto fixed bottom-[88px] right-4 z-[70] flex items-center gap-3 font-sans md:bottom-7 md:right-7"
    >
      <span
        role="status"
        className="rounded-xl border border-border bg-card px-3.5 py-2.5 text-[13px] font-semibold text-foreground"
      >
        {label}
      </span>
      <span
        className={cn(
          "relative grid h-[60px] w-[60px] shrink-0 place-items-center rounded-full bg-card shadow-xl",
          phase === "skipped" ? "text-[#f7bd5a]" : phase === "released" ? "text-success" : "text-foreground",
        )}
      >
        <svg viewBox="0 0 60 60" aria-hidden="true" className="absolute inset-0 -rotate-90 fill-none" strokeWidth={3}>
          <circle cx={30} cy={30} r={27} className="stroke-border" />
          {phase === "waiting" && (
            <circle ref={ring} cx={30} cy={30} r={27} className="stroke-primary" strokeDasharray={RING} />
          )}
        </svg>
        <Icon className="h-6 w-6" />
      </span>
    </button>,
    document.body,
  );
}
