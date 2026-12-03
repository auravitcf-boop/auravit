import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Heart, LayoutGrid, LogOut, MessageCircle, Package, ShoppingBag, UserRound } from "lucide-react";
import { toast } from "sonner";

import { SiteFooter, SiteHeader } from "@/components/brand/Logo";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { useCartCount } from "@/hooks/useCart";
import {
  useFavorites,
  useFavoriteMutations,
  useMyClient,
  useMyClientMutations,
  useMyOrders,
  useProducts,
  useSignOut,
} from "@/hooks/useDb";
import { cartStorage } from "@/services/storage";
import { STORE_WHATSAPP } from "@/config/store";
import { brl, digitsOnly, formatDate, maskPhone, orderCode, waLink } from "@/utils/format";
import { cartKey, ORDER_STATUS_LABEL, type Order, type Product, type Client } from "@/types";

const CartDrawer = lazy(() => import("@/components/catalog/CartDrawer").then((m) => ({ default: m.CartDrawer })));

type TabValue = "orders" | "favorites" | "profile" | "settings";

/** Cor da etiqueta de cada situação do pedido. */
const STATUS_PILL: Record<string, string> = {
  pending: "bg-[#fff4dc] text-[#9a6200]",
  waiting_client: "bg-[#fff4dc] text-[#9a6200]",
  confirmed: "bg-[#e5f0fc] text-primary",
  delivering: "bg-[#e5f0fc] text-primary",
  dispatched: "bg-[#e5f0fc] text-primary",
  delivered: "bg-[#e6f6ed] text-emerald-700",
  cancelled: "bg-[#fdeaea] text-[#b42318]",
};

