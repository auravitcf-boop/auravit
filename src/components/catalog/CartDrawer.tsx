import { useEffect, useMemo, useState } from "react";
import { LogIn, Minus, Plus, ShieldCheck, ShoppingBag, Trash2, Truck, X } from "lucide-react";
import { toast } from "sonner";
import { z } from "zod";
import { Link, useNavigate } from "@tanstack/react-router";

import { cartStorage } from "@/services/storage";
import { cartKey, parseCartKey, type Product } from "@/types";
import { brl, digitsOnly, isValidCPF, maskCEP, maskCPF, maskPhone } from "@/utils/format";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { useProducts, useMyClient, useMyClientMutations } from "@/hooks/useDb";
import { useAuth } from "@/hooks/useAuth";
import { createOrder, ensureMyClient } from "@/services/db";
import { INSURANCE_RATE, SHIPPING_STANDARD, STORE_WHATSAPP } from "@/config/store";

const schema = z.object({
  name: z.string().trim().min(2, "Informe seu nome completo").max(120),
  email: z.string().trim().email("E-mail inválido").max(160),
  phone: z.string().refine((v) => digitsOnly(v).length >= 10, "Telefone inválido"),
  cpf: z.string().refine(isValidCPF, "CPF inválido"),
  cep: z.string().refine((v) => digitsOnly(v).length === 8, "CEP inválido"),
  street: z.string().trim().min(3, "Informe a rua/logradouro").max(160),
  number: z.string().trim().min(1, "Informe o número").max(20),
  complement: z.string().trim().max(80).optional().or(z.literal("")),
  district: z.string().trim().min(2, "Informe o bairro").max(80),
  city: z.string().trim().min(2, "Informe a cidade").max(80),
  state: z.string().trim().length(2, "UF inválida"),
});


type Line = {
  key: string;
  product: Product;
  variant: "unit" | "box";
  qty: number;
  unitPrice: number;
  displayName: string;
};

