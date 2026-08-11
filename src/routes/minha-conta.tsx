import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Heart, LogOut, Package, RefreshCw, ShieldCheck, ShoppingBag, User, MapPin, CreditCard, UserRound } from "lucide-react";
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
import { cartKey, ORDER_STATUS_LABEL, type Order, type Product, type Client } from "@/types";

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
    // toast.success removed
    if (added) navigate({ to: "/" });
  };

  if (loading || !session) return null;

  const firstName = client?.name ? client.name.split(" ")[0] : "";
  const initials = (client?.name ?? session.user?.email ?? "A")
    .split(" ").map((s) => s[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();


  return (
    <div className="min-h-screen bg-secondary/20">
      {/* Header (matches home) */}
      <header className="sticky top-0 z-30 border-b border-white/40 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6">
          <Link to="/"><Logo tagline={false} /></Link>
          <nav className="ml-auto flex items-center gap-1.5 text-[13px] font-medium text-foreground/80">
            <Link to="/" className="hidden rounded-md px-3 py-1.5 hover:text-foreground sm:inline-flex">Catálogo</Link>
            {isAdmin && (
              <Link to="/admin" className="inline-flex h-9 items-center justify-center rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground shadow-sm hover:opacity-90">
                <ShieldCheck className="mr-1.5 h-3.5 w-3.5" /> Admin
              </Link>
            )}
            <button
              onClick={handleSignOut}
              className="inline-flex h-9 items-center rounded-full border border-border/60 bg-white/70 px-3 text-xs font-medium text-foreground/80 hover:text-foreground"
            >
              <LogOut className="mr-1.5 h-3.5 w-3.5" /> Sair
            </button>
          </nav>
        </div>
      </header>

      {/* Hero azul (mesma linguagem da home) */}
      <section className="relative overflow-hidden gradient-brand text-primary-foreground">
        <div className="pointer-events-none absolute inset-0 opacity-30 [background:radial-gradient(1200px_400px_at_10%_-20%,white,transparent),radial-gradient(800px_300px_at_100%_120%,white,transparent)]" />
        <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <p className="text-[11px] font-semibold uppercase tracking-[0.24em] text-primary-foreground/80">Minha conta</p>
          <div className="mt-3 flex flex-wrap items-center gap-5">
            <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/20 backdrop-blur-md ring-1 ring-white/30">
              <span className="font-display text-xl">{initials}</span>
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-3xl sm:text-4xl">Olá{firstName ? `, ${firstName}` : ""} 👋</h1>
              <p className="mt-1 text-sm text-primary-foreground/80">Acompanhe seus pedidos, favoritos e dados de contato.</p>
            </div>
          </div>

          <div className="mt-8 grid gap-3 sm:grid-cols-2">
            <StatCard icon={<Package className="h-4 w-4" />} label="Pedidos" value={String(orders.length)} />
            <StatCard icon={<Heart className="h-4 w-4" />} label="Favoritos" value={String(favProducts.length)} />
          </div>

        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v as TabValue); window.history.replaceState(null, "", `/minha-conta?tab=${v}`); }} className="w-full">
          <TabsList className="grid w-full max-w-md grid-cols-3 rounded-full bg-white/70 p-1 shadow-sm ring-1 ring-border/60 backdrop-blur">
            <TabsTrigger value="orders" className="rounded-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Package className="mr-1.5 h-4 w-4" />Pedidos</TabsTrigger>
            <TabsTrigger value="favorites" className="rounded-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><Heart className="mr-1.5 h-4 w-4" />Favoritos</TabsTrigger>
            <TabsTrigger value="profile" className="rounded-full data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"><User className="mr-1.5 h-4 w-4" />Perfil</TabsTrigger>
          </TabsList>

          {/* PEDIDOS */}
          <TabsContent value="orders" className="mt-6">
            {orders.length === 0 ? (
              <EmptyState
                title="Você ainda não fez pedidos"
                text="Explore o catálogo e faça seu primeiro pedido."
                action={<Link to="/" className="inline-flex items-center rounded-full gradient-brand px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-sm">
                  <ShoppingBag className="mr-1.5 h-4 w-4" /> Ir ao catálogo
                </Link>}
              />
            ) : (
              <ul className="grid gap-3">
                {orders.map((o) => (
                  <li key={o.id} className="group rounded-2xl border border-border/60 bg-white/80 p-4 shadow-sm backdrop-blur transition hover:shadow-md sm:p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/50 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={o.status} />
                          <span className="text-xs text-muted-foreground">{formatDate(o.createdAt)}</span>
                        </div>
                        <div className="mt-1 font-mono text-xs text-muted-foreground">Pedido #{o.id.slice(0, 8)}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-display text-lg font-semibold tabular-nums text-primary">{brl(o.total)}</div>
                        <div className="text-[11px] text-muted-foreground">{o.items.length} item(s)</div>
                      </div>
                    </div>

                    <ul className="mt-3 space-y-1 text-sm">
                      {o.items.map((it, i) => (
                        <li key={i} className="flex justify-between text-muted-foreground">
                          <span className="truncate pr-2">{it.quantity}× {it.name}</span>
                          <span className="font-display tabular-nums">{brl(Number(it.lineTotal ?? it.price * it.quantity))}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      <Button variant="outline" size="sm" onClick={() => repeatOrder(o)} className="rounded-full">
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
                action={<Link to="/" className="inline-flex items-center rounded-full gradient-brand px-5 py-2.5 text-sm font-medium text-primary-foreground shadow-sm">Ver catálogo</Link>}
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {favProducts.map((p) => (
                  <div key={p.id} className="group overflow-hidden rounded-2xl border border-border/60 bg-white/80 shadow-sm backdrop-blur transition hover:shadow-md">
                    <Link to="/produto/$id" params={{ id: p.id }} className="block overflow-hidden">
                      <img src={p.image} alt={p.name} loading="lazy" decoding="async"
                        className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-105" />
                    </Link>
                    <div className="p-4">
                      <h3 className="font-display text-base leading-tight">{p.name}</h3>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{p.description}</p>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="font-display text-base font-semibold tabular-nums text-primary">{brl(p.price)}</span>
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
              initialData={client ?? {}}
              email={session.user?.email ?? ""}
              onSave={async (clientData) => {
                await updateClient.mutateAsync(clientData);
                toast.success("Perfil atualizado!");
              }}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}

function StatCard({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-white/25 bg-white/10 p-4 backdrop-blur-md">
      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-primary-foreground">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary-foreground/70">{label}</p>
        <p className="font-display text-xl leading-tight text-primary-foreground">{value}</p>
      </div>
    </div>
  );
}

function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-border/60 bg-white/70 p-10 text-center shadow-sm backdrop-blur">
      <p className="font-display text-lg">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{text}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

function ProfileForm({
  initialData, email, onSave,
}: {
  initialData: Partial<Client>; email: string;
  onSave: (clientData: Partial<Client>) => Promise<void>;
}) {
  const [formData, setFormData] = useState<Partial<Client>>(initialData);
  const [phone, setPhone] = useState(initialData.whatsapp ? maskPhone(initialData.whatsapp) : "");
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formData.name?.trim().slice(0, 80);
    const digits = digitsOnly(phone);
    if (!cleanName || cleanName.length < 2) return;
    if (digits.length < 10 || digits.length > 13) return;
    setBusy(true);
    try { await onSave({ ...formData, name: cleanName, whatsapp: digits }); } finally { setBusy(false); }
  };

  return (
    <form onSubmit={submit} className="max-w-xl space-y-4 rounded-3xl border border-white/10 bg-[#1B1E22] p-8 shadow-2xl backdrop-blur-xl">
      <h2 className="font-display text-lg font-semibold text-white">Dados Pessoais</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label>Email</Label>
          <Input value={email} disabled className="mt-1.5 opacity-60 bg-[#15171A]" />
        </div>
        <div>
          <Label htmlFor="pf-name">Nome Completo</Label>
          <Input id="pf-name" value={formData.name || ""} onChange={(e) => setFormData(p => ({...p, name: e.target.value}))} className="mt-1.5 bg-[#15171A]" />
        </div>
        <div>
          <Label htmlFor="pf-phone">WhatsApp</Label>
          <Input id="pf-phone" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))}
            placeholder="(11) 99999-9999" inputMode="tel" className="mt-1.5 bg-[#15171A]" />
        </div>
        <div>
          <Label htmlFor="pf-cpf">CPF</Label>
          <Input id="pf-cpf" value={formData.cpf || ""} onChange={(e) => setFormData(p => ({...p, cpf: e.target.value}))} className="mt-1.5 bg-[#15171A]" />
        </div>
        <div className="sm:col-span-2">
          <Label htmlFor="pf-cep">CEP</Label>
          <Input id="pf-cep" value={formData.cep || ""} onChange={(e) => setFormData(p => ({...p, cep: e.target.value}))} className="mt-1.5 bg-[#15171A]" />
        </div>
        <div>
          <Label htmlFor="pf-street">Rua</Label>
          <Input id="pf-street" value={formData.street || ""} onChange={(e) => setFormData(p => ({...p, street: e.target.value}))} className="mt-1.5 bg-[#15171A]" />
        </div>
        <div>
          <Label htmlFor="pf-number">Número</Label>
          <Input id="pf-number" value={formData.number || ""} onChange={(e) => setFormData(p => ({...p, number: e.target.value}))} className="mt-1.5 bg-[#15171A]" />
        </div>
        <div>
          <Label htmlFor="pf-neigh">Bairro</Label>
          <Input id="pf-neigh" value={formData.neighborhood || ""} onChange={(e) => setFormData(p => ({...p, neighborhood: e.target.value}))} className="mt-1.5 bg-[#15171A]" />
        </div>
        <div>
          <Label htmlFor="pf-city">Cidade</Label>
          <Input id="pf-city" value={formData.city || ""} onChange={(e) => setFormData(p => ({...p, city: e.target.value}))} className="mt-1.5 bg-[#15171A]" />
        </div>
      </div>
      <Button type="submit" disabled={busy} className="w-full mt-6 rounded-xl gradient-brand shadow-lg">
        {busy ? "Salvando..." : "Salvar alterações"}
      </Button>
    </form>
  );
}
