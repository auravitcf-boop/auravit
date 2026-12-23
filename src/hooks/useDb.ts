import { announceStatusChange } from "@/services/notice-hold";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo } from "react";
import {
  listProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  listCategories,
  listCatalogCategories,
  createCatalogCategory,
  updateCatalogCategory,
  deleteCatalogCategory,
  setCatalogCategoryOrder,
  createCategory,
  renameCategory,
  deleteCategory,
  listSubcategories,
  createSubcategory,
  renameSubcategory,
  deleteSubcategory,
  listBrands,
  listBrandRows,
  createBrand,
  setBrandCategory,
  renameBrand,
  deleteBrand,
  listClients,
  upsertClient,
  deleteClient,
  listOrders,
  createOrder,
  updateOrder,
  updateOrderStatus,
  setOrderPicked,
  dispatchOrder,
  listSentToday,
  updateOrderFollowUp,
  deleteOrder,
  updateOrderDiscount,
  type OrderInput,
  listCustomFollowUps,
  upsertCustomFollowUp,
  deleteCustomFollowUp,
  updateCustomFollowUpDone,
  listDeliverers,
  upsertDeliverer,
  deleteDeliverer,
  assignOrderDeliverer,
  markOrderPayment,
  listCarriers,
  upsertCarrier,
  deleteCarrier,
  listDuplicateIgnores,
  ignoreDuplicateGroup,
  mergeClients,
} from "@/services/db";
import type { Client, Deliverer, DiscountType, Order, OrderItem, PaymentMethod, Product } from "@/types";
import type { CustomFollowUp } from "@/utils/customFollowUps";
import { adjustStock, listBestSellerIds, listCompreJuntoHidden, listStockMoves } from "@/services/db";
import { supabase } from "@/integrations/supabase/client";

// -------- Products --------
export function useProducts(publicOnly = false) {
  return useQuery({
    queryKey: ["products", publicOnly ? "public" : "all"],
    queryFn: () => listProducts(publicOnly),
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
    placeholderData: (prev) => prev,
  });
}

/**
 * Produtos que o cliente pode comprar: os visíveis da loja + os ocultos que estão em algum "Compre junto".
 * Use no carrinho, no checkout e no "Aproveite e leve junto"; o catálogo continua com useProducts(true).
 */
export function useShopProducts() {
  const visible = useProducts(true);
  const hidden = useQuery({
    queryKey: ["products", "compre-junto-hidden"],
    queryFn: listCompreJuntoHidden,
    staleTime: 5 * 60_000,
    gcTime: 30 * 60_000,
    refetchOnWindowFocus: false,
  });
  const data = useMemo(() => {
    const list = visible.data ?? [];
    const extra = (hidden.data ?? []).filter((h) => !list.some((p) => p.id === h.id));
    return extra.length ? [...list, ...extra] : list;
  }, [visible.data, hidden.data]);
  return { ...visible, data };
}

/** Ranking de vendas do catálogo; só é buscado quando a ordenação "Mais vendidos" está ativa. */
export function useBestSellerIds(enabled: boolean) {
  return useQuery({
    queryKey: ["products", "best-sellers"],
    queryFn: listBestSellerIds,
    enabled,
    staleTime: 10 * 60_000,
    refetchOnWindowFocus: false,
  });
}

/** Entrada / correção de estoque; recarrega a lista e o histórico. */
export function useStockAdjust() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (a: {
      productId: string;
      boxes: number;
      ampoules: number;
      reason: "entrada" | "ajuste";
      note?: string;
    }) => adjustStock(a.productId, a.boxes, a.ampoules, a.reason, a.note),
    onSuccess: (_d, a) => {
      qc.invalidateQueries({ queryKey: ["products"] });
      qc.invalidateQueries({ queryKey: ["stock-moves", a.productId] });
    },
  });
}

export function useStockMoves(productId: string | undefined) {
  return useQuery({
    queryKey: ["stock-moves", productId],
    queryFn: () => listStockMoves(productId!),
    enabled: !!productId,
  });
}

export function useProductMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["products"] });
  return {
    create: useMutation({ mutationFn: (p: Partial<Product>) => createProduct(p), onSuccess: invalidate }),
    update: useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: Partial<Product> }) => updateProduct(id, patch),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: (id: string) => deleteProduct(id), onSuccess: invalidate }),
  };
}