function useCart(): Record<string, number> {
  const [cart, setCart] = useState<Record<string, number>>({});
  useEffect(() => {
    setCart(cartStorage.get());
    const handler = () => setCart(cartStorage.get());
    window.addEventListener("auravit:auravit:cart", handler as EventListener);
    window.addEventListener("storage", handler);
    return () => {
      window.removeEventListener("auravit:auravit:cart", handler as EventListener);
      window.removeEventListener("storage", handler);
    };
  }, []);
  return cart;
}

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const cart = useCart();
  const navigate = useNavigate();
  const { session, loading: authLoading } = useAuth();
  const { data: products = [] } = useProducts(true);
  const { data: myClient } = useMyClient();
  const { update: updateMyClient } = useMyClientMutations();

  const [checkout, setCheckout] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [cpf, setCpf] = useState("");
  const [cep, setCep] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [district, setDistrict] = useState("");
  const [city, setCity] = useState("");
  const [uf, setUf] = useState("");
  const [insurance, setInsurance] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  // Pré-preenche a partir da ficha do cliente logado (ou do cadastro auth)
  useEffect(() => {
    if (session?.user?.email) setEmail((e) => e || session.user.email || "");
    if (myClient) {
      setName((n) => n || myClient.name || "");
      setPhone((p) => p || (myClient.whatsapp ? maskPhone(myClient.whatsapp) : ""));
      return;
    }
    if (session?.user) {
      const meta = (session.user.user_metadata ?? {}) as { name?: string; full_name?: string; whatsapp?: string; phone?: string };
      const fallbackName =
        meta.name || meta.full_name || (session.user.email ? session.user.email.split("@")[0] : "");
      const fallbackPhone = meta.whatsapp || meta.phone || "";
      if (fallbackName) setName((n) => n || fallbackName);
      if (fallbackPhone) setPhone((p) => p || maskPhone(fallbackPhone));
    }
  }, [myClient, session]);

  // Preenchimento automático do endereço a partir do CEP (ViaCEP)
  const lookupCep = async (value: string) => {
    const d = digitsOnly(value);
    if (d.length !== 8) return;
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${d}/json/`);
      if (!res.ok) throw new Error("cep");
      const j = (await res.json()) as {
        erro?: boolean; logradouro?: string; bairro?: string; localidade?: string; uf?: string;
      };
      if (j.erro) {
        toast.error("CEP não encontrado. Preencha o endereço manualmente.");
        return;
      }
      setStreet(j.logradouro || "");
      setDistrict(j.bairro || "");
      setCity(j.localidade || "");
      setUf((j.uf || "").toUpperCase());
    } catch {
      toast.error("Não foi possível buscar o CEP. Preencha manualmente.");
    } finally {
      setCepLoading(false);
    }
  };


  // Persistência automática: quando o usuário sai do campo, salva contato para próximos pedidos.
  const persistContact = async (nextName?: string, nextPhone?: string) => {
    if (!session) return;
    const finalName = (nextName ?? name).trim();
    const finalPhoneRaw = digitsOnly(nextPhone ?? phone);
    if (finalName.length < 2 && finalPhoneRaw.length < 10) return;
    try {
      const current = myClient ?? await ensureMyClient({
        name: finalName || (session.user.email?.split("@")[0] ?? ""),
        whatsapp: finalPhoneRaw,
      });
      const patch: { name?: string; whatsapp?: string } = {};
      if (finalName.length >= 2 && finalName !== current.name) patch.name = finalName;
      if (finalPhoneRaw.length >= 10 && finalPhoneRaw !== digitsOnly(current.whatsapp)) {
        patch.whatsapp = finalPhoneRaw;
      }
      if (Object.keys(patch).length > 0) {
        await updateMyClient.mutateAsync(patch);
      }
    } catch {
      /* silencioso — não interrompe checkout se falhar salvar */
    }
  };


  const lines: Line[] = useMemo(() => {
    return Object.entries(cart)
      .map(([key, qty]) => {
        const { productId, variant } = parseCartKey(key);
        const product = products.find((x) => x.id === productId);
        if (!product) return null;
        const isBox = variant === "box" && product.boxPrice;
        const unitPrice = isBox ? (product.boxPrice ?? 0) : product.price;
        const displayName = isBox ? `${product.name} · Caixa` : product.name;
        return { key, product, variant: isBox ? "box" : "unit", qty, unitPrice, displayName } as Line;
      })
      .filter(Boolean) as Line[];
  }, [cart, products]);

  const subtotal = lines.reduce((s, l) => s + l.unitPrice * l.qty, 0);
  const shipping = SHIPPING_STANDARD;
  const insuranceFee = insurance ? subtotal * INSURANCE_RATE : 0;
  const total = subtotal + shipping + insuranceFee;

  const setQty = (key: string, qty: number) => {
    const c = { ...cartStorage.get() };
    if (qty <= 0) delete c[key]; else c[key] = qty;
    cartStorage.set(c);
  };

  const clear = () => cartStorage.set({});

  const goLogin = () => {
    onClose();
    navigate({ to: "/auth" });
  };

  const openWhatsApp = (message: string) => {
    const text = encodeURIComponent(message);
    const url = STORE_WHATSAPP
      ? `https://wa.me/${STORE_WHATSAPP}?text=${text}`
      : `https://wa.me/?text=${text}`;
    const w = window.open(url, "_blank", "noopener,noreferrer");
    if (!w) window.location.href = url;
  };

  const submit = async () => {
    if (authLoading) return;
    if (!session) {
      toast.error("Faça login para finalizar o pedido");
      goLogin();
      return;
    }
    const parsed = schema.safeParse({
      name, email, phone, cpf, cep, street, number, complement, district, city, state: uf,
    });
    if (!parsed.success) return toast.error(parsed.error.issues[0]?.message ?? "Verifique os dados");
    if (lines.length === 0) return toast.error("Carrinho vazio");
    setBusy(true);
    try {
      // Garante que exista uma ficha de cliente para o usuário logado
      const client = myClient
        ? myClient
        : await ensureMyClient({ name: parsed.data.name, whatsapp: parsed.data.phone });

      // Atualiza dados de contato se o cliente ajustou
      if (parsed.data.name !== client.name || digitsOnly(parsed.data.phone) !== digitsOnly(client.whatsapp)) {
        await updateMyClient.mutateAsync({ name: parsed.data.name, whatsapp: parsed.data.phone });
      }

      const address =
        `${parsed.data.street}, ${parsed.data.number}` +
        `${parsed.data.complement ? ` - ${parsed.data.complement}` : ""}` +
        ` - ${parsed.data.district}, ${parsed.data.city}/${parsed.data.state} - CEP ${parsed.data.cep}`;

      const notes = [
        `E-mail: ${parsed.data.email}`,
        `CPF: ${parsed.data.cpf}`,
        `Endereço: ${address}`,
        `Frete: Padrão (${brl(shipping)})`,
        `Seguro de envio: ${insurance ? `Sim (+10% = ${brl(insuranceFee)})` : "Não"}`,
      ].join("\n");

      const created = await createOrder({
        clientId: client.id,
        clientName: parsed.data.name,
        clientPhone: parsed.data.phone,
        discountType: "none",
        discountValue: 0,
        deliveryFee: shipping + insuranceFee,
        notes,
        status: "confirmed",
        items: lines.map((l) => {
          const units = l.variant === "box" ? (l.product.unitsPerBox ?? 1) : 1;
          return {
            productId: l.product.id,
            name: l.displayName,
            price: l.unitPrice,
            quantity: l.qty,
            dosesPerUnit: (l.product.dosesPerUnit ?? 1) * units,
            weeksPerDose: l.product.weeksPerDose ?? 1,
            variant: l.variant,
            itemDiscountType: "none",
            itemDiscountValue: 0,
          };
        }),
      });

      const message = [
        "*Novo pedido — Auravit*",
        created?.id ? `Pedido: ${created.id.slice(0, 8).toUpperCase()}` : "",
        "",
        "*Itens*",
        ...lines.map((l) => `• ${l.qty}x ${l.displayName} — ${brl(l.unitPrice * l.qty)}`),
        "",
        `Subtotal: ${brl(subtotal)}`,
        `Frete padrão: ${brl(shipping)}`,
        insurance ? `Seguro de envio (10%): ${brl(insuranceFee)}` : "Sem seguro de envio",
        `*Total: ${brl(total)}*`,
        "",
        "*Comprador*",
        `Nome: ${parsed.data.name}`,
        `E-mail: ${parsed.data.email}`,
        `WhatsApp: ${parsed.data.phone}`,
        `CPF: ${parsed.data.cpf}`,
        "",
        "*Endereço de entrega*",
        address,
      ].filter(Boolean).join("\n");

      openWhatsApp(message);

      toast.success("Pedido enviado! Confirme os detalhes no WhatsApp.");
      clear();
      setCheckout(false);
      onClose();
      navigate({
        to: "/obrigado",
        search: { order: created?.id, total },
      });

    } catch (e: any) {
      const raw = String(e?.message ?? "");
      const m = raw.toLowerCase();
      const friendly =
        m.includes("product not found") ? "Um dos produtos não está mais disponível. Atualize a página." :
        m.includes("invalid quantity") ? "Quantidade inválida em um dos itens." :
        m.includes("client does not belong") ? "Sessão expirada. Entre novamente para finalizar." :
        m.includes("authentication required") || m.includes("jwt") || m.includes("permission")
          ? "Faça login para finalizar o pedido."
          : (raw || "Falha ao registrar pedido");
      toast.error(friendly);
    } finally { setBusy(false); }
  };


  void cartKey;

  return (
    <>
      <div className={`fixed inset-0 z-40 bg-foreground/30 backdrop-blur-sm transition-opacity ${open ? "opacity-100" : "pointer-events-none opacity-0"}`}
        onClick={onClose} />
      <aside className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col glass-strong transition-transform duration-300 ${open ? "translate-x-0" : "translate-x-full"}`}>
        <header className="flex items-center justify-between border-b border-border/60 p-5">
          <div className="flex items-center gap-2">
            <ShoppingBag className="h-5 w-5 text-primary" />
            <h2 className="font-display text-lg">Seu carrinho</h2>
          </div>
          <button aria-label="Fechar" onClick={onClose}
            className="rounded-full p-2 text-muted-foreground hover:bg-white/70">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-5">
          {lines.length === 0 ? (
            <div className="mt-16 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-secondary text-primary">
                <ShoppingBag className="h-7 w-7" />
              </div>
              <p className="mt-4 font-display text-lg">Carrinho vazio</p>
              <p className="mt-1 text-sm text-muted-foreground">Adicione produtos do catálogo.</p>
            </div>
          ) : (
            <ul className="space-y-3">
              {lines.map((l) => (
                <li key={l.key} className="glass flex gap-3 rounded-2xl p-3 animate-fade-in">
                  <img src={l.product.image} alt={l.displayName} loading="lazy" decoding="async"
                    className="h-16 w-16 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{l.displayName}</div>
                    <div className="text-xs font-medium tabular-nums text-muted-foreground">{brl(l.unitPrice)}</div>
                    <div className="mt-2 flex items-center gap-2">
                      <button className="rounded-full border border-border bg-white/70 p-1 hover:bg-white"
                        onClick={() => setQty(l.key, l.qty - 1)} aria-label="Diminuir">
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="text-sm font-semibold tabular-nums">{l.qty}</span>
                      <button className="rounded-full border border-border bg-white/70 p-1 hover:bg-white"
                        onClick={() => setQty(l.key, l.qty + 1)} aria-label="Aumentar">
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button className="ml-auto rounded-full p-1 text-muted-foreground hover:text-destructive"
                        onClick={() => setQty(l.key, 0)} aria-label="Remover">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <div className="text-right font-display text-sm font-semibold tabular-nums">{brl(l.unitPrice * l.qty)}</div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {lines.length > 0 && (
          <div className="max-h-[70vh] overflow-y-auto border-t border-border/60 p-5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Subtotal</span>
              <span className="text-sm tabular-nums">{brl(subtotal)}</span>
            </div>
            <div className="mt-1 flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Frete padrão</span>
              <span className="text-sm tabular-nums">{brl(shipping)}</span>
            </div>
            {insurance && (
              <div className="mt-1 flex items-center justify-between">
                <span className="text-sm text-muted-foreground">Seguro de envio (10%)</span>
                <span className="text-sm tabular-nums">{brl(insuranceFee)}</span>
              </div>
            )}
            <div className="mt-1 flex items-center justify-between">
              <span className="text-sm font-medium">Total</span>
              <span className="font-display text-lg font-bold tabular-nums text-foreground">{brl(total)}</span>
            </div>

            {!session && !authLoading ? (
              <div className="mt-4 space-y-2">
                <p className="text-xs text-muted-foreground">
                  Para enviar o pedido é preciso ter uma conta — assim você acompanha o status, favorita produtos e repete pedidos.
                </p>
                <Button onClick={goLogin} className="w-full gradient-brand text-primary-foreground shadow-md">
                  <LogIn className="mr-1.5 h-4 w-4" /> Entrar / criar conta
                </Button>
                <Button variant="outline" onClick={clear} className="w-full">Esvaziar</Button>
              </div>
            ) : !checkout ? (
              <div className="mt-4 grid grid-cols-2 gap-2">
                <Button variant="outline" onClick={clear}>Esvaziar</Button>
                <Button onClick={() => setCheckout(true)} className="gradient-brand text-primary-foreground shadow-md">Finalizar</Button>
              </div>
            ) : (
              <div className="mt-4 space-y-5 animate-fade-in">
                {/* Dados do comprador */}
                <section className="space-y-3">
                  <h3 className="font-display text-sm font-semibold">Dados do comprador</h3>
                  <div>
                    <Label htmlFor="ck-name">Nome completo</Label>
                    <Input id="ck-name" value={name} autoComplete="name"
                      onChange={(e) => setName(e.target.value)}
                      onBlur={(e) => persistContact(e.target.value, undefined)}
                      placeholder="Seu nome completo" />
                  </div>
                  <div>
                    <Label htmlFor="ck-email">E-mail</Label>
                    <Input id="ck-email" type="email" value={email} autoComplete="email"
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@email.com" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="ck-phone">Telefone (WhatsApp)</Label>
                      <Input id="ck-phone" value={phone} inputMode="tel" autoComplete="tel"
                        onChange={(e) => setPhone(maskPhone(e.target.value))}
                        onBlur={(e) => persistContact(undefined, e.target.value)}
                        placeholder="(11) 99999-9999" />
                    </div>
                    <div>
                      <Label htmlFor="ck-cpf">CPF</Label>
                      <Input id="ck-cpf" value={cpf} inputMode="numeric"
                        onChange={(e) => setCpf(maskCPF(e.target.value))}
                        placeholder="000.000.000-00" />
                    </div>
                  </div>
                </section>

                {/* Endereço de entrega */}
                <section className="space-y-3">
                  <h3 className="font-display text-sm font-semibold">Endereço de entrega</h3>
                  <div>
                    <Label htmlFor="ck-cep">CEP</Label>
                    <Input id="ck-cep" value={cep} inputMode="numeric" autoComplete="postal-code"
                      onChange={(e) => {
                        const v = maskCEP(e.target.value);
                        setCep(v);
                        if (digitsOnly(v).length === 8) void lookupCep(v);
                      }}
                      onBlur={(e) => void lookupCep(e.target.value)}
                      placeholder="00000-000" />
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      {cepLoading ? "Buscando endereço..." : "Digite o CEP e preenchemos o endereço automaticamente."}
                    </p>
                  </div>
                  <div>
                    <Label htmlFor="ck-street">Rua / Logradouro</Label>
                    <Input id="ck-street" value={street} onChange={(e) => setStreet(e.target.value)} placeholder="Av. Exemplo" />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <Label htmlFor="ck-number">Número</Label>
                      <Input id="ck-number" value={number} onChange={(e) => setNumber(e.target.value)} placeholder="123" />
                    </div>
                    <div>
                      <Label htmlFor="ck-comp">Complemento</Label>
                      <Input id="ck-comp" value={complement} onChange={(e) => setComplement(e.target.value)} placeholder="Apto 45" />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="ck-district">Bairro</Label>
                    <Input id="ck-district" value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="Centro" />
                  </div>
                  <div className="grid grid-cols-[1fr_5rem] gap-2">
                    <div>
                      <Label htmlFor="ck-city">Cidade</Label>
                      <Input id="ck-city" value={city} onChange={(e) => setCity(e.target.value)} placeholder="São Paulo" />
                    </div>
                    <div>
                      <Label htmlFor="ck-uf">Estado</Label>
                      <Input id="ck-uf" value={uf} maxLength={2}
                        onChange={(e) => setUf(e.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase())}
                        placeholder="SP" />
                    </div>
                  </div>
                </section>

                {/* Entrega e opções */}
                <section className="space-y-3">
                  <h3 className="font-display text-sm font-semibold">Entrega e opções</h3>

                  <div className="glass rounded-2xl p-3">
                    <div className="flex items-center gap-2">
                      <Truck className="h-4 w-4 text-primary" />
                      <span className="text-sm font-medium">Prazo para Rastreio</span>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Enviamos o código de rastreio em até 48 horas após a confirmação do pagamento.
                      Acompanhe seu pedido em tempo real!
                    </p>
                  </div>

                  <div className="glass flex items-center justify-between rounded-2xl p-3">
                    <div>
                      <div className="text-sm font-medium">Tipo de frete</div>
                      <div className="text-xs text-muted-foreground">Padrão</div>
                    </div>
                    <span className="font-display text-sm font-semibold tabular-nums">{brl(shipping)}</span>
                  </div>

                  <div className="glass rounded-2xl p-3">
                    <label htmlFor="ck-insurance" className="flex cursor-pointer items-start gap-3">
                      <Checkbox id="ck-insurance" checked={insurance}
                        onCheckedChange={(v) => setInsurance(v === true)} className="mt-0.5" />
                      <span>
                        <span className="flex items-center gap-1.5 text-sm font-medium">
                          <ShieldCheck className="h-4 w-4 text-primary" />
                          Adicionar seguro de envio (+10%)
                        </span>
                        <span className="mt-1 block text-xs text-muted-foreground">
                          Seguro de envio que garante cobertura em caso de extravio, dano ou problemas na entrega.
                        </span>
                        <span className="mt-1 block text-xs text-muted-foreground">
                          Pedidos sem seguro são de responsabilidade do comprador. Não nos responsabilizamos por
                          problemas no transporte.
                        </span>
                      </span>
                    </label>
                  </div>
                </section>

                <Button onClick={submit} disabled={busy} className="w-full gradient-brand text-primary-foreground shadow-md">
                  {busy ? "Enviando..." : "Finalizar via WhatsApp"}
                </Button>
                <div className="flex justify-between text-xs">
                  <button onClick={() => setCheckout(false)} className="text-muted-foreground hover:text-foreground">Voltar</button>
                  <Link to="/minha-conta" onClick={onClose} className="text-primary hover:underline">Ver meus pedidos</Link>
                </div>
              </div>
            )}
          </div>
        )}

      </aside>
    </>
  );
}