const HELP_URL =
  waLink(STORE_WHATSAPP, "Olá! Preciso de ajuda com a minha conta.") ?? `https://wa.me/${STORE_WHATSAPP}`;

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
  const cartCount = useCartCount();
  const [isCartOpen, setIsCartOpen] = useState(false);

  const [activeTab, setActiveTab] = useState<TabValue>(() => {
    if (typeof window === "undefined") return "orders";
    const p = new URLSearchParams(window.location.search).get("tab");
    return ["favorites", "profile", "orders", "settings"].includes(p as string) ? (p as TabValue) : "orders";
  });

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [session, loading, navigate]);

  useEffect(() => {
    const handler = () => setIsCartOpen(true);
    window.addEventListener("auravit:open-cart", handler);
    return () => window.removeEventListener("auravit:open-cart", handler);
  }, []);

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

  if (loading || !session)
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-b-2 border-primary"></div>
      </div>
    );

  const fullName = client?.name?.trim() || "Cliente";
  const email = session.user?.email ?? "";
  const initials = (client?.name ?? email ?? "A")
    .split(" ")
    .map((s) => s[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();

  const openTab = (t: TabValue) => {
    setActiveTab(t);
    window.history.replaceState(null, "", `?tab=${t}`);
  };

  const tabs = [
    { v: "orders" as const, label: "Meus pedidos", icon: Package, count: orders.length },
    { v: "favorites" as const, label: "Favoritos", icon: Heart, count: favProducts.length },
    { v: "profile" as const, label: "Dados pessoais", icon: UserRound, count: undefined },
  ];
  const current = activeTab === "favorites" || activeTab === "profile" ? activeTab : "orders";
  const itemCls = "flex h-11 w-full items-center gap-[11px] rounded-[10px] px-3 text-sm font-bold transition";
  const avatar = (size: string) => (
    <span className={`grid shrink-0 place-items-center rounded-full bg-[#e5f0fc] font-extrabold text-primary ${size}`}>
      {initials}
    </span>
  );

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader cartCount={cartCount} onOpenCart={() => setIsCartOpen(true)} current="conta" />

      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pb-12 pt-4 sm:px-6 sm:pt-6">
        {/* Celular: nome, Painel e Sair numa linha */}
        <div className="mb-4 flex items-center gap-3 md:hidden">
          {avatar("h-10 w-10 text-sm")}
          <div className="min-w-0 flex-1">
            <p className="truncate text-[15px] font-extrabold text-foreground">{fullName}</p>
            <p className="truncate text-[12.5px] font-semibold text-muted-foreground">{email}</p>
          </div>
          {isAdmin && (
            <Link
              to="/admin"
              aria-label="Painel"
              className="grid h-9 w-9 place-items-center rounded-[10px] border border-border bg-card text-muted-foreground"
            >
              <LayoutGrid className="h-4 w-4" />
            </Link>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sair"
            className="grid h-9 w-9 place-items-center rounded-[10px] border border-border bg-card text-muted-foreground"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>

        <div className="grid items-start gap-4 md:grid-cols-[250px_minmax(0,1fr)] md:gap-5">
          <nav className="grid grid-cols-3 gap-1 rounded-[16px] border border-border bg-card p-1.5 md:block md:p-4">
            <div className="hidden items-center gap-3 px-1 pb-4 pt-1 md:flex">
              {avatar("h-[46px] w-[46px] text-[15px]")}
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold text-foreground">{fullName}</p>
                <p className="truncate text-xs font-semibold text-muted-foreground">{email}</p>
              </div>
            </div>
            {tabs.map((t) => {
              const on = current === t.v;
              const Icon = t.icon;
              return (
                <button
                  key={t.v}
                  type="button"
                  onClick={() => openTab(t.v)}
                  aria-current={on ? "page" : undefined}
                  className={`${itemCls} whitespace-nowrap max-md:h-10 max-md:justify-center max-md:gap-1 max-md:px-1 max-md:text-[13px] ${
                    on ? "bg-[#e5f0fc] text-primary" : "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  }`}
                >
                  <Icon className="h-[18px] w-[18px] shrink-0 max-md:hidden" />
                  {t.label}
                  {t.count !== undefined && (
                    <span className="text-xs font-bold tabular-nums text-muted-foreground md:ml-auto">{t.count}</span>
                  )}
                </button>
              );
            })}
            <div className="hidden md:block">
              <a
                href={HELP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={`${itemCls} text-muted-foreground hover:bg-secondary hover:text-foreground`}
              >
                <MessageCircle className="h-[18px] w-[18px]" /> Ajuda no WhatsApp
              </a>
              {isAdmin && (
                <Link
                  to="/admin"
                  className={`${itemCls} text-muted-foreground hover:bg-secondary hover:text-foreground`}
                >
                  <LayoutGrid className="h-[18px] w-[18px]" /> Painel
                </Link>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className={`${itemCls} text-muted-foreground hover:bg-secondary hover:text-destructive`}
              >
                <LogOut className="h-[18px] w-[18px]" /> Sair
              </button>
            </div>
          </nav>

          <section className="min-w-0">
            {current === "orders" && (
              <div className="rounded-[16px] border border-border bg-card p-[18px] sm:p-[22px]">
                <h2 className="text-[17px] font-extrabold text-foreground">Meus pedidos</h2>
                {orders.length === 0 ? (
                  <EmptyBox
                    icon={ShoppingBag}
                    title="Nenhum pedido ainda"
                    text="Quando você comprar, seus pedidos aparecem aqui."
                  />
                ) : (
                  <div className="mt-1 divide-y divide-[#eef3f9]">
                    {orders.map((o) => (
                      <OrderCard
                        key={o.id}
                        order={o}
                        image={
                          o.items[0]?.productImage ?? products.find((p) => p.id === o.items[0]?.productId)?.image ?? ""
                        }
                        onRepeat={() => repeatOrder(o)}
                      />
                    ))}
                  </div>
                )}
              </div>
            )}

            {current === "favorites" && (
              <div className="rounded-[16px] border border-border bg-card p-[18px] sm:p-[22px]">
                <h2 className="text-[17px] font-extrabold text-foreground">Favoritos</h2>
                {favProducts.length === 0 ? (
                  <EmptyBox
                    icon={Heart}
                    title="Nenhum favorito ainda"
                    text="Toque no coração de um produto da loja para guardar aqui."
                  />
                ) : (
                  <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {favProducts.map((p) => (
                      <FavoriteCard key={p.id} product={p} onRemove={() => rmFav.mutate(p.id)} />
                    ))}
                  </div>
                )}
              </div>
            )}

            {current === "profile" && (
              <div className="rounded-[16px] border border-border bg-card p-[18px] sm:p-[22px]">
                <h2 className="text-[17px] font-extrabold text-foreground">Dados pessoais</h2>
                <div className="mt-4">
                  <ProfileForm
                    key={client?.id ?? "loading"}
                    initialData={client ?? {}}
                    email={email}
                    onSave={async (clientData) => {
                      await updateClient.mutateAsync(clientData);
                      toast.success("Seus dados foram atualizados com sucesso!");
                    }}
                  />
                </div>
              </div>
            )}

            {/* Celular: ajuda no fim */}
            <a
              href={HELP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 flex items-center gap-3 rounded-[16px] border border-border bg-card px-4 py-3.5 text-sm font-bold text-foreground md:hidden"
            >
              <MessageCircle className="h-[18px] w-[18px] text-emerald-600" />
              <span className="flex-1">Precisa de ajuda?</span>
              <span className="text-[13px] text-emerald-600">Conversar no WhatsApp</span>
            </a>
          </section>
        </div>
      </main>

      <SiteFooter />

      {isCartOpen && (
        <Suspense fallback={null}>
          <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}

function EmptyBox({ icon: Icon, title, text }: { icon: React.ElementType; title: string; text: string }) {
  return (
    <div className="px-6 py-10 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-[12px] bg-[#f1f6fb] text-muted-foreground">
        <Icon className="h-5 w-5" />
      </span>
      <p className="mt-3 text-[15px] font-extrabold text-foreground">{title}</p>
      <p className="mt-1 text-[13.5px] text-muted-foreground">{text}</p>
      <Link
        to="/"
        className="mt-5 inline-flex h-[46px] items-center rounded-[10px] bg-primary px-5 text-sm font-bold text-primary-foreground transition hover:opacity-95"
      >
        Ver produtos
      </Link>
    </div>
  );
}

function OrderCard({ order, image, onRepeat }: { order: Order; image: string; onRepeat: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const code = orderCode(order);
  const count = order.items.reduce((n, it) => n + Number(it.quantity ?? 1), 0);
  const summary = order.items
    .map(
      (it) =>
        `${it.quantity}× ${it.name}${it.variant === "box" ? " · Caixa" : it.variant === "unit" ? " · Ampola" : ""}`,
    )
    .join(", ");
  const canTrack = order.deliveryType === "standard" && (order.status === "dispatched" || order.status === "delivered");

  return (
    <div className="py-4 last:pb-0">
      <div className="flex flex-wrap items-center gap-x-3.5 gap-y-3">
        <span className="h-14 w-14 shrink-0 overflow-hidden rounded-[12px] bg-[#f1f6fb] p-1">
          {image && (
            <img src={image} alt="" loading="lazy" className="h-full w-full object-contain mix-blend-multiply" />
          )}
        </span>
        <span className="min-w-[150px] flex-1">
          <b className="block text-sm font-extrabold text-foreground">{code}</b>
          <span className="mt-0.5 block text-[12.5px] font-semibold text-muted-foreground">
            {formatDate(order.createdAt)} · {count} {count === 1 ? "item" : "itens"} · {brl(order.total)}
          </span>
        </span>
        <span
          className={`whitespace-nowrap rounded-full px-3 py-[5px] text-xs font-extrabold ${STATUS_PILL[order.status] ?? "bg-secondary text-muted-foreground"}`}
        >
          {ORDER_STATUS_LABEL[order.status] ?? order.status}
        </span>
        <span className="flex items-center gap-2 max-sm:w-full">
          {canTrack && (
            <Link
              to={`/r/${encodeURIComponent(code.replace(/^#/, ""))}` as never}
              className="inline-flex h-10 items-center justify-center rounded-[10px] bg-primary px-4 text-[13px] font-extrabold text-primary-foreground transition hover:bg-primary/90 max-sm:flex-1"
            >
              Rastrear
            </Link>
          )}
          <button
            type="button"
            onClick={onRepeat}
            className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-[10px] border border-border bg-card px-4 text-[13px] font-extrabold text-foreground transition hover:bg-secondary max-sm:flex-1"
          >
            Repetir pedido
          </button>
        </span>
      </div>
      <div className="mt-2 flex items-baseline gap-3 sm:pl-[70px]">
        <p className="line-clamp-1 min-w-0 flex-1 text-[13px] text-muted-foreground">{summary}</p>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="shrink-0 text-[13px] font-bold text-primary hover:opacity-75"
        >
          {expanded ? "Ocultar itens" : "Ver itens"}
        </button>
      </div>
      {expanded && (
        <div className="mt-2.5 space-y-2 rounded-[12px] bg-[#f1f6fb] p-4 sm:ml-[70px]">
          {order.items.map((it, i) => (
            <div key={i} className="flex items-center justify-between gap-3 text-[13.5px]">
              <span className="min-w-0 font-semibold text-foreground">
                {it.quantity}× {it.name}
              </span>
              <span className="shrink-0 font-bold tabular-nums text-foreground">
                {brl(Number(it.lineTotal ?? it.price * it.quantity))}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function FavoriteCard({ product, onRemove }: { product: Product; onRemove: () => void }) {
  return (
    <div className="relative overflow-hidden rounded-[16px] border border-border bg-card">
      <button
        type="button"
        onClick={onRemove}
        aria-label="Remover dos favoritos"
        className="absolute right-2 top-2 z-10 grid h-8 w-8 place-items-center rounded-full bg-card/90 text-rose-500 shadow-sm transition hover:bg-card"
      >
        <Heart className="h-4 w-4 fill-current" />
      </button>
      <Link to="/produto/$id" params={{ id: product.id }} className="block">
        <div className="m-2.5 h-[128px] rounded-[12px] bg-background sm:h-[170px]">
          <img
            src={product.image}
            alt={product.name}
            loading="lazy"
            className="h-full w-full object-contain p-3 mix-blend-multiply"
          />
        </div>
        <div className="px-3.5 pb-3.5">
          <p className="line-clamp-2 text-sm font-extrabold leading-tight text-foreground">{product.name}</p>
          <p className="mt-1.5 text-base font-extrabold tabular-nums text-primary">
            {product.available ? brl(product.price) : "Indisponível"}
          </p>
        </div>
      </Link>
    </div>
  );
}

function ProfileForm({
  initialData,
  email,
  onSave,
}: {
  initialData: Partial<Client>;
  email: string;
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
    try {
      await onSave({ ...formData, name: cleanName, whatsapp: digits });
    } catch {
      toast.error("Erro ao salvar dados.");
    } finally {
      setBusy(false);
    }
  };

  const update = (field: keyof Client, val: any) => {
    setFormData((p) => ({ ...p, [field]: val }));

    // Auto-fetch address when CEP is 8 digits
    if (field === "cep") {
      const digits = digitsOnly(val);
      if (digits.length === 8) {
        fetch(`https://viacep.com.br/ws/${digits}/json/`)
          .then((res) => res.json())
          .then((data) => {
            if (!data.erro) {
              setFormData((p) => ({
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

  const labelCls = "mb-1.5 block text-[12.5px] font-bold text-foreground";
  const inputCls =
    "h-[46px] rounded-[10px] border border-border bg-card text-[15px] shadow-none focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15 focus-visible:ring-offset-0";

  return (
    <form onSubmit={submit} className="space-y-5">
      <div>
        <p className={labelCls}>E-mail de acesso</p>
        <div className="flex h-[46px] items-center gap-2.5 rounded-[10px] border border-border bg-secondary px-3 text-sm font-semibold text-muted-foreground">
          <UserRound className="h-4 w-4 shrink-0" />
          <span className="truncate">{email}</span>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="pf-name" className={labelCls}>
            Nome completo
          </Label>
          <Input
            id="pf-name"
            value={formData.name || ""}
            onChange={(e) => update("name", e.target.value)}
            className={inputCls}
            placeholder="Como você quer ser chamado?"
          />
        </div>
        <div>
          <Label htmlFor="pf-phone" className={labelCls}>
            WhatsApp
          </Label>
          <Input
            id="pf-phone"
            value={phone}
            onChange={(e) => setPhone(maskPhone(e.target.value))}
            placeholder="(00) 00000-0000"
            inputMode="tel"
            className={inputCls}
          />
        </div>
        <div>
          <Label htmlFor="pf-cpf" className={labelCls}>
            CPF
          </Label>
          <Input
            id="pf-cpf"
            value={formData.cpf || ""}
            onChange={(e) => update("cpf", e.target.value)}
            placeholder="000.000.000-00"
            className={inputCls}
          />
        </div>
        <div>
          <Label htmlFor="pf-cep" className={labelCls}>
            CEP
          </Label>
          <Input
            id="pf-cep"
            value={formData.cep || ""}
            onChange={(e) => update("cep", e.target.value)}
            placeholder="00000-000"
            className={inputCls}
          />
        </div>
      </div>

      <div>
        <p className={labelCls}>Endereço de entrega</p>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input
            aria-label="Rua"
            value={formData.street || ""}
            onChange={(e) => update("street", e.target.value)}
            placeholder="Rua / Avenida"
            className={`${inputCls} sm:col-span-2`}
          />
          <Input
            aria-label="Número"
            value={formData.number || ""}
            onChange={(e) => update("number", e.target.value)}
            placeholder="Número"
            className={inputCls}
          />
          <Input
            aria-label="Bairro"
            value={formData.neighborhood || ""}
            onChange={(e) => update("neighborhood", e.target.value)}
            placeholder="Bairro"
            className={inputCls}
          />
          <Input
            aria-label="Cidade"
            value={formData.city || ""}
            onChange={(e) => update("city", e.target.value)}
            placeholder="Cidade"
            className={inputCls}
          />
          <Input
            aria-label="Estado"
            value={formData.state || ""}
            onChange={(e) => update("state", e.target.value)}
            placeholder="Estado (UF)"
            maxLength={2}
            className={inputCls}
          />
        </div>
      </div>

      <button
        type="submit"
        disabled={busy}
        className="inline-flex h-[46px] w-full items-center justify-center rounded-[10px] bg-primary px-6 text-[15px] font-extrabold text-primary-foreground transition hover:opacity-95 disabled:opacity-60 sm:w-auto"
      >
        {busy ? "Salvando..." : "Salvar alterações"}
      </button>
    </form>
  );
}
