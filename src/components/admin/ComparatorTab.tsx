import { useState } from "react";
import { MapPin, Package, Store as StoreIcon, Truck, GaugeCircle, ListChecks, ShoppingBasket } from "lucide-react";
import {
  useCompCities, useCompStores, useCompFreighters, useCompProducts,
} from "@/hooks/useComparator";
import { CitiesSection } from "./comparator/CitiesSection";
import { StoresSection } from "./comparator/StoresSection";
import { FreightersSection } from "./comparator/FreightersSection";
import { ProductsSection } from "./comparator/ProductsSection";
import { CompareSection, type CompareRow } from "./comparator/CompareSection";
import { BasketSection } from "./comparator/BasketSection";
import { QueryStatusBanner } from "./comparator/QueryStatusBanner";


type SubTab = "dashboard" | "cities" | "stores" | "freighters" | "products" | "compare" | "basket";

const TABS: { id: SubTab; label: string; icon: any }[] = [
  { id: "dashboard",  label: "Visão geral", icon: GaugeCircle },
  { id: "cities",     label: "Cidades",     icon: MapPin },
  { id: "stores",     label: "Lojas",       icon: StoreIcon },
  { id: "freighters", label: "Freteiros",   icon: Truck },
  { id: "products",   label: "Produtos",    icon: Package },
  { id: "compare",    label: "Comparar",    icon: ListChecks },
  { id: "basket",     label: "Cesta",       icon: ShoppingBasket },
];

export function ComparatorTab() {
  const [sub, setSub] = useState<SubTab>("dashboard");
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border bg-card p-1.5 ">
        {TABS.map((t) => {
          const active = sub === t.id;
          const Icon = t.icon;
          return (
            <button key={t.id} onClick={() => setSub(t.id)}
              className={`inline-flex items-center gap-2 rounded-md px-3 py-2 text-[13px] font-bold uppercase tracking-wider transition-all duration-200 ${
                active
                  ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}>
              <Icon className="h-4 w-4" /> {t.label}
            </button>
          );
        })}
      </div>

      {sub === "dashboard"  && <ComparatorDashboard onGo={setSub} />}
      {sub === "cities"     && <CitiesSection />}
      {sub === "stores"     && <StoresSection />}
      {sub === "freighters" && <FreightersSection />}
      {sub === "products"   && <ProductsSection />}
      {sub === "compare"    && <CompareSection rows={[]} qty={1} />}
      {sub === "basket"     && <BasketSection />}
    </div>
  );
}

function ComparatorDashboard({ onGo }: { onGo: (t: SubTab) => void }) {
  const citiesQ = useCompCities();
  const storesQ = useCompStores();
  const freightersQ = useCompFreighters();
  const productsQ = useCompProducts();

  const cities = citiesQ.data ?? [];
  const stores = storesQ.data ?? [];
  const freighters = freightersQ.data ?? [];
  const products = productsQ.data ?? [];

  const cards = [
    { label: "Cidades",   value: cities.length,     icon: MapPin,    go: "cities" as SubTab },
    { label: "Lojas",     value: stores.length,     icon: StoreIcon, go: "stores" as SubTab },
    { label: "Freteiros", value: freighters.length, icon: Truck,     go: "freighters" as SubTab },
    { label: "Produtos",  value: products.length,   icon: Package,   go: "products" as SubTab },
  ];

  const anyLoading = citiesQ.isLoading || storesQ.isLoading || freightersQ.isLoading || productsQ.isLoading;
  const anyError = citiesQ.isError || storesQ.isError || freightersQ.isError || productsQ.isError;
  const emptyState = !anyLoading && !anyError && cities.length + stores.length + freighters.length + products.length === 0;

  return (
    <div className="space-y-6">
      <QueryStatusBanner
        queries={[
          { label: "Cidades", query: citiesQ },
          { label: "Lojas", query: storesQ },
          { label: "Freteiros", query: freightersQ },
          { label: "Produtos", query: productsQ },
        ]}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <button key={c.label} onClick={() => onGo(c.go)}
              className="group surface flex items-center gap-4 p-5 text-left transition hover:-translate-y-0.5 hover:shadow-elegant !bg-card !border-border !rounded-lg">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-muted border border-border text-muted-foreground">
                <Icon className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <div className="eyebrow">{c.label}</div>
                <div className="num mt-1 text-2xl font-black text-foreground">{c.value.toLocaleString("pt-BR")}</div>
              </div>
            </button>
          );
        })}
      </div>

      {emptyState && (
        <div className="rounded-lg border border-border bg-card p-6 sm:p-8 text-center text-sm text-muted-foreground">
          <div className="font-display text-lg text-foreground">Comece pelo básico</div>
          <p className="mt-2">
            Cadastre <button className="underline" onClick={() => onGo("cities")}>cidades</button>,
            {" "}<button className="underline" onClick={() => onGo("stores")}>lojas</button>,
            {" "}<button className="underline" onClick={() => onGo("freighters")}>freteiros</button> e
            {" "}<button className="underline" onClick={() => onGo("products")}>produtos</button> para poder comparar preços.
          </p>
        </div>
      )}

      <div className="rounded-lg border border-border bg-card p-6">
        <div className="eyebrow">Como funciona</div>
        <ol className="mt-3 space-y-2 text-sm text-muted-foreground">
          <li><span className="mr-2 font-semibold text-foreground">1.</span> Cadastre as <strong>cidades</strong> onde você compra.</li>
          <li><span className="mr-2 font-semibold text-foreground">2.</span> Adicione as <strong>lojas</strong> de cada cidade.</li>
          <li><span className="mr-2 font-semibold text-foreground">3.</span> Cadastre os <strong>freteiros</strong> disponíveis por cidade.</li>
          <li><span className="mr-2 font-semibold text-foreground">4.</span> Crie um <strong>produto</strong> e informe o preço em cada loja.</li>
          <li><span className="mr-2 font-semibold text-foreground">5.</span> Abra <strong>Comparar</strong> para ver o ranking de todas as combinações loja × freteiro e descobrir a melhor opção.</li>
        </ol>
      </div>
    </div>
  );
}
