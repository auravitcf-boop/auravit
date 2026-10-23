import { toast } from "sonner";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listRoutes, saveRoute, deleteRoute, setRouteReleased, setRouteArchived, setStopDone, getMyDeliverer, updateRouteSecurity,
  updateStopPayment, type RouteInput, type StopInput,
  startRouteByToken,
} from "@/services/routes";
import { mapRoute } from "@/services/routes";
import { listRoutesByPhone, setStopDoneByPhone, setStopPaymentByPhone, startRouteByPhone } from "@/lib/routes-access.functions";
import { PaymentMethod } from "@/types";

export function useRoutes(id?: string, token?: string) {
  return useQuery({ 
    queryKey: ["delivery-routes", id, token], 
    queryFn: () => listRoutes(id, token), 
    staleTime: 15_000 
  });
}

export function useMyDeliverer() {
  return useQuery({ queryKey: ["my-deliverer"], queryFn: getMyDeliverer, staleTime: 60_000 });
}

export function useRouteMutations(ctx?: { routeId?: string; token?: string }) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["delivery-routes"] });
  return {
    save: useMutation({
      mutationFn: ({ route, stops }: { route: RouteInput; stops: StopInput[] }) => saveRoute(route, stops),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: (id: string) => deleteRoute(id), onSuccess: invalidate }),
    archive: useMutation({
      mutationFn: ({ id, archived }: { id: string; archived: boolean }) => setRouteArchived(id, archived),
      onSuccess: invalidate,
    }),
    release: useMutation({
      mutationFn: ({ id, released }: { id: string; released: boolean }) => setRouteReleased(id, released),
      onSuccess: invalidate,
    }),
    stopDone: useMutation({
      mutationFn: ({ id, done }: { id: string; done: boolean }) => setStopDone(id, done, ctx),
      onSuccess: invalidate,
    }),
    updatePayment: useMutation({
      mutationFn: ({ id, method, installments }: { id: string; method: PaymentMethod; installments?: number | null }) => 
        updateStopPayment(id, method, installments, ctx),
      onSuccess: invalidate,
      onError: (e: any) => { toast.error(e?.message || "Não foi possível salvar o pagamento"); invalidate(); },
    }),
    updateSecurity: useMutation({
      mutationFn: ({ id, token, expiresAt }: { id: string; token: string | null; expiresAt: string | null }) => updateRouteSecurity(id, token, expiresAt),
      onSuccess: invalidate,
    }),
    start: useMutation({
      mutationFn: ({ routeId, token }: { routeId: string; token: string }) => startRouteByToken(routeId, token),
      onSuccess: invalidate,
    }),
  };
}

/* ---------- Acesso do entregador por telefone (sem login) ---------- */

export function useRoutesByPhone(phone?: string) {
  return useQuery({
    queryKey: ["delivery-routes-phone", phone],
    enabled: !!phone,
    retry: false,
    staleTime: 15_000,
    queryFn: async () => {
      const res = await listRoutesByPhone({ data: { phone: phone! } });
      return { delivererName: res.delivererName, routes: (res.routes ?? []).map(mapRoute) };
    },
  });
}

export function usePhoneRouteMutations(phone?: string) {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["delivery-routes-phone"] });
  return {
    start: useMutation({
      mutationFn: ({ routeId }: { routeId: string }) =>
        startRouteByPhone({ data: { phone: phone ?? "", routeId } }),
      onSuccess: invalidate,
    }),
    stopDone: useMutation({
      mutationFn: ({ id, done }: { id: string; done: boolean }) =>
        setStopDoneByPhone({ data: { phone: phone!, stopId: id, done } }),
      onSuccess: invalidate,
    }),
    updatePayment: useMutation({
      mutationFn: ({ id, method, installments }: { id: string; method: PaymentMethod; installments?: number | null }) =>
        setStopPaymentByPhone({ data: { phone: phone!, stopId: id, method, installments: installments ?? null } }),
      onMutate: async ({ id, method, installments }) => {
        await qc.cancelQueries({ queryKey: ["delivery-routes-phone"] });
        qc.setQueriesData({ queryKey: ["delivery-routes-phone"] }, (old: any) => old ? {
          ...old,
          routes: old.routes.map((r: any) => ({ ...r, stops: r.stops.map((s: any) => s.id === id
            ? { ...s, paymentMethod: method, installments: method === "cartao" ? installments ?? null : null } : s) })),
        } : old);
      },
      onSuccess: invalidate,
      onError: (e: any) => { toast.error(e?.message || "Não foi possível salvar o pagamento"); invalidate(); },
    }),
  };
}