// -------- Árvore de categorias --------
export function useCatalogCategories() {
  return useQuery({
    queryKey: ["catalog-categories"],
    queryFn: listCatalogCategories,
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
  });
}
export function useCatalogCategoryMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["catalog-categories"] });
    qc.invalidateQueries({ queryKey: ["categories"] });
    qc.invalidateQueries({ queryKey: ["products"] });
    qc.invalidateQueries({ queryKey: ["settings"] });
  };
  return {
    create: useMutation({ mutationFn: createCatalogCategory, onSuccess: invalidate }),
    update: useMutation({
      mutationFn: ({ id, patch }: { id: string; patch: { name?: string; icon?: string } }) =>
        updateCatalogCategory(id, patch),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: deleteCatalogCategory, onSuccess: invalidate }),
    reorder: useMutation({ mutationFn: setCatalogCategoryOrder, onSettled: invalidate }),
  };
}

// -------- Categories --------
export function useCategories() {
  return useQuery({ queryKey: ["categories"], queryFn: listCategories, staleTime: 5 * 60_000 });
}
export function useCategoryMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["categories"] });
    qc.invalidateQueries({ queryKey: ["subcategories"] });
    qc.invalidateQueries({ queryKey: ["products"] });
  };
  return {
    create: useMutation({ mutationFn: (name: string) => createCategory(name), onSuccess: invalidate }),
    rename: useMutation({
      mutationFn: ({ oldName, newName }: { oldName: string; newName: string }) => renameCategory(oldName, newName),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: (name: string) => deleteCategory(name), onSuccess: invalidate }),
  };
}

// -------- Subcategories --------
export function useSubcategories() {
  return useQuery({ queryKey: ["subcategories"], queryFn: listSubcategories, staleTime: 5 * 60_000 });
}
export function useSubcategoryMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["subcategories"] });
    qc.invalidateQueries({ queryKey: ["products"] });
  };
  return {
    create: useMutation({
      mutationFn: ({ name, categoryName }: { name: string; categoryName: string }) =>
        createSubcategory(name, categoryName),
      onSuccess: invalidate,
    }),
    rename: useMutation({
      mutationFn: (i: { id: string; newName: string; oldName: string; categoryName: string }) =>
        renameSubcategory(i.id, i.newName, i.oldName, i.categoryName),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (i: { id: string; name: string; categoryName: string }) =>
        deleteSubcategory(i.id, i.name, i.categoryName),
      onSuccess: invalidate,
    }),
  };
}

// -------- Brands --------
export function useBrands() {
  return useQuery({ queryKey: ["brands"], queryFn: listBrands, staleTime: 5 * 60_000 });
}
/** Marcas com a categoria do admin; hasCategory = false enquanto o banco não tiver a coluna. */
export function useBrandRows() {
  return useQuery({ queryKey: ["brands", "rows"], queryFn: listBrandRows, staleTime: 5 * 60_000 });
}
export function useBrandMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["brands"] });
    qc.invalidateQueries({ queryKey: ["products"] });
  };
  return {
    create: useMutation({
      mutationFn: ({ name, categoryId = null }: { name: string; categoryId?: string | null }) =>
        createBrand(name, categoryId),
      onSuccess: invalidate,
    }),
    setCategory: useMutation({
      mutationFn: ({ name, categoryId }: { name: string; categoryId: string | null }) =>
        setBrandCategory(name, categoryId),
      onSuccess: invalidate,
    }),
    rename: useMutation({
      mutationFn: ({ oldName, newName }: { oldName: string; newName: string }) => renameBrand(oldName, newName),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: (name: string) => deleteBrand(name), onSuccess: invalidate }),
  };
}

// -------- Clients --------
export function useClients() {
  return useQuery({ queryKey: ["clients"], queryFn: listClients, staleTime: 30_000 });
}
export function useClientMutations() {
  const qc = useQueryClient();
  // fire-and-forget: não bloqueia o mutateAsync esperando o refetch
  // Pedidos abertos recebem os dados do cliente via trigger no banco; recarrega-os também.
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["clients"] });
    void qc.invalidateQueries({ queryKey: ["orders"] });
  };
  return {
    upsert: useMutation({ mutationFn: upsertClient, onSuccess: invalidate }),
    remove: useMutation({ mutationFn: (id: string) => deleteClient(id), onSuccess: invalidate }),
  };
}

