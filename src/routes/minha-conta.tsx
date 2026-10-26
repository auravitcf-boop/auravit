import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { 
  Heart, LogOut, Package, RefreshCw, ShieldCheck, 
  ShoppingBag, User, MapPin, CreditCard, UserRound,
  Settings, ChevronRight, Bell, Clock, Search, MessageCircle
} from "lucide-react";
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
import { cn } from "@/lib/utils";

type TabValue = "orders" | "favorites" | "profile" | "settings";

export const Route = createFileRoute("/minha-conta")({
  validateSearch: (s: Record<string, unknown>): { tab?: TabValue } => {
    const t = s.tab;
    return ["favorites", "profile", "orders", "settings"].includes(t as string) ? { tab: t as TabValue } : {};
  },
  head: () => ({
    meta: [
      { title: "Minha conta — Auravit" },
      { name: "description", content: "Acompanhe seus pedidos e dados da conta Auravit." },
      { property: "og:title", content: "Minha conta — Auravit" },
      { property: "og:description", content: "Acompanhe seus pedidos e dados da conta Auravit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [{ rel: "canonical", href: "https://auravit.lovable.app/minha-conta" }],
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
    return ["favorites", "profile", "orders", "settings"].includes(p as string) ? (p as TabValue) : "orders";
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
    if (added) {
      toast.success("Produtos adicionados ao carrinho!");
      navigate({ to: "/" });
    }
  };

  if (loading || !session) return (
    <div className="page-aurora flex min-h-screen items-center justify-center">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
    </div>
  );

  const firstName = client?.name ? client.name.split(" ")[0] : "";
  const initials = (client?.name ?? session.user?.email ?? "A")
    .split(" ").map((s) => s[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();

  return (
    <div className="page-aurora min-h-screen">
      {/* Dynamic Header */}
      <header className="sticky top-3 z-40 w-full px-3 pt-3 sm:px-6">
        <nav className="mx-auto flex h-16 max-w-4xl items-center justify-between gap-2 rounded-full border border-border bg-card py-2 pl-3 pr-2 sm:pl-5">
          <Link to="/" aria-label="Auravit — início" className="min-w-0 shrink">
            <Logo />
          </Link>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <span className="hidden h-6 w-px bg-border sm:block" />
            <Link to="/" className="hidden rounded-full px-4 py-2 text-sm font-medium text-foreground transition hover:bg-muted sm:inline-flex">Loja</Link>
            <Link to="/minha-conta" aria-label="Minha conta" className="inline-flex h-10 w-10 items-center justify-center gap-2 rounded-full bg-muted text-sm font-medium text-foreground sm:w-auto sm:px-3 text-sm font-medium text-foreground">
              <UserRound className="h-5 w-5 sm:hidden" />
              <span className="hidden sm:inline">Minha conta</span>
            </Link>
            {isAdmin && (
              <Link to="/admin" aria-label="Painel administrativo" title="Painel administrativo"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-primary transition hover:bg-primary/10">
                <ShieldCheck className="h-5 w-5" />
              </Link>
            )}
            <button onClick={handleSignOut} aria-label="Sair" title="Sair"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-destructive">
              <LogOut className="h-5 w-5" />
            </button>
            <span className="hidden h-6 w-px bg-border sm:block" />
            <Link to="/"
              className="inline-flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-3.5 text-sm font-semibold text-primary-foreground transition hover:opacity-95 active:scale-[0.97] sm:px-5">
              <ShoppingBag className="h-4 w-4" />
              <span className="hidden min-[400px]:inline">Carrinho</span>
            </Link>
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Hero */}
        <section className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-r from-primary to-primary/80 p-6 text-primary-foreground sm:p-8">
          <div aria-hidden className="pointer-events-none absolute inset-0 opacity-25 [background-image:radial-gradient(currentColor_1px,transparent_1px)] [background-size:14px_14px] [mask-image:linear-gradient(90deg,black,transparent_40%,transparent_60%,black)]" />
          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-card text-primary">
                <span className="font-display text-3xl font-bold">{initials}</span>
              </div>
              <div className="min-w-0">
                <h1 className="truncate font-display text-2xl font-bold tracking-tight sm:text-3xl">
                  Olá, {firstName || "Cliente"}
                </h1>
                <p className="truncate text-sm text-primary-foreground/85">{session.user?.email}</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                { label: "Pedidos", value: orders.length, icon: <Package className="h-5 w-5" /> },
                { label: favProducts.length === 1 ? "Favorito" : "Favoritos", value: favProducts.length, icon: <Heart className="h-5 w-5" /> },
              ].map((s) => (
                <div key={s.label} className="flex items-center gap-3 rounded-2xl bg-card px-4 py-3 text-foreground sm:min-w-44">
                  <span className="grid h-10 w-10 place-items-center rounded-full bg-primary/10 text-primary">{s.icon}</span>
                  <div>
                    <p className="font-display text-xl font-bold tabular-nums">{s.value}</p>
                    <p className="text-xs text-muted-foreground">{s.label}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-6">
          <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            {([
              { v: "orders", label: "Meus pedidos", icon: <Package className="h-4 w-4" /> },
              { v: "favorites", label: "Favoritos", icon: <Heart className="h-4 w-4" /> },
              { v: "profile", label: "Dados pessoais", icon: <UserRound className="h-4 w-4" /> },
            ] as const).map((t) => (
              <button
                key={t.v}
                type="button"
                onClick={() => { setActiveTab(t.v as TabValue); window.history.replaceState(null, "", `?tab=${t.v}`); }}
                className={`flex shrink-0 items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${activeTab === t.v ? "bg-primary text-primary-foreground" : "bg-secondary text-foreground hover:bg-secondary/70"}`}
              >
                {t.icon} {t.label}
              </button>
            ))}
          </nav>

          <div className="min-w-0 rounded-3xl border border-border bg-card p-5 sm:p-8">
            <Tabs value={activeTab} className="w-full">
              {/* ORDERS CONTENT */}
              <TabsContent value="orders" className="mt-0 space-y-6 focus-visible:outline-none">
                <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
                  <div>
                    <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Pedidos recentes</h2>
                    <p className="text-sm text-muted-foreground">Acompanhe o status e histórico de suas compras.</p>
                  </div>
                  <div className="glass-surface flex items-center gap-2 rounded-full px-3 py-1.5">
                    <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                    <span className="text-xs font-medium text-muted-foreground">Últimos 12 meses</span>
                  </div>
                </header>

                {orders.length === 0 ? (
                  <div className="glass-surface flex flex-col items-center justify-center rounded-3xl py-20">
                    <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/5">
                      <ShoppingBag className="h-10 w-10 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-bold text-foreground">Nenhum pedido ainda</h3>
                    <p className="text-sm text-muted-foreground mt-1 mb-8">Comece a explorar nosso catálogo exclusivo.</p>
                    <Link to="/">
                      <Button className="h-12 rounded-full bg-primary px-8 font-bold shadow-[0_16px_34px_-18px_rgba(8,112,201,0.95)] transition-all hover:scale-[1.03] active:scale-95">
                        Ir para o Catálogo
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <div className="grid gap-4">
                    {orders.map((o) => (
                      <OrderCard key={o.id} order={o} onRepeat={() => repeatOrder(o)} />
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* FAVORITES CONTENT */}
              <TabsContent value="favorites" className="mt-0 space-y-6 focus-visible:outline-none">
                 <header className="mb-2">
                  <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Meus Favoritos</h2>
                  <p className="text-sm text-muted-foreground">Produtos que você salvou para comprar depois.</p>
                </header>

                {favProducts.length === 0 ? (
                  <div className="glass-surface flex flex-col items-center justify-center rounded-3xl py-20">
                    <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-primary/5">
                      <Heart className="h-10 w-10 text-muted-foreground" />
                    </div>
                    <h3 className="text-lg font-bold text-foreground">Lista vazia</h3>
                    <p className="text-sm text-muted-foreground mt-1 mb-8">Marque com um coração seus itens favoritos no catálogo.</p>
                    <Link to="/">
                      <Button variant="outline" className="h-12 rounded-full border-white/70 bg-card/60 px-8 font-bold backdrop-blur hover:bg-card">
                        Explorar Produtos
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                    {favProducts.map((p) => (
                      <FavoriteCard key={p.id} product={p} onRemove={() => rmFav.mutate(p.id)} />
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* PROFILE CONTENT */}
              <TabsContent value="profile" className="mt-0 space-y-6 focus-visible:outline-none">
                <header className="mb-2">
                  <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">Minhas Informações</h2>
                  <p className="text-sm text-muted-foreground">Gerencie seus dados de contato e endereço de entrega.</p>
                </header>

                <div className="glass-strong rounded-3xl p-8">
                  <ProfileForm
                    key={client?.id ?? "loading"}
                    initialData={client ?? {}}
                    email={session.user?.email ?? ""}
                    onSave={async (clientData) => {
                      await updateClient.mutateAsync(clientData);
                      toast.success("Seus dados foram atualizados com sucesso!");
                    }}
                  />
                </div>
              </TabsContent>
            </Tabs>
          </div>
        </div>

        <section className="mt-6 flex flex-col gap-4 rounded-2xl border border-primary/15 bg-primary/5 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-success text-primary-foreground">
              <MessageCircle className="h-6 w-6" />
            </span>
            <div>
              <h3 className="font-display text-base font-bold text-foreground">Precisa de ajuda?</h3>
              <p className="text-sm text-muted-foreground">Fale com a nossa equipe pelo WhatsApp.</p>
            </div>
          </div>
          <Button variant="outline" className="rounded-full border-primary text-primary hover:bg-primary/10" onClick={() => window.open("https://wa.me/5522988367127", "_blank")}>
            Conversar no WhatsApp
          </Button>
        </section>
      </main>
    </div>
  );
}

function NavButton({ active, onClick, icon, label, count }: { 
  active: boolean; onClick: () => void; icon: React.ReactNode; label: string; count?: number;
}) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "flex w-full items-center justify-between rounded-xl px-4 py-3 text-sm font-medium transition-all group",
        active 
          ? "bg-primary text-primary-foreground shadow-[0_14px_28px_-16px_rgba(8,112,201,0.95)]" 
          : "text-muted-foreground hover:bg-card/70 hover:text-foreground"
      )}
    >
      <div className="flex items-center gap-3">
        <span className={cn("transition-colors", active ? "text-white" : "text-muted-foreground group-hover:text-primary")}>
          {icon}
        </span>
        {label}
      </div>
      {count !== undefined && (
        <span className={cn(
          "flex h-5 min-w-[20px] items-center justify-center rounded-full px-1.5 text-[10px] font-bold tabular-nums",
          active ? "bg-card/20 text-white" : "bg-secondary text-muted-foreground"
        )}>
          {count}
        </span>
      )}
    </button>
  );
}

function OrderCard({ order, onRepeat }: { order: Order; onRepeat: () => void }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="group glass-surface glass-hover overflow-hidden rounded-3xl">
      <div className="p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 rounded-xl bg-secondary flex items-center justify-center border border-border/40 group-hover:bg-primary/5 transition-colors">
              <Package className="h-6 w-6 text-muted-foreground group-hover:text-primary transition-colors" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-sm font-bold text-foreground">Pedido #{order.id.slice(0, 8).toUpperCase()}</span>
                <StatusBadge status={order.status} />
              </div>
              <p className="text-xs text-muted-foreground font-medium">{formatDate(order.createdAt)}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-0.5">Total</p>
            <p className="text-lg font-bold text-foreground num">{brl(order.total)}</p>
          </div>
        </div>

        <div className="space-y-3">
          {order.items.slice(0, expanded ? undefined : 2).map((it, i) => (
            <div key={i} className="flex items-center justify-between text-sm py-1 border-b border-border last:border-0">
              <div className="flex items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-secondary text-[10px] font-bold text-muted-foreground">
                  {it.quantity}x
                </span>
                <span className="font-medium text-foreground truncate max-w-[200px] sm:max-w-md">{it.name}</span>
              </div>
              <span className="font-bold text-foreground tabular-nums">{brl(Number(it.lineTotal ?? it.price * it.quantity))}</span>
            </div>
          ))}
        </div>

        {order.items.length > 2 && (
          <button 
            onClick={() => setExpanded(!expanded)}
            className="mt-4 text-xs font-bold text-primary hover:text-primary/80 transition-colors flex items-center gap-1"
          >
            {expanded ? "Ver menos" : `Ver mais ${order.items.length - 2} itens`}
            <ChevronRight className={cn("h-3 w-3 transition-transform", expanded && "rotate-90")} />
          </button>
        )}

        <div className="mt-6 pt-6 border-t border-border flex items-center justify-between gap-4">
          <Button 
            variant="outline" 
            size="sm" 
            onClick={onRepeat}
            className="h-10 rounded-full border-white/70 bg-card/60 px-4 text-xs font-bold backdrop-blur transition-all hover:bg-card active:scale-95"
          >
            <RefreshCw className="mr-2 h-3.5 w-3.5" /> Repetir Pedido
          </Button>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground font-medium">
             <Bell className="h-3.5 w-3.5" />
             Status: {ORDER_STATUS_LABEL[order.status] ?? order.status}
          </div>
        </div>
      </div>
    </div>
  );
}

function FavoriteCard({ product, onRemove }: { product: Product; onRemove: () => void }) {
  return (
    <div className="group glass-surface glass-hover overflow-hidden rounded-3xl">
      <div className="aspect-[4/3] overflow-hidden relative">
        <img 
          src={product.image} 
          alt={product.name} 
          className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" 
        />
        <div className="absolute top-3 right-3">
          <button 
            onClick={onRemove}
            className="h-8 w-8 rounded-full bg-card/90 backdrop-blur shadow-sm flex items-center justify-center text-rose-500 hover:bg-rose-500 hover:text-white transition-all active:scale-90"
          >
            <Heart className="h-4 w-4 fill-current" />
          </button>
        </div>
      </div>
      <div className="p-5">
        <h3 className="text-sm font-bold text-foreground truncate mb-1">{product.name}</h3>
        <p className="text-xs text-muted-foreground line-clamp-1 mb-4">{product.description}</p>
        <div className="flex items-center justify-between">
          <span className="text-base font-bold text-primary tabular-nums">{brl(product.price)}</span>
          <Link to="/">
            <Button size="sm" variant="ghost" className="h-8 rounded-lg text-xs font-bold hover:text-primary hover:bg-primary/5">
              Ver Detalhes
            </Button>
          </Link>
        </div>
      </div>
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
    if (!cleanName || cleanName.length < 2) {
      toast.error("O nome deve ter pelo menos 2 caracteres.");
      return;
    }
    if (digits.length < 10 || digits.length > 13) {
      toast.error("Por favor, informe um WhatsApp válido.");
      return;
    }
    setBusy(true);
    try { await onSave({ ...formData, name: cleanName, whatsapp: digits }); } 
    catch { toast.error("Erro ao salvar dados."); }
    finally { setBusy(false); }
  };

  const update = (field: keyof Client, val: any) => {
    setFormData(p => ({ ...p, [field]: val }));
    
    // Auto-fetch address when CEP is 8 digits
    if (field === "cep") {
      const digits = digitsOnly(val);
      if (digits.length === 8) {
        fetch(`https://viacep.com.br/ws/${digits}/json/`)
          .then(res => res.json())
          .then(data => {
            if (!data.erro) {
              setFormData(p => ({
                ...p,
                street: data.logradouro,
                neighborhood: data.bairro,
                city: data.localidade,
                state: data.uf,
              }));
            }
          })
          .catch(() => {});
      }
    }
  };

  return (
    <form onSubmit={submit} className="space-y-8">
      <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground/70">Conta de Acesso</Label>
          <div className="mt-2 flex items-center gap-3 rounded-2xl border border-white/70 bg-card/50 p-4">
            <UserRound className="h-5 w-5 text-muted-foreground" />
            <span className="text-sm font-medium text-muted-foreground">{email}</span>
            <span className="ml-auto text-[10px] font-bold text-muted-foreground uppercase tracking-tight">Email de Login</span>
          </div>
        </div>

        <div>
          <Label htmlFor="pf-name" className="text-xs font-bold uppercase tracking-wider text-muted-foreground/70">Nome Completo</Label>
          <Input id="pf-name" value={formData.name || ""} onChange={(e) => update("name", e.target.value)} className="mt-2 h-11 rounded-xl border-white/70 bg-card/60 focus:bg-card focus:ring-primary/20" placeholder="Como você quer ser chamado?" />
        </div>

        <div>
          <Label htmlFor="pf-phone" className="text-xs font-bold uppercase tracking-wider text-muted-foreground/70">WhatsApp</Label>
          <Input id="pf-phone" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(00) 00000-0000" inputMode="tel" className="mt-2 h-11 rounded-xl border-white/70 bg-card/60 focus:bg-card focus:ring-primary/20" />
        </div>

        <div>
          <Label htmlFor="pf-cpf" className="text-xs font-bold uppercase tracking-wider text-muted-foreground/70">CPF</Label>
          <Input id="pf-cpf" value={formData.cpf || ""} onChange={(e) => update("cpf", e.target.value)} placeholder="000.000.000-00" className="mt-2 h-11 rounded-xl border-white/70 bg-card/60 focus:bg-card focus:ring-primary/20" />
        </div>

        <div>
          <Label htmlFor="pf-cep" className="text-xs font-bold uppercase tracking-wider text-muted-foreground/70">CEP</Label>
          <Input id="pf-cep" value={formData.cep || ""} onChange={(e) => update("cep", e.target.value)} placeholder="00000-000" className="mt-2 h-11 rounded-xl border-white/70 bg-card/60 focus:bg-card focus:ring-primary/20" />
        </div>

        <div className="sm:col-span-2 space-y-4">
           <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground/70">Endereço de Entrega</Label>
           <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <Input value={formData.street || ""} onChange={(e) => update("street", e.target.value)} placeholder="Rua / Avenida" className="h-11 rounded-xl border-white/70 bg-card/60 focus:bg-card" />
              </div>
              <div>
                <Input value={formData.number || ""} onChange={(e) => update("number", e.target.value)} placeholder="Número" className="h-11 rounded-xl border-white/70 bg-card/60 focus:bg-card" />
              </div>
              <div>
                <Input value={formData.neighborhood || ""} onChange={(e) => update("neighborhood", e.target.value)} placeholder="Bairro" className="h-11 rounded-xl border-white/70 bg-card/60 focus:bg-card" />
              </div>
              <div>
                <Input value={formData.city || ""} onChange={(e) => update("city", e.target.value)} placeholder="Cidade" className="h-11 rounded-xl border-white/70 bg-card/60 focus:bg-card" />
              </div>
              <div>
                <Input value={formData.state || ""} onChange={(e) => update("state", e.target.value)} placeholder="Estado (UF)" maxLength={2} className="h-11 rounded-xl border-white/70 bg-card/60 focus:bg-card" />
              </div>
           </div>
        </div>
      </div>

      <div className="pt-4">
        <Button 
          type="submit" 
          disabled={busy} 
          className="h-12 w-full min-w-[200px] rounded-full bg-primary font-bold text-primary-foreground shadow-[0_16px_34px_-18px_rgba(8,112,201,0.95)] transition-all hover:scale-[1.01] active:scale-[0.98] sm:w-auto"
        >
          {busy ? "Salvando..." : "Salvar Alterações"}
        </Button>
      </div>
    </form>
  );
}