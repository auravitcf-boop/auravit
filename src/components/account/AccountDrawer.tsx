import { useMemo, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Heart, LogOut, Package, RefreshCw, ShoppingBag, UserRound, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/admin/DashboardTab";
import { useAuth } from "@/hooks/useAuth";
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
import { brl, digitsOnly, formatDate, maskPhone } from "@/utils/format";
import { cartKey, ORDER_STATUS_LABEL, type Order, type Product } from "@/types";

export function AccountDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { session } = useAuth();
  const { data: client } = useMyClient();
  const { update: updateClient } = useMyClientMutations();
  const { data: orders = [] } = useMyOrders();
  const { data: favs = [] } = useFavorites();
  const { data: products = [] } = useProducts(true);
  const { remove: rmFav } = useFavoriteMutations();
  const signOut = useSignOut();

  const favProducts = useMemo(
    () => favs.map((f) => products.find((p) => p.id === f.productId)).filter(Boolean) as Product[],
    [favs, products],
  );

  const handleSignOut = async () => {
    await signOut();
    toast.success("Você saiu");
    onClose();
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
    if (added) onClose();
  };

  return (
    <>
      <div
        className={`fixed inset-0 z-40 bg-foreground/30 backdrop-blur-sm transition-opacity ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={onClose}
      />
      <aside
        className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col glass-strong transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`}
      >
        <header className="flex items-center justify-between border-b border-border/60 p-5">
          <Link
            to="/"
            onClick={onClose}
            aria-label="Ir para a página inicial"
            className="group flex items-center gap-2 rounded-full p-1 -m-1 transition hover:bg-white/60"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-full gradient-brand text-primary-foreground shadow-[0_6px_18px_-6px_hsl(var(--primary)/0.55)] ring-1 ring-white/60 transition group-hover:scale-105">
              <UserRound className="h-5 w-5" />
            </span>
            <div className="pr-1">
              <h2 className="font-display text-lg leading-tight group-hover:text-primary">
                Olá{client?.name ? `, ${client.name.split(" ")[0]}` : ""}
              </h2>
              {session?.user?.email && (
                <p className="text-[11px] text-muted-foreground">{session.user.email}</p>
              )}
            </div>
          </Link>

          <button
            aria-label="Fechar"
            onClick={onClose}
            className="rounded-full p-2 text-muted-foreground hover:bg-white/70"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5">
          <Tabs defaultValue="orders" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="orders"><Package className="mr-1.5 h-4 w-4" />Pedidos</TabsTrigger>
              <TabsTrigger value="favorites"><Heart className="mr-1.5 h-4 w-4" />Favoritos</TabsTrigger>
              <TabsTrigger value="profile"><UserRound className="mr-1.5 h-4 w-4" />Perfil</TabsTrigger>
            </TabsList>

            <TabsContent value="orders" className="mt-4">
              {orders.length === 0 ? (
                <Empty
                  title="Sem pedidos ainda"
                  text="Explore o catálogo e faça seu primeiro pedido."
                />
              ) : (
                <ul className="space-y-3">
                  {orders.slice(0, 5).map((o) => (
                    <li key={o.id} className="glass rounded-2xl border border-border/60 p-3">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <StatusBadge status={o.status} />
                            <span className="text-[11px] text-muted-foreground">{formatDate(o.createdAt)}</span>
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-muted-foreground">#{o.id.slice(0, 8)}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono text-sm font-semibold">{brl(o.total)}</div>
                          <div className="text-[10px] text-muted-foreground">{o.items.length} item(s)</div>
                        </div>
                      </div>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <span className="truncate text-[11px] text-muted-foreground">
                          {ORDER_STATUS_LABEL[o.status] ?? o.status}
                        </span>
                        <Button variant="outline" size="sm" onClick={() => repeatOrder(o)}>
                          <RefreshCw className="mr-1 h-3 w-3" /> Repetir
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>

            <TabsContent value="favorites" className="mt-4">
              {favProducts.length === 0 ? (
                <Empty title="Nada favoritado" text="Toque no coração nos produtos do catálogo." />
              ) : (
                <ul className="space-y-2">
                  {favProducts.map((p) => (
                    <li key={p.id} className="glass flex items-center gap-3 rounded-2xl border border-border/60 p-2">
                      <Link
                        to="/produto/$id"
                        params={{ id: p.id }}
                        onClick={onClose}
                        className="flex flex-1 items-center gap-3"
                      >
                        <img src={p.image} alt={p.name} loading="lazy" className="h-12 w-12 rounded-xl object-cover" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">{p.name}</div>
                          <div className="font-mono text-xs text-muted-foreground">{brl(p.price)}</div>
                        </div>
                      </Link>
                      <button
                        onClick={() => rmFav.mutate(p.id)}
                        className="rounded-full p-2 text-muted-foreground hover:text-destructive"
                        aria-label="Remover"
                      >
                        <Heart className="h-4 w-4 fill-current" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </TabsContent>

            <TabsContent value="profile" className="mt-4">
              <ProfileForm
                key={client?.id ?? "loading"}
                initialName={client?.name ?? ""}
                initialPhone={client?.whatsapp ?? ""}
                email={session?.user?.email ?? ""}
                onSave={async (name, phone) => {
                  await updateClient.mutateAsync({ name, whatsapp: phone });
                  toast.success("Dados atualizados");
                }}
              />
            </TabsContent>
          </Tabs>
        </div>

        <div className="border-t border-border/60 p-4 space-y-2">
          <Link
            to="/minha-conta"
            onClick={onClose}
            className="flex w-full items-center justify-center gap-1.5 rounded-full gradient-brand px-4 py-2 text-sm font-medium text-primary-foreground shadow-md"
          >
            <ShoppingBag className="h-4 w-4" /> Ver conta completa
          </Link>
          <Button variant="outline" onClick={handleSignOut} className="w-full">
            <LogOut className="mr-1.5 h-4 w-4" /> Sair
          </Button>
        </div>
      </aside>
    </>
  );
}

function Empty({ title, text }: { title: string; text: string }) {
  return (
    <div className="glass rounded-2xl border border-dashed border-border/60 p-6 text-center">
      <p className="font-display text-base">{title}</p>
      <p className="mt-1 text-xs text-muted-foreground">{text}</p>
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
    <form onSubmit={submit} className="glass space-y-3 rounded-2xl border border-border/60 p-4">
      <div>
        <Label>Email</Label>
        <Input value={email} disabled className="opacity-60" />
      </div>
      <div>
        <Label htmlFor="ad-name">Nome</Label>
        <Input id="ad-name" value={name} onChange={(e) => setName(e.target.value)} />
      </div>
      <div>
        <Label htmlFor="ad-phone">WhatsApp</Label>
        <Input
          id="ad-phone"
          value={phone}
          onChange={(e) => setPhone(maskPhone(e.target.value))}
          placeholder="(11) 99999-9999"
          inputMode="tel"
        />
      </div>
      <Button type="submit" disabled={busy} className="w-full gradient-brand text-primary-foreground">
        {busy ? "Salvando..." : "Salvar alterações"}
      </Button>
    </form>
  );
}