// -------- Orders --------
export function useOrders() {
  const qc = useQueryClient();
  return useQuery({
    queryKey: ["orders"],
    queryFn: async () => {
      const fresh = await listOrders();
      const cached = qc.getQueryData<Order[]>(["orders"]);
      // An empty answer right after having orders means the session was not
      // attached yet; keep showing the list and retry instead of blanking it.
      if (fresh.length === 0 && cached && cached.length > 0) throw new Error("empty-orders-refetch");
      return fresh;
    },
    staleTime: 15_000,
    retry: 3,
    retryDelay: 800,
  });
}
export function useOrderMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["orders"] });
  };
  return {
    create: useMutation({
      mutationFn: (input: OrderInput) => createOrder(input),
      onSuccess: (created) => {
        qc.setQueryData<Order[]>(["orders"], (current = []) => [
          created,
          ...current.filter((order) => order.id !== created.id),
        ]);
        invalidate();
      },
    }),
    update: useMutation({
      mutationFn: ({ id, input }: { id: string; input: OrderInput }) => updateOrder(id, input),
      onSuccess: () => {
        announceStatusChange();
        invalidate();
      },
    }),

    setStatus: useMutation({
      mutationFn: ({ id, status, trackingCode }: { id: string; status: any; trackingCode?: string }) =>
        updateOrderStatus(id, status, trackingCode),
      onSuccess: () => {
        announceStatusChange();
        invalidate();
      },
    }),
    setFollowUp: useMutation({
      mutationFn: ({ id, done }: { id: string; done: boolean }) => updateOrderFollowUp(id, done),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: (id: string) => deleteOrder(id), onSuccess: invalidate }),
    setDiscount: useMutation({
      mutationFn: (input: { id: string; items: OrderItem[]; discountType: DiscountType; discountValue: number }) =>
        updateOrderDiscount(input.id, input.items, input.discountType, input.discountValue),
      onSuccess: invalidate,
    }),
  };
}

/** Expedição: separar e despachar. A tela muda na hora e volta atrás se o banco recusar. */
export function useExpeditionMutations() {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["orders"] });
    void qc.invalidateQueries({ queryKey: ["sent-today"] });
  };
  return {
    setPicked: useMutation({
      mutationFn: ({ id, pickedItems }: { id: string; pickedItems: string | null }) => setOrderPicked(id, pickedItems),
      onMutate: async ({ id, pickedItems }) => {
        await qc.cancelQueries({ queryKey: ["orders"] });
        qc.setQueryData<Order[]>(["orders"], (l) => l?.map((o) => (o.id === id ? { ...o, pickedItems } : o)));
      },
      onSettled: refresh,
    }),
    dispatch: useMutation({
      mutationFn: ({ id, trackingCode }: { id: string; trackingCode: string }) => dispatchOrder(id, trackingCode),
      onSuccess: announceStatusChange,
      onSettled: refresh,
    }),
  };
}

export function useSentToday() {
  return useQuery({ queryKey: ["sent-today"], queryFn: listSentToday, staleTime: 15_000 });
}

export function useCustomFollowUps() {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["custom-follow-ups"], queryFn: listCustomFollowUps, staleTime: 15_000 });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["custom-follow-ups"] });
  return {
    customFollowUps: query.data ?? [],
    isLoading: query.isLoading,
    save: useMutation({ mutationFn: (f: CustomFollowUp) => upsertCustomFollowUp(f), onSuccess: invalidate }),
    remove: useMutation({ mutationFn: deleteCustomFollowUp, onSuccess: invalidate }),
    setDone: useMutation({
      mutationFn: ({ id, done }: { id: string; done: boolean }) => updateCustomFollowUpDone(id, done),
      onSuccess: invalidate,
    }),
  };
}

// -------- Anotações internas --------
import { listInternalNotes, upsertInternalNote, deleteInternalNote, updateInternalNoteDone } from "@/services/db";
import type { InternalNote } from "@/utils/customFollowUps";

export function useInternalNotes() {
  const qc = useQueryClient();
  const query = useQuery({ queryKey: ["internal-notes"], queryFn: listInternalNotes, staleTime: 15_000 });
  const invalidate = () => qc.invalidateQueries({ queryKey: ["internal-notes"] });
  return {
    notes: query.data ?? [],
    isLoading: query.isLoading,
    isError: query.isError,
    save: useMutation({ mutationFn: (n: InternalNote) => upsertInternalNote(n), onSuccess: invalidate }),
    remove: useMutation({ mutationFn: deleteInternalNote, onSuccess: invalidate }),
    setDone: useMutation({
      mutationFn: ({ id, done }: { id: string; done: boolean }) => updateInternalNoteDone(id, done),
      onSuccess: invalidate,
    }),
  };
}

