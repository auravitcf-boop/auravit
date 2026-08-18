import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listRoutes, saveRoute, deleteRoute, setRouteReleased, setStopDone, getMyDeliverer, updateRouteSecurity,
  updateStopPayment, type RouteInput, type StopInput,
} from "@/services/routes";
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

export function useRouteMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["delivery-routes"] });
  return {
    save: useMutation({
      mutationFn: ({ route, stops }: { route: RouteInput; stops: StopInput[] }) => saveRoute(route, stops),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: (id: string) => deleteRoute(id), onSuccess: invalidate }),
    release: useMutation({
      mutationFn: ({ id, released }: { id: string; released: boolean }) => setRouteReleased(id, released),
      onSuccess: invalidate,
    }),
    stopDone: useMutation({
      mutationFn: ({ id, done }: { id: string; done: boolean }) => setStopDone(id, done),
      onSuccess: invalidate,
    }),
    updatePayment: useMutation({
      mutationFn: ({ 
        id, 
        method, 
        installments, 
        method2, 
        amount2, 
        installments2 
      }: { 
        id: string; 
        method: PaymentMethod; 
        installments?: number | null;
        method2?: PaymentMethod | null;
        amount2?: number | null;
        installments2?: number | null;
      }) => 
        updateStopPayment(id, method, installments, method2, amount2, installments2),
      onSuccess: invalidate,
    }),
    updateSecurity: useMutation({
      mutationFn: ({ id, token, expiresAt }: { id: string; token: string | null; expiresAt: string | null }) => updateRouteSecurity(id, token, expiresAt),
      onSuccess: invalidate,
    }),
  };
}
