import { useQuery } from "@tanstack/react-query";
import { AlertCircle, Check, Clock, Link, Monitor, RefreshCw, Truck, User } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { Order } from "@/types";
import { orderCode, orderDisplayName } from "@/utils/format";
import { historyOrigin, HISTORY_MESSAGE_LABEL, type HistoryEvent } from "@/utils/order-history";

const statusLabels: Record<string, string> = {
  pending: "Pendente", waiting_client: "Aguardando cliente", confirmed: "Confirmado",
  delivering: "Saiu para entrega", delivered: "Entregue", dispatched: "Despachado", cancelled: "Cancelado",
};
export function OrderHistoryDialog({ order, open, onClose }: { order: Order | null; open: boolean; onClose: () => void }) {
  const query = useQuery({
    queryKey: ["order-history", order?.id], enabled: open && !!order,
    queryFn: async ({ signal }): Promise<HistoryEvent[]> => {
      if (!order) return [];
      const { data, error } = await supabase.rpc("get_order_history", { _order_id: order.id }).abortSignal(signal);
      if (error) throw error;
      return data as unknown as HistoryEvent[];
    },
    refetchInterval: open ? 15000 : false,
  });
  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) onClose(); }}>
      <DialogContent className="admin-shell-content max-w-[480px] rounded-2xl border-border bg-background p-5 sm:p-6">
        <DialogHeader className="border-b border-border pb-4 text-left">
          <DialogTitle className="text-xl font-extrabold text-foreground">Histórico do pedido</DialogTitle>
          <DialogDescription>{order ? orderCode(order) : ""}</DialogDescription>
        </DialogHeader>
        {order && <div className="flex min-w-0 items-center gap-3 py-2">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground"><User className="h-5 w-5" /></span>
          <div className="min-w-0"><p className="break-words text-sm font-bold text-foreground">{orderDisplayName(order)}</p>
            <p className="text-xs text-muted-foreground">{query.data?.length ?? 0} registros</p></div>
        </div>}
        <div className="max-h-[60dvh] overflow-y-auto pr-1">
          {query.isPending ? <p className="py-8 text-center text-sm text-muted-foreground">Carregando histórico…</p> : query.isError ?
            <div className="py-6 text-center"><p className="text-sm text-muted-foreground">Não foi possível carregar o histórico.</p><Button variant="ghost" onClick={() => void query.refetch()} className="mt-2 gap-2"><RefreshCw className="h-4 w-4" />Tentar novamente</Button></div> :
            <ol>{query.data?.map((event, index, events) => {
              const SourceIcon = event.source === "admin" ? Monitor : event.source === "client" ? Link : event.source === "route" || event.source === "carrier" ? Truck : User;
              const MessageIcon = event.messageState === "sent" ? Check : event.messageState === "failed" ? AlertCircle : Clock;
              return <li key={event.id} className="relative pb-7 pl-7">
                {index < events.length - 1 && <span className="absolute bottom-0 left-[5px] top-4 w-px bg-border" />}
                <span className={cn("absolute left-0 top-1.5 h-[11px] w-[11px] rounded-full", event.status === "delivered" ? "bg-success" : "bg-primary")} />
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
                  <h3 className="text-sm font-bold text-foreground">{statusLabels[event.status] ?? event.status}</h3>
                  <time className="shrink-0 text-[11px] text-muted-foreground" dateTime={event.createdAt}>{new Date(event.createdAt).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}</time>
                </div>
                {event.eventType === "snapshot" ? <p className="mt-2 text-xs text-muted-foreground">Situação inicial registrada</p> :
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5" title={event.actor ?? historyOrigin(event.source)}><SourceIcon className="h-3.5 w-3.5" />{historyOrigin(event.source)}</span>
                    <span title="Resultado da mensagem ao cliente" className={cn("inline-flex items-center gap-1.5", event.messageState === "sent" && "text-success", event.messageState === "failed" && "text-destructive")}><MessageIcon className="h-3.5 w-3.5" />{HISTORY_MESSAGE_LABEL[event.messageState]}</span>
                  </div>}
              </li>;
            })}</ol>}
        </div>
      </DialogContent>
    </Dialog>
  );
}