// -------- Cliente logado --------
import { getMyClient, updateMyClient, listMyOrders, listFavorites, addFavorite, removeFavorite } from "@/services/db";

export function useMyClient() {
  return useQuery({ queryKey: ["me", "client"], queryFn: getMyClient, staleTime: 30_000 });
}
export function useMyClientMutations() {
  const qc = useQueryClient();
  return {
    update: useMutation({
      mutationFn: (patch: Partial<Client>) => updateMyClient(patch),
      onSuccess: () => qc.invalidateQueries({ queryKey: ["me"] }),
    }),
  };
}
export function useMyOrders() {
  return useQuery({ queryKey: ["me", "orders"], queryFn: listMyOrders, staleTime: 10_000 });
}
export function useFavorites() {
  return useQuery({ queryKey: ["me", "favorites"], queryFn: listFavorites, staleTime: 30_000 });
}
export function useFavoriteMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["me", "favorites"] });
  return {
    add: useMutation({ mutationFn: (productId: string) => addFavorite(productId), onSuccess: invalidate }),
    remove: useMutation({ mutationFn: (productId: string) => removeFavorite(productId), onSuccess: invalidate }),
  };
}

/** Signout helper com limpeza de cache das áreas privadas. */
export function useSignOut() {
  const qc = useQueryClient();
  return async () => {
    await supabase.auth.signOut();
    qc.removeQueries({ queryKey: ["me"] });
    qc.invalidateQueries();
  };
}

// -------- Deliverers --------
export function useDeliverers() {
  return useQuery({ queryKey: ["deliverers"], queryFn: listDeliverers, staleTime: 30_000 });
}
export function useDelivererMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["deliverers"] });
  return {
    upsert: useMutation({
      mutationFn: (d: Partial<Deliverer> & { name: string }) => upsertDeliverer(d),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: (id: string) => deleteDeliverer(id), onSuccess: invalidate }),
  };
}

// -------- Order operation mutations --------
export function useOrderOperationMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["orders"] });
  return {
    assignDeliverer: useMutation({
      mutationFn: ({ id, delivererId }: { id: string; delivererId: string | null }) =>
        assignOrderDeliverer(id, delivererId),
      onSuccess: invalidate,
    }),
    markPayment: useMutation({
      mutationFn: ({ id, received, method }: { id: string; received: boolean; method?: PaymentMethod | null }) =>
        markOrderPayment(id, received, method),
      onMutate: async ({ id, received }) => {
        await qc.cancelQueries({ queryKey: ["orders"] });
        const prev = qc.getQueryData<Order[]>(["orders"]);
        qc.setQueryData<Order[]>(["orders"], (cur) =>
          cur?.map((o) => (o.id === id ? { ...o, paymentReceived: received } : o)),
        );
        return { prev };
      },
      onError: (_e, _v, ctx) => {
        if (ctx?.prev) qc.setQueryData(["orders"], ctx.prev);
      },
      onSettled: () => {
        setTimeout(() => void qc.invalidateQueries({ queryKey: ["orders"] }), 600);
      },
    }),
  };
}

// -------- Realtime: invalidates queries when orders/deliverers change --------
export function useRealtimeOperations(enabled: boolean = true) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!enabled) return;
    const channel = supabase
      .channel("ops-realtime")
      .on("postgres_changes", { event: "*", schema: "public", table: "orders" }, () =>
        qc.invalidateQueries({ queryKey: ["orders"] }),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "deliverers" }, () =>
        qc.invalidateQueries({ queryKey: ["deliverers"] }),
      )

      .on("postgres_changes", { event: "*", schema: "public", table: "order_status_history" }, () =>
        qc.invalidateQueries({ queryKey: ["orders"] }),
      )
      .on("postgres_changes", { event: "*", schema: "public", table: "app_settings" }, () =>
        qc.invalidateQueries({ queryKey: ["settings"] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [enabled, qc]);
}

// -------- Settings --------
import { getAppSettings, updateAppSettings, type AppSettings } from "@/services/db";

export function useAppSettings() {
  return useQuery({
    queryKey: ["settings"],
    queryFn: getAppSettings,
    staleTime: 60_000,
  });
}

/** Chavinha do admin (Produtos): aviso de poucas unidades. Enquanto carrega, não mostra. */
export function useShowLowStock() {
  const { data, isPending } = useAppSettings();
  return isPending ? false : (data?.showLowStock ?? true);
}

export function useSettingsMutations() {
  const qc = useQueryClient();
  return {
    update: useMutation({
      mutationFn: (patch: Partial<Omit<AppSettings, "id" | "updatedAt">>) => updateAppSettings(patch),
      onSuccess: () => qc.invalidateQueries({ queryKey: ["settings"] }),
    }),
  };
}

// -------- Delivery Configs --------
import { listDeliveryConfigs, upsertDeliveryConfig, deleteDeliveryConfig } from "@/services/db";
import type { DeliveryConfig } from "@/services/db";

export function useDeliveryConfigs() {
  return useQuery({
    queryKey: ["delivery-configs"],
    queryFn: listDeliveryConfigs,
    staleTime: 60_000,
  });
}

export function useDeliveryConfigMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["delivery-configs"] });
  return {
    upsert: useMutation({ mutationFn: (c: Partial<DeliveryConfig>) => upsertDeliveryConfig(c), onSuccess: invalidate }),
    remove: useMutation({ mutationFn: (id: string) => deleteDeliveryConfig(id), onSuccess: invalidate }),
  };
}

