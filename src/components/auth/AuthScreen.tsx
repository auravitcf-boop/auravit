import { useNavigate } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useState } from "react";

import { Eye, EyeOff, Loader2, ShieldAlert } from "lucide-react";

import { SecureHeader, SiteFooter, SiteHeader } from "@/components/brand/Logo";
import { AuthPromo } from "@/components/auth/AuthCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useCartCount } from "@/hooks/useCart";
import { digitsOnly, maskPhone } from "@/utils/format";

const CartDrawer = lazy(() => import("@/components/catalog/CartDrawer").then((m) => ({ default: m.CartDrawer })));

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
    (v.password.length < 1 ? "Informe sua senha" : v.password.length > 200 ? "Senha muito longa" : null)
  );
}
function validateSignup(v: { name: string; phone: string; email: string; password: string }): string | null {
  if (v.name.length < 2) return "Nome muito curto";
  if (v.name.length > 80) return "Nome muito longo";
  if (digitsOnly(v.phone).length < 10) return "Telefone inválido";
  return (
    checkEmail(v.email) ??
    (v.password.length < 1 ? "Informe a senha" : v.password.length > 200 ? "Senha muito longa" : null)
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
    "h-[46px] w-full rounded-[10px] border border-border bg-card px-3 text-[15px] text-foreground shadow-none transition-colors placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15 focus-visible:ring-offset-0";
  const fieldLabel = "mb-1.5 block text-[12.5px] font-bold text-foreground";

  return (
    <div className="flex min-h-dvh flex-col bg-background font-sans text-foreground">
      {admin ? (
        <SecureHeader label="Área restrita" />
      ) : (
        <SiteHeader cartCount={cartCount} onOpenCart={() => setIsCartOpen(true)} current="conta" />
      )}
      <main className="flex flex-1 items-start justify-center px-4 py-4 sm:px-6 md:items-center md:py-10">
        <div className="grid w-full max-w-[940px] overflow-hidden rounded-[20px] border border-border bg-card md:grid-cols-2">
          <AuthPromo />

          <div className="p-6 md:p-10">
            {/* O título fica só para leitores de tela: na tela, "Olá!" e as abas já dizem o mesmo. */}
            <h1 className="sr-only">{isSignup ? "Criar conta" : "Entrar"}</h1>

            <div role="tablist" aria-label="Entrar ou criar conta" className="mb-[18px] flex flex-wrap gap-2">
              {(["login", "signup"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  role="tab"
                  aria-selected={mode === m}
                  disabled={busy}
                  onClick={() => switchMode(m)}
                  className={`rounded-full border px-[17px] py-[9px] text-[13px] font-bold transition ${
                    mode === m
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary/40"
                  }`}
                >
                  {m === "login" ? "Entrar" : "Criar conta"}
                </button>
              ))}
            </div>

            <form onSubmit={submit} className="space-y-3.5">
              {isSignup && (
                <>
                  <div>
                    <Label htmlFor="name" className={fieldLabel}>
                      Nome
                    </Label>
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
                  <div>
                    <Label htmlFor="phone" className={fieldLabel}>
                      WhatsApp
                    </Label>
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
                </>
              )}

              <div>
                <Label htmlFor="email" className={fieldLabel}>
                  E-mail
                </Label>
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

              <div>
                <Label htmlFor="password" className={fieldLabel}>
                  Senha
                </Label>
                <div className="relative">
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
                    className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition hover:bg-secondary hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2.5 rounded-[10px] border border-destructive/25 bg-destructive/10 p-3 text-[13px] font-medium text-destructive">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="mt-1.5 inline-flex h-[46px] w-full items-center justify-center gap-2 rounded-[10px] bg-primary text-[15px] font-extrabold text-primary-foreground transition hover:opacity-95 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Aguarde…
                  </>
                ) : isSignup ? (
                  "Criar conta"
                ) : (
                  "Entrar"
                )}
              </button>
            </form>

            <p className="mt-[18px] text-center text-xs text-muted-foreground md:hidden">
              Seus dados são tratados conforme a LGPD.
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
