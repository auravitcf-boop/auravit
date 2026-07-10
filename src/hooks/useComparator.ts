import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  listCompCities, createCompCity, updateCompCity, deleteCompCity,
  listCompStores, upsertCompStore, deleteCompStore,
  listCompFreighters, upsertCompFreighter, deleteCompFreighter,
  listCompProducts, upsertCompProduct, deleteCompProduct,
  listCompPrices, saveCompPricesForProduct,
  type CompStore, type CompFreighter, type CompProduct,
} from "@/services/comparator";

const KEY = {
  cities: ["comp", "cities"] as const,
  stores: ["comp", "stores"] as const,
  freighters: ["comp", "freighters"] as const,
  products: ["comp", "products"] as const,
  prices: (pid?: string) => ["comp", "prices", pid ?? "all"] as const,
};

// -------- Cities --------
export function useCompCities() {
  return useQuery({ queryKey: KEY.cities, queryFn: listCompCities, staleTime: 30_000 });
}
export function useCompCityMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: KEY.cities });
    qc.invalidateQueries({ queryKey: KEY.stores });
    qc.invalidateQueries({ queryKey: KEY.freighters });
  };
  return {
    create: useMutation({ mutationFn: (name: string) => createCompCity(name), onSuccess: invalidate }),
    update: useMutation({
      mutationFn: ({ id, name }: { id: string; name: string }) => updateCompCity(id, name),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: (id: string) => deleteCompCity(id), onSuccess: invalidate }),
  };
}

// -------- Stores --------
export function useCompStores() {
  return useQuery({ queryKey: KEY.stores, queryFn: listCompStores, staleTime: 30_000 });
}
export function useCompStoreMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: KEY.stores });
    qc.invalidateQueries({ queryKey: ["comp", "prices"] });
  };
  return {
    upsert: useMutation({
      mutationFn: (s: Partial<CompStore> & { name: string; city_id: string }) => upsertCompStore(s),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: (id: string) => deleteCompStore(id), onSuccess: invalidate }),
  };
}

// -------- Freighters --------
export function useCompFreighters() {
  return useQuery({ queryKey: KEY.freighters, queryFn: listCompFreighters, staleTime: 30_000 });
}
export function useCompFreighterMutations() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: KEY.freighters });
  return {
    upsert: useMutation({
      mutationFn: (f: Partial<CompFreighter> & { name: string; city_id: string }) => upsertCompFreighter(f),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: (id: string) => deleteCompFreighter(id), onSuccess: invalidate }),
  };
}

// -------- Products --------
export function useCompProducts() {
  return useQuery({ queryKey: KEY.products, queryFn: listCompProducts, staleTime: 30_000 });
}
export function useCompProductMutations() {
  const qc = useQueryClient();
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: KEY.products });
    qc.invalidateQueries({ queryKey: ["comp", "prices"] });
  };
  return {
    upsert: useMutation({
      mutationFn: (p: Partial<CompProduct> & { name: string }) => upsertCompProduct(p),
      onSuccess: invalidate,
    }),
    remove: useMutation({ mutationFn: (id: string) => deleteCompProduct(id), onSuccess: invalidate }),
  };
}

// -------- Prices --------
export function useCompPrices(productId?: string) {
  return useQuery({
    queryKey: KEY.prices(productId),
    queryFn: () => listCompPrices(productId),
    staleTime: 15_000,
  });
}
export function useCompPriceMutations() {
  const qc = useQueryClient();
  return {
    saveMany: useMutation({
      mutationFn: ({ productId, entries }: { productId: string; entries: { store_id: string; price: number | null }[] }) =>
        saveCompPricesForProduct(productId, entries),
      onSuccess: (_data, vars) => {
        qc.invalidateQueries({ queryKey: KEY.prices(vars.productId) });
        qc.invalidateQueries({ queryKey: KEY.prices() });
      },
    }),
  };
}
