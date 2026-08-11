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
    <div className="min-h-screen admin-shell">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-white/5 bg-[#111316]/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:gap-5 sm:px-6">
          <Link to="/"><Logo tagline={false} /></Link>
          <nav className="ml-auto flex items-center gap-3 text-[13px] font-medium">
            <Link to="/" className="text-white/60 hover:text-white transition-colors">Catálogo</Link>
            {isAdmin && (
              <Link to="/admin" className="inline-flex h-9 items-center justify-center rounded-xl bg-primary/20 px-3 text-xs font-medium text-primary hover:bg-primary/30 transition-all border border-primary/20">
                <ShieldCheck className="mr-1.5 h-3.5 w-3.5" /> Admin
              </Link>
            )}
            <button
              onClick={handleSignOut}
              className="inline-flex h-9 items-center rounded-xl border border-white/5 bg-white/5 px-3 text-xs font-medium text-white/60 hover:text-white hover:bg-white/10 transition-all"
            >
              <LogOut className="mr-1.5 h-3.5 w-3.5" /> Sair
            </button>
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-12 border-b border-white/5 bg-[#0d0d0f]">
        <div className="pointer-events-none absolute inset-0 [background:radial-gradient(1000px_400px_at_10%_-10%,rgba(22,131,247,0.1),transparent)]" />
        <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-8">
            <div className="flex items-center gap-6">
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-primary/10 border border-primary/20 text-primary shadow-[0_0_30px_-5px_rgba(22,131,247,0.3)]">
                <span className="font-display text-2xl font-bold">{initials}</span>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-primary mb-1">Área do Cliente</p>
                <h1 className="font-display text-4xl font-bold text-white">Olá{firstName ? `, ${firstName}` : ""} 👋</h1>
                <p className="mt-2 text-sm text-white/40">Gerencie seus pedidos e informações pessoais.</p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="surface rounded-2xl p-4 min-w-[120px] text-center">
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-1">Pedidos</p>
                <p className="font-display text-2xl font-bold text-white">{orders.length}</p>
              </div>
              <div className="surface rounded-2xl p-4 min-w-[120px] text-center">
                <p className="text-[10px] font-bold uppercase tracking-widest text-white/30 mb-1">Favoritos</p>
                <p className="font-display text-2xl font-bold text-white">{favProducts.length}</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <Tabs value={activeTab} onValueChange={(v) => { setActiveTab(v as TabValue); window.history.replaceState(null, "", `/minha-conta?tab=${v}`); }} className="w-full">
          <TabsList className="flex w-fit rounded-xl bg-white/5 p-1 border border-white/5 mb-8">
            <TabsTrigger value="orders" className="rounded-lg px-6 py-2 text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-white transition-all"><Package className="mr-2 h-3.5 w-3.5" />Pedidos</TabsTrigger>
            <TabsTrigger value="favorites" className="rounded-lg px-6 py-2 text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-white transition-all"><Heart className="mr-2 h-3.5 w-3.5" />Favoritos</TabsTrigger>
            <TabsTrigger value="profile" className="rounded-lg px-6 py-2 text-xs font-semibold data-[state=active]:bg-primary data-[state=active]:text-white transition-all"><UserRound className="mr-2 h-3.5 w-3.5" />Perfil</TabsTrigger>
          </TabsList>

          {/* PEDIDOS */}
          <TabsContent value="orders" className="space-y-4">
            {orders.length === 0 ? (
              <EmptyState
                title="Sem pedidos"
                text="Você ainda não realizou nenhum pedido em nosso catálogo."
                action={<Link to="/" className="inline-flex items-center rounded-xl bg-primary px-6 py-3 text-sm font-bold text-white shadow-lg shadow-primary/20 hover:scale-[1.02] transition-transform">
                  <ShoppingBag className="mr-2 h-4 w-4" /> Ver catálogo
                </Link>}
              />
            ) : (
              <div className="grid gap-4">
                {orders.map((o) => (
                  <div key={o.id} className="surface rounded-2xl p-6 hover:bg-white/[0.04] transition-all group">
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/5 pb-6">
                      <div className="space-y-3">
                        <div className="flex items-center gap-3">
                          <StatusBadge status={o.status} />
                          <span className="text-[10px] font-bold text-white/20 uppercase tracking-widest">{formatDate(o.createdAt)}</span>
                        </div>
                        <div className="font-mono text-[10px] text-primary/60 tracking-wider">#{o.id.slice(0, 8).toUpperCase()}</div>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] font-bold text-white/20 uppercase tracking-widest mb-1">Total do Pedido</p>
                        <div className="font-display text-2xl font-bold tabular-nums text-white">{brl(o.total)}</div>
                      </div>
                    </div>

                    <div className="py-6 space-y-2">
                      {o.items.map((it, i) => (
                        <div key={i} className="flex justify-between text-sm">
                          <span className="text-white/60 font-medium">{it.quantity}x {it.name}</span>
                          <span className="font-display font-bold text-white/80 tabular-nums">{brl(Number(it.lineTotal ?? it.price * it.quantity))}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between border-t border-white/5 pt-6">
                      <Button variant="outline" size="sm" onClick={() => repeatOrder(o)} className="rounded-xl bg-white/5 border-white/5 hover:bg-white/10 text-white/80">
                        <RefreshCw className="mr-2 h-3.5 w-3.5" /> Repetir pedido
                      </Button>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-bold text-white/20 uppercase tracking-widest">Status Atual</span>
                        <span className="text-xs font-bold text-white/90">{ORDER_STATUS_LABEL[o.status] ?? o.status}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>

          {/* FAVORITOS */}
          <TabsContent value="favorites">
            {favProducts.length === 0 ? (
              <EmptyState
                title="Sem favoritos"
                text="Salve seus produtos preferidos para encontrá-los facilmente aqui."
                action={<Link to="/" className="inline-flex items-center rounded-xl bg-primary px-6 py-3 text-sm font-bold text-white shadow-lg shadow-primary/20">Explorar Catálogo</Link>}
              />
            ) : (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {favProducts.map((p) => (
                  <div key={p.id} className="surface rounded-2xl overflow-hidden group">
                    <Link to="/" className="block relative aspect-[4/3] overflow-hidden">
                      <img src={p.image} alt={p.name} loading="lazy" decoding="async"
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110" />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0d0d0f] to-transparent opacity-60" />
                    </Link>
                    <div className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-display text-base font-bold text-white line-clamp-1">{p.name}</h3>
                        <span className="text-primary font-bold tabular-nums">{brl(p.price)}</span>
                      </div>
                      <p className="mt-2 text-xs text-white/40 line-clamp-2 leading-relaxed">{p.description}</p>
                  <div className="mt-6 flex items-center justify-between">
                    <Link to="/" className="text-[10px] font-bold text-primary uppercase tracking-widest hover:text-primary/80 transition-colors">Ver Detalhes</Link>
                    <button onClick={() => rmFav.mutate(p.id)}
                      className="flex items-center gap-1 text-[10px] font-bold text-rose-500/60 uppercase tracking-widest hover:text-rose-500 transition-colors">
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

function EmptyState({ title, text, action }: { title: string; text: string; action?: React.ReactNode }) {
  return (
    <div className="surface rounded-2xl border-dashed border-white/5 py-16 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-white/[0.02] border border-white/5 mx-auto mb-4">
        <Package className="h-6 w-6 text-white/20" />
      </div>
      <p className="font-display text-xl font-bold text-white">{title}</p>
      <p className="mt-2 text-sm text-white/40 max-w-xs mx-auto">{text}</p>
      {action && <div className="mt-8">{action}</div>}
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
