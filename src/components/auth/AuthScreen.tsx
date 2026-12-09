import { useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";

import {
  ArrowRight,
  Eye,
  EyeOff,
  Heart,
  Loader2,
  Lock,
  Mail,
  Package,
  Phone,
  ShieldAlert,
  Truck,
  UserRound,
  Zap,
} from "lucide-react";

import { SecureHeader, SiteFooter, SiteHeader } from "@/components/brand/Logo";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useCartCount } from "@/hooks/useCart";
import { digitsOnly, maskPhone } from "@/utils/format";

const CartDrawer = lazy(() =>
  import("@/components/catalog/CartDrawer").then((m) => ({ default: m.CartDrawer })),
);

// Validação sem a biblioteca zod (assim ela não entra no carregamento inicial do site).
// Mesmas regras e mensagens de antes; devolve a primeira mensagem de erro ou null.
const EMAIL_RE = /^(?!\.)(?!.*\.\.)([A-Z0-9_'+\-.]*)[A-Z0-9_+-]@([A-Z0-9][A-Z0-9-]*\.)+[A-Z]{2,}$/i;
function checkEmail(email: string): string | null {
  if (!EMAIL_RE.test(email)) return "Email inválido";
  if (email.length > 255) return "Email muito longo";
  return null;
}
function validateLogin(v: { email: string; password: string }): string | null {
  return (
    checkEmail(v.email) ??
    (v.password.length < 1
      ? "Informe sua senha"
      : v.password.length > 200
        ? "Senha muito longa"
        : null)
  );
}
function validateSignup(v: {
  name: string;
  phone: string;
  email: string;
  password: string;
}): string | null {
  if (v.name.length < 2) return "Nome muito curto";
  if (v.name.length > 80) return "Nome muito longo";
  if (digitsOnly(v.phone).length < 10) return "Telefone inválido";
  return (
    checkEmail(v.email) ??
    (v.password.length < 1
      ? "Informe a senha"
      : v.password.length > 200
        ? "Senha muito longa"
        : null)
  );
}

const BENEFITS = [
  [Package, "Pedidos em um só lugar", "Acompanhe cada compra e o rastreio."],
  [Zap, "Compra mais rápida", "Seus dados já preenchidos no próximo pedido."],
  [Heart, "Favoritos sempre com você", "Seus itens salvos em qualquer aparelho."],
] as const;
const TRACK_STEPS = ["Confirmado", "Despachado", "A caminho", "Entregue"] as const;

/** Painel azul ao lado do formulário: o que a conta oferece e uma ilustração do acompanhamento. */
function AccountShowcase() {
  return (
    <section
      aria-label="Vantagens da conta"
      className="relative isolate flex flex-col overflow-hidden rounded-[26px] p-6 shadow-[var(--shadow-float)] hero-blue sm:p-9 lg:min-h-[600px] lg:p-11"
    >
      <Package
        aria-hidden
        strokeWidth={1}
        className="pointer-events-none absolute -right-10 -top-8 -z-10 h-[190px] w-[190px] opacity-15 sm:h-[300px] sm:w-[300px]"
      />
      <p className="text-[11px] font-extrabold uppercase tracking-[0.28em] opacity-80">
        Minha conta
      </p>
      <h2 className="mt-3 text-[28px] font-extrabold leading-[1.05] tracking-tight sm:text-[40px] lg:text-[46px]">
        Sua Auravit,
        <br />
        mais perto.
      </h2>
      <p className="mt-3 max-w-[420px] text-sm leading-relaxed opacity-90 sm:text-base">
        Tudo o que você precisa para comprar com praticidade.
      </p>

      <ul className="mt-7 hidden max-w-[460px] divide-y divide-primary-foreground/15 sm:block">
        {BENEFITS.map(([Icon, title, text]) => (
          <li key={title} className="flex items-center gap-4 py-3.5">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-primary-foreground/20 bg-primary-foreground/10">
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-extrabold">{title}</p>
              <p className="text-[13px] opacity-85">{text}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="mt-auto hidden pt-8 lg:block">
        <div className="grid grid-cols-[auto_minmax(0,0.75fr)_minmax(0,1.7fr)] items-center gap-3.5 rounded-2xl border border-primary-foreground/15 bg-hero-top/70 p-5">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary-foreground/15">
            <Truck className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11.5px] opacity-75">Exemplo de acompanhamento</p>
            <p className="text-[13.5px] font-bold leading-snug">Status e rastreio da sua compra.</p>
          </div>
          <ol aria-hidden className="grid grid-cols-4 text-center text-[11px]">
            {TRACK_STEPS.map((step, i) => (
              <li
                key={step}
                className={`relative pt-5 ${i === 2 ? "font-extrabold" : "opacity-80"}`}
              >
                {i > 0 && (
                  <span
                    className={`absolute right-1/2 top-[5px] h-0.5 w-full ${i <= 2 ? "bg-primary-foreground" : "bg-primary-foreground/25"}`}
                  />
                )}
                <span
                  className={`absolute left-1/2 top-0 z-10 h-3 w-3 -translate-x-1/2 rounded-full ${
                    i === 2
                      ? "bg-primary-foreground ring-4 ring-primary-foreground/30"
                      : i < 2
                        ? "bg-primary-foreground"
                        : "bg-primary-foreground/35"
                  }`}
                />
                {step}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

export function AuthScreen({
  initialMode,
  redirectOnLogin = true,
  admin = false,
}: {
  initialMode?: "login" | "signup";
  redirectOnLogin?: boolean;
  /** Entrada do painel (/admin): cabeçalho simples, sem a busca e o carrinho da loja. */
  admin?: boolean;
}) {
  const navigate = useNavigate();
  const { session, loading } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">(initialMode ?? "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cartCount = useCartCount();
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWide, setIsWide] = useState(false);

  useEffect(() => {
    if (loading || !session || !redirectOnLogin) return;
    navigate({ to: "/", replace: true });
  }, [session, loading, navigate]);

  // Em telas largas o campo de e-mail já começa selecionado (no celular não, para não abrir o teclado).
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const sync = () => setIsWide(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  const translateError = (msg: string): string => {
    const m = msg.toLowerCase();
    if (m.includes("invalid login credentials")) return "Email ou senha incorretos.";
    if (m.includes("user already registered")) return "Este email já tem cadastro. Faça login.";
    return msg;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const clean = { name: name.trim(), phone, email: email.trim(), password };
    const invalid = mode === "login" ? validateLogin(clean) : validateSignup(clean);

    if (invalid) {
      setError(invalid);
      return;
    }

    setBusy(true);
    try {
      if (mode === "login") {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: clean.email,
          password: clean.password,
        });
        if (err) throw err;
      } else {
        const { error: err } = await supabase.auth.signUp({
          email: clean.email,
          password: clean.password,
          options: {
            data: { name: clean.name, whatsapp: digitsOnly(clean.phone ?? "") },
            emailRedirectTo: `${window.location.origin}/minha-conta`,
          },
        });
        if (err) throw err;
      }
    } catch (err: any) {
      setError(translateError(err?.message ?? "Falha ao autenticar"));
    } finally {
      setBusy(false);
    }
  };

  const isSignup = mode === "signup";
  const switchMode = (next: "login" | "signup") => {
    if (busy) return;
    setError(null);
    setMode(next);
  };

  const fieldCls =
    "h-[52px] w-full rounded-2xl border border-border bg-card pl-12 pr-4 text-[15px] text-foreground shadow-none transition-colors placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15 focus-visible:ring-offset-0";
  const fieldLabel = "mb-2 block text-[13.5px] font-bold text-foreground";
  const fieldIcon =
    "pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground";

  return (
    <div className="flex min-h-dvh flex-col bg-background font-sans">
      {admin ? (
        <SecureHeader label="Área restrita" />
      ) : (
        <SiteHeader cartCount={cartCount} onOpenCart={() => setIsCartOpen(true)} current="conta" />
      )}
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 items-start px-4 py-5 sm:px-6 sm:py-8 lg:items-center lg:py-12">
        <div
          className={`grid w-full gap-6 lg:gap-14 ${admin ? "mx-auto max-w-[440px]" : "lg:grid-cols-[1.15fr_minmax(0,0.85fr)] lg:items-stretch"}`}
        >
          {!admin && <AccountShowcase />}
          <div className="flex min-w-0 flex-col justify-center lg:py-6">
            <div
              role="tablist"
              aria-label="Entrar ou criar conta"
              className="flex gap-7 border-b border-border"
            >
              {(["login", "signup"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  disabled={busy}
                  onClick={() => switchMode(m)}
                  className={`-mb-px h-11 border-b-[3px] px-1 text-[15px] transition ${
                    mode === m
                      ? "border-primary font-extrabold text-foreground"
                      : "border-transparent font-semibold text-muted-foreground hover:text-foreground"
                  }`}
                >
                  {m === "login" ? "Entrar" : "Criar conta"}
                </button>
              ))}
            </div>

            <h1 className="mt-7 text-[28px] font-extrabold leading-tight tracking-tight text-foreground sm:text-[32px]">
              {isSignup ? "Crie sua conta" : "Que bom te ver!"}
            </h1>
            <p className="mb-6 mt-2 text-sm leading-normal text-muted-foreground">
              {admin
                ? "Entre com a sua conta para acessar o painel."
                : isSignup
                  ? "Leva menos de um minuto."
                  : "Acesse sua conta para continuar."}
            </p>

            <form onSubmit={submit} className="space-y-3.5">
              {isSignup && (
                <>
                  <div>
                    <Label htmlFor="name" className={fieldLabel}>
                      Nome
                    </Label>
                    <div className="relative">
                      <UserRound aria-hidden className={fieldIcon} />
                      <Input
                        id="name"
                        value={name}
                        disabled={busy}
                        onChange={(e) => setName(e.target.value)}
                        required
                        className={fieldCls}
                        placeholder="Seu nome completo"
                        autoComplete="name"
                      />
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="phone" className={fieldLabel}>
                      WhatsApp
                    </Label>
                    <div className="relative">
                      <Phone aria-hidden className={fieldIcon} />
                      <Input
                        id="phone"
                        value={phone}
                        inputMode="tel"
                        required
                        disabled={busy}
                        onChange={(e) => setPhone(maskPhone(e.target.value))}
                        placeholder="(11) 99999-9999"
                        className={fieldCls}
                        autoComplete="tel"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <Label htmlFor="email" className={fieldLabel}>
                  E-mail
                </Label>
                <div className="relative">
                  <Mail aria-hidden className={fieldIcon} />
                  <Input
                    id="email"
                    type="email"
                    autoFocus={isWide && !isSignup}
                    value={email}
                    required
                    disabled={busy}
                    placeholder="seu@email.com"
                    onChange={(e) => setEmail(e.target.value)}
                    className={fieldCls}
                    autoComplete="email"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="password" className={fieldLabel}>
                  Senha
                </Label>
                <div className="relative">
                  <Lock aria-hidden className={fieldIcon} />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    required
                    minLength={1}
                    disabled={busy}
                    placeholder="••••••••"
                    onChange={(e) => setPassword(e.target.value)}
                    className={`${fieldCls} pr-11`}
                    autoComplete={isSignup ? "new-password" : "current-password"}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2.5 rounded-[16px] border border-destructive/25 bg-destructive/10 p-3 text-[13px] font-medium text-destructive">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="mt-1.5 inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-primary text-[15px] font-extrabold shadow-[var(--shadow-soft)] text-primary-foreground transition hover:opacity-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Aguarde…
                  </>
                ) : (
                  <>
                    {isSignup ? "Criar conta" : "Entrar"}{" "}
                    <ArrowRight className="h-[18px] w-[18px]" />
                  </>
                )}
              </button>
            </form>

            <p className="mt-[18px] flex items-center justify-center gap-1.5 text-center text-xs font-semibold text-muted-foreground">
              <Lock className="h-3.5 w-3.5 text-primary" /> Seus dados são tratados conforme a LGPD.
            </p>
          </div>
        </div>
      </main>
      {!admin && <SiteFooter />}
      {isCartOpen && (
        <Suspense fallback={null}>
          <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
        </Suspense>
      )}
    </div>
  );
}
