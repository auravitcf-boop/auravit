import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import {
  AlarmClock, BarChart3, FolderTree, LogOut, Package, ShoppingCart, Users, ArrowLeft,
} from "lucide-react";

import { Logo } from "@/components/brand/Logo";
import { PinGate } from "@/components/admin/PinGate";
import { DashboardTab } from "@/components/admin/DashboardTab";
import { ClientsTab } from "@/components/admin/ClientsTab";
import { ProductsTab } from "@/components/admin/ProductsTab";
import { CategoriesTab } from "@/components/admin/CategoriesTab";
import { OrdersTab } from "@/components/admin/OrdersTab";
import { FollowUpsTab } from "@/components/admin/FollowUpsTab";
import { useHydrated } from "@/hooks/useLocalState";
import { seedIfEmpty } from "@/services/storage";

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Painel administrativo — Auravit" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminPage,
});

type Tab = "dashboard" | "clients" | "products" | "categories" | "orders" | "followups";

const TABS: { id: Tab; label: string; icon: any }[] = [
  { id: "dashboard", label: "Dashboard", icon: BarChart3 },
  { id: "products", label: "Produtos", icon: Package },
  { id: "categories", label: "Categorias", icon: FolderTree },
  { id: "clients", label: "Clientes", icon: Users },
  { id: "orders", label: "Pedidos", icon: ShoppingCart },
  { id: "followups", label: "Follow-ups", icon: AlarmClock },
];

function AdminPage() {
  const hydrated = useHydrated();
  const [unlocked, setUnlocked] = useState(false);
  const [tab, setTab] = useState<Tab>("dashboard");

  useEffect(() => {
    seedIfEmpty();
  }, []);

  if (!hydrated) return null;
  if (!unlocked) return <PinGate onUnlock={() => setUnlocked(true)} />;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/40 glass">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="rounded-full p-2 text-muted-foreground hover:bg-white/70 hover:text-foreground"
              aria-label="Voltar"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <Logo />
          </div>
          <button
            onClick={() => setUnlocked(false)}
            className="inline-flex items-center gap-1.5 rounded-full glass px-3.5 py-2 text-sm text-foreground hover:bg-white"
          >
            <LogOut className="h-4 w-4" /> Sair
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.24em] text-primary">
              Painel administrativo
            </span>
            <h1 className="mt-2 font-display text-4xl md:text-5xl">Central Auravit</h1>
            <div className="mt-3 h-px w-20 gold-underline" />
            <p className="mt-3 max-w-xl text-sm text-muted-foreground">
              Gestão completa de produtos, clientes, pedidos e follow-ups clínicos —
              tudo em um só lugar.
            </p>
          </div>
        </div>

        <nav className="glass mb-8 flex flex-wrap gap-1 rounded-2xl p-1.5">
          {TABS.map((t) => {
            const active = tab === t.id;
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition ${
                  active
                    ? "gradient-brand text-primary-foreground shadow-elegant"
                    : "text-muted-foreground hover:bg-white/60 hover:text-foreground"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </nav>

        <div className="animate-fade-in">
          {tab === "dashboard" && <DashboardTab />}
          {tab === "products" && <ProductsTab />}
          {tab === "categories" && <CategoriesTab />}
          {tab === "clients" && <ClientsTab />}
          {tab === "orders" && <OrdersTab />}
          {tab === "followups" && <FollowUpsTab />}
        </div>
      </main>
    </div>
  );
}