// -------- New Delivery Rules --------
import {
  listDeliveryRules,
  upsertDeliveryRule,
  deleteDeliveryRule,
  getDeliveryBase,
  updateDeliveryBase,
} from "@/services/db";
import type { DeliveryRule, DeliveryBase } from "@/services/db";

export function useDeliveryRules() {
  return useQuery({
    queryKey: ["delivery-rules"],
    queryFn: listDeliveryRules,
    staleTime: 60_000,
  });
}

export function useDeliveryRuleMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["delivery-rules"] });
  return {
    upsert: useMutation({ mutationFn: (r: Partial<DeliveryRule>) => upsertDeliveryRule(r), onSuccess: invalidate }),
    remove: useMutation({ mutationFn: (id: string) => deleteDeliveryRule(id), onSuccess: invalidate }),
  };
}

export function useDeliveryBase() {
  return useQuery({
    queryKey: ["delivery-base"],
    queryFn: getDeliveryBase,
    staleTime: 60_000,
  });
}

export function useDeliveryBaseMutation() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["delivery-base"] });
  return useMutation({
    mutationFn: (base: Partial<DeliveryBase>) => updateDeliveryBase(base),
    onSuccess: invalidate,
  });
}

// -------- Coupons / carrier fee --------
export function useCoupons() {
  return useQuery({ queryKey: ["coupons"], queryFn: () => import("@/services/db").then((m) => m.listCoupons()) });
}
export function useCouponMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["coupons"] });
  };
  return {
    upsert: useMutation({
      mutationFn: (c: Partial<import("@/services/db").Coupon>) =>
        import("@/services/db").then((m) => m.upsertCoupon(c)),
      onSuccess: invalidate,
    }),
    remove: useMutation({
      mutationFn: (id: string) => import("@/services/db").then((m) => m.deleteCoupon(id)),
      onSuccess: invalidate,
    }),
  };
}
export function useCarrierFee() {
  return useQuery({
    queryKey: ["carrier-fee"],
    queryFn: () => import("@/services/db").then((m) => m.getCarrierFee()),
    staleTime: 60_000,
  });
}

// -------- Carriers --------
export function useCarriers() {
  return useQuery({ queryKey: ["carriers"], queryFn: listCarriers, staleTime: 60_000 });
}
export function useCarrierMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    void qc.invalidateQueries({ queryKey: ["carriers"] });
    void qc.invalidateQueries({ queryKey: ["carrier-fee"] });
  };
  return {
    upsert: useMutation({ mutationFn: upsertCarrier, onSuccess: invalidate }),
    remove: useMutation({ mutationFn: (id: string) => deleteCarrier(id), onSuccess: invalidate }),
  };
}

// -------- Duplicate clients --------
export function useDuplicateIgnores() {
  return useQuery({ queryKey: ["client-duplicate-ignores"], queryFn: listDuplicateIgnores, staleTime: 60_000 });
}
export function useDuplicateMutations() {
  const qc = useQueryClient();
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["clients"] });
    void qc.invalidateQueries({ queryKey: ["orders"] });
    void qc.invalidateQueries({ queryKey: ["client-duplicate-ignores"] });
  };
  return {
    ignore: useMutation({ mutationFn: ignoreDuplicateGroup, onSuccess: refresh }),
    merge: useMutation({
      mutationFn: ({ primary, others }: { primary: Client; others: Client[] }) => mergeClients(primary, others),
      onSuccess: refresh,
    }),
  };
}
