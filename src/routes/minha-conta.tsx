import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Heart, LogOut, Package, RefreshCw, ShoppingBag, User } from "lucide-react";
import { toast } from "sonner";

import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Tabs, TabsContent, TabsList, TabsTrigger,
} from "@/components/ui/tabs";
import { StatusBadge } from "@/components/admin/DashboardTab";
import { useAuth } from "@/hooks/useAuth";
import {
  useFavorites, useFavoriteMutations, useMyClient, useMyClientMutations,
  useMyOrders, useProducts, useSignOut,
} from "@/hooks/useDb";
import { cartStorage } from "@/services/storage";
import { brl, digitsOnly, formatDate, maskPhone } from "@/utils/format";
import { cartKey, ORDER_STATUS_LABEL, type Order, type Product } from "@/types";

type TabValue = "orders" | "favorites" | "profile";

export const Route = createFileRoute("/minha-conta")({
  validateSearch: (s: Record<string, unknown>): { tab?: TabValue } => {
    const t = s.tab;
    return t === "favorites" || t === "profile" || t === "orders" ? { tab: t } : {};
  },
  head: () => ({
    meta: [
      { title: "Minha conta — Auravit" },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [{ rel: "canonical", href: "https://sunny-loops-hub.lovable.app/minha-conta" }],
  }),
  component: MyAccountPage,
});

function MyAccountPage() {
  const navigate = useNavigate();
  const { session, isAdmin, loading } = useAuth();
  const { data: client } = useMyClient();
  const { update: updateClient } = useMyClientMutations();
  const { data: orders = [] } = useMyOrders();
  const { data: favs = [] } = useFavorites();
  const { data: products = [] } = useProducts(true);
  const { remove: rmFav } = useFavoriteMutations();
  const signOut = useSignOut();
  const [activeTab, setActiveTab] = useState<TabValue>(() => {
    if (typeof window === "undefined") return "orders";
    const p = new URLSearchParams(window.location.search).get("tab");
    return p === "favorites" || p === "profile" ? p : "orders";
  });

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [session, loading, navigate]);



  const favProducts = useMemo(
    () => favs.map((f) => products.find((p) => p.id === f.productId)).filter(Boolean) as Product[],
    [favs, products],
  );

  const handleSignOut = async () => {
    await signOut();
    toast.success("Você saiu");
    navigate({ to: "/" });
  };

  const repeatOrder = (order: Order) => {
    const c = { ...cartStorage.get() };
    let added = 0;
    for (const it of order.items) {
      if (!it.productId) continue;
      const prod = products.find((p) => p.id === it.productId);
      if (!prod || !prod.available) continue;
      const key = cartKey(it.productId, it.variant ?? "unit");
      c[key] = (c[key] ?? 0) + Number(it.quantity ?? 1);
      added++;
    }
    cartStorage.set(c);
    toast.success(added ? `${added} item(s) adicionados ao carrinho` : "Nenhum item disponível para repetir");
    if (added) navigate({ to: "/" });
  };

  if (loading || !session) return null;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b border-white/40 glass">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link to="/"><Logo /></Link>
          <div className="flex items-center gap-2">
            {isAdmin && (
              <Link to="/admin" className="rounded-full glass px-3.5 py-2 text-xs font-medium">Painel admin</Link>
            )}
            <Link to="/" className="rounded-full glass px-3.5 py-2 text-xs font-medium text-muted-foreground hover:text-foreground">
              Catálogo
            </Link>
            <button onClick={handleSignOut}
              className="rounded-full glass px-3.5 py-2 text-xs font-medium text-muted-foreground hover:text-foreground">
              <LogOut className="mr-1 inline h-3.5 w-3.5" /> Sair
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-6">
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-primary">Minha conta</p>
          <h1 className="mt-1 font-display text-3xl">Olá{client?.name ? `, ${client.name.split(" ")[0]}` : ""} 👋</h1>
          <p className="mt-1 text-sm text-muted-foreground">Acompanhe seus pedidos, favoritos e dados de contato.</p>
        </div>

        <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v as TabValue); window.history.replaceState(null, "", `/minha-conta?tab=${v}`); }} className="w-full">
          <TabsList className="grid w-full grid-cols-3 max-w-md">
            <TabsTrigger value="orders"><Package className="mr-1.5 h-4 w-4" />Pedidos</TabsTrigger>
            <TabsTrigger value="favorites"><Heart className="mr-1.5 h-4 w-4" />Favoritos</TabsTrigger>
            <TabsTrigger value="profile"><User className="mr-1.5 h-4 w-4" />Perfil</TabsTrigger>
          </TabsList>

          {/* PEDIDOS */}
          <TabsContent value="orders" className="mt-6">
            {orders.length === 0 ? (
              <EmptyState
                title="Você ainda não fez pedidos"
                text="Explore o catálogo e faça seu primeiro pedido."
                action={<Link to="/" className="inline-flex rounded-full gradient-brand px-5 py-2 text-sm font-medium text-primary-foreground">
                  <ShoppingBag className="mr-1.5 h-4 w-4" /> Ir ao catálogo
                </Link>}
              />
            ) : (
              <ul className="space-y-3">
                {orders.map((o) => (
                  <li key={o.id} className="glass rounded-2xl border border-border/60 p-4 sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={o.status} />
                          <span className="text-xs text-muted-foreground">{formatDate(o.createdAt)}</span>
                        </div>
                        <div className="mt-1 font-mono text-xs text-muted-foreground">#{o.id.slice(0, 8)}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-mono text-lg font-semibold">{brl(o.total)}</div>
                        <div className="text-[11px] text-muted-foreground">{o.items.length} item(s)</div>
                      </div>
                    </div>

                    <ul className="mt-3 space-y-1 text-sm">
                      {o.items.map((it, i) => (
                        <li key={i} className="flex justify-between text-muted-foreground">
                          <span>{it.quantity}× {it.name}</span>
                          <span className="font-mono">{brl(Number(it.lineTotal ?? it.price * it.quantity))}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => repeatOrder(o)}>
                        <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Repetir pedido
                      </Button>
                      <div className="ml-auto text-[11px] text-muted-foreground">
                        Status: <strong className="text-foreground">{ORDER_STATUS_LABEL[o.status] ?? o.status}</strong>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </TabsContent>

          {/* FAVORITOS */}
          <TabsContent value="favorites" className="mt-6">
            {favProducts.length === 0 ? (
              <EmptyState
                title="Nada favoritado ainda"
                text="Toque no ❤ nos produtos que você gosta para salvá-los aqui."
                action={<Link to="/" className="inline-flex rounded-full gradient-brand px-5 py-2 text-sm font-medium text-primary-foreground">Ver catálogo</Link>}
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {favProducts.map((p) => (
                  <div key={p.id} className="glass overflow-hidden rounded-2xl border border-border/60">
                    <Link to="/produto/$id" params={{ id: p.id }}>
                      <img src={p.image} alt={p.name} loading="lazy" decoding="async"
                        className="aspect-[4/3] w-full object-cover" />
                    </Link>
                    <div className="p-4">
                      <h3 className="font-display text-base">{p.name}</h3>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{p.description}</p>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="font-mono text-base font-semibold">{brl(p.price)}</span>
                        <button onClick={() => rmFav.mutate(p.id)}
                          className="text-xs text-muted-foreground hover:text-destructive">
                          Remover
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* PERFIL */}
          <TabsContent value="profile" className="mt-6">
            <ProfileForm
              key={client?.id ?? "loading"}
              initialName={client?.name ?? ""}
              initialPhone={client?.whatsapp ?? ""}
              email={session.user?.email ?? ""}
              onSave={async (name, phone) => {
                await updateClient.mutateAsync({ name, whatsapp: phone });
                toast.success("Dados atualizados");
              }}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="glass rounded-2xl border border-dashed border-border/60 p-10 text-center">
      <p className="font-display text-lg">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

function ProfileForm({
  initialName, initialPhone, email, onSave,
}: {
  initialName: string; initialPhone: string; email: string;
  onSave: (name: string, phone: string) => Promise<void>;
}) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone ? maskPhone(initialPhone) : "");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim().slice(0, 80);
    const digits = digitsOnly(phone);
    if (cleanName.length < 2) return toast.error("Nome muito curto");
    if (digits.length < 10 || digits.length > 13) return toast.error("WhatsApp inválido");
    setBusy(true);
    try { await onSave(cleanName, digits); } finally { setBusy(false); }
  };


  return (
    <form onSubmit={submit} className="glass max-w-lg rounded-2xl border border-border/60 p-6 space-y-4">
      <div>
        <Label>Email</Label>
        <Input value={email} disabled className="opacity-60" />
      </div>
      <div>
        <Label htmlFor="pf-name">Nome</Label>
        <Input id="pf-name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div>
        <Label htmlFor="pf-phone">WhatsApp</Label>
        <Input id="pf-phone" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))}
          placeholder="(11) 99999-9999" inputMode="tel" />
      </div>
      <Button type="submit" disabled={busy} className="gradient-brand text-primary-foreground">
        {busy ? "Salvando..." : "Salvar alterações"}
      </Button>
    </form>
  );
}
