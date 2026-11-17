import { useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { Eye, EyeOff, Loader2, Lock, LogIn, Mail, Phone, ShieldAlert, User, UserPlus } from "lucide-react";

import { AuthCard, AuthLegal, AuthPromo, AuthShell } from "@/components/auth/AuthCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { HeroGirl } from "@/components/auth/AuthCard";
import { digitsOnly, maskPhone } from "@/utils/format";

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

const inputClass =
  "h-[52px] w-full rounded-2xl border border-border/70 bg-secondary px-4 pl-12 text-[15px] text-foreground shadow-none transition-colors placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/25 focus-visible:ring-offset-0";

const labelClass = "text-[13px] font-bold text-foreground";

export function AuthScreen({
  initialMode,
  redirectOnLogin = true,
}: {
  initialMode?: "login" | "signup";
  redirectOnLogin?: boolean;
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
  const [view, setView] = useState<"welcome" | "form">(initialMode ? "form" : "welcome");
  const [error, setError] = useState<string | null>(null);
  const [isWide, setIsWide] = useState(false);

  useEffect(() => {
    if (loading || !session || !redirectOnLogin) return;
    navigate({ to: "/", replace: true });
  }, [session, loading, navigate]);

  // Em telas largas a tela de entrada vira duas colunas e abre direto no formulário.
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

  if (!isWide) {
    const mInput =
      "h-[52px] w-full rounded-2xl border border-border bg-card px-4 pl-12 text-[15px] text-foreground shadow-sm transition-all placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:ring-4 focus-visible:ring-primary/15 focus-visible:ring-offset-0";
    const icon = "pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-primary/70";
    const primaryBtn =
      "auth-btn auth-btn-shine brand-cta inline-flex h-14 w-full items-center justify-center gap-2 rounded-full text-base font-bold shadow-lg shadow-primary/30 disabled:opacity-60";
    return (
      <main className="relative min-h-[100dvh] overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="auth-blob absolute -left-16 top-10 h-56 w-56 rounded-full bg-primary/20 blur-3xl" />
          <div
            className="auth-blob absolute -right-20 top-48 h-64 w-64 rounded-full bg-primary-glow/25 blur-3xl"
            style={{ animationDelay: "-4s" }}
          />
          <div
            className="auth-blob absolute bottom-0 left-1/3 h-48 w-48 rounded-full bg-primary/10 blur-3xl"
            style={{ animationDelay: "-8s" }}
          />
        </div>

        {
          <div key="form" className="auth-rise relative mx-auto flex min-h-[100dvh] max-w-md flex-col px-4 pb-8 pt-5">
            <div className="overflow-hidden rounded-[2rem] border border-border/60 bg-card p-2.5 shadow-xl">
              <section className="brand-gradient relative overflow-hidden rounded-[1.6rem] px-5 pt-6 text-primary-foreground">
                <div className="promo-grain pointer-events-none absolute inset-0 opacity-25" />
                <div className="relative grid grid-cols-[minmax(0,1fr)_auto] items-end gap-2">
                  <div className="min-w-0 pb-6">
                    <h2 className="font-display text-[34px] font-extrabold leading-none tracking-tight">Olá!</h2>
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 210 12"
                      className="mt-1.5 h-3 w-28 text-primary-foreground/80"
                      fill="none"
                    >
                      <path
                        d="M3 8.5C40 3.2 104 2.2 207 6.4"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                    </svg>
                    <p className="mt-3 text-[13px] leading-relaxed text-primary-foreground/90">
                      Acesse sua conta Auravit para acompanhar seus pedidos e finalizar compras com mais rapidez.
                    </p>
                  </div>
                  <HeroGirl className="h-44 shrink-0 drop-shadow-xl" />
                </div>
              </section>

              <div className="px-3.5 pb-4 pt-6">
                <h1 className="font-display text-[28px] font-extrabold leading-tight tracking-tight text-foreground">
                  {isSignup ? "Crie sua conta" : "Bem-vindo de volta!"}
                </h1>
                <p className="mt-2 text-[15px] text-muted-foreground">
                  {isSignup ? "Leva menos de 1 minuto." : "Entre para continuar"}
                </p>

                <form onSubmit={submit} className="mt-6 space-y-5">
                  {isSignup && (
                    <>
                      <div className="space-y-2.5">
                        <Label htmlFor="name" className={labelClass}>
                          Nome
                        </Label>
                        <div className="relative">
                          <User className={icon} />
                          <Input
                            id="name"
                            value={name}
                            disabled={busy}
                            onChange={(e) => setName(e.target.value)}
                            required
                            className={mInput}
                            placeholder="Seu nome completo"
                          />
                        </div>
                      </div>
                      <div className="space-y-2.5">
                        <Label htmlFor="phone" className={labelClass}>
                          Telefone / WhatsApp
                        </Label>
                        <div className="relative">
                          <Phone className={icon} />
                          <Input
                            id="phone"
                            value={phone}
                            inputMode="tel"
                            required
                            disabled={busy}
                            onChange={(e) => setPhone(maskPhone(e.target.value))}
                            placeholder="(11) 99999-9999"
                            className={mInput}
                          />
                        </div>
                      </div>
                    </>
                  )}
                  <div className="space-y-2.5">
                    <Label htmlFor="email" className={labelClass}>
                      Email
                    </Label>
                    <div className="relative">
                      <Mail className={icon} />
                      <Input
                        id="email"
                        type="email"
                        value={email}
                        required
                        disabled={busy}
                        placeholder="seu@email.com"
                        onChange={(e) => setEmail(e.target.value)}
                        className={mInput}
                        autoComplete="email"
                      />
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    <Label htmlFor="password" className={labelClass}>
                      Senha
                    </Label>
                    <div className="relative">
                      <Lock className={icon} />
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        value={password}
                        required
                        disabled={busy}
                        placeholder="••••••••"
                        onChange={(e) => setPassword(e.target.value)}
                        className={`${mInput} pr-12`}
                        autoComplete={isSignup ? "new-password" : "current-password"}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                        className="absolute right-2 top-1/2 flex h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground transition hover:bg-primary/5"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                  {error && (
                    <div className="flex items-start gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 p-3 text-xs font-medium text-destructive">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}
                  <button type="submit" disabled={busy} className={primaryBtn}>
                    {busy ? (
                      <>
                        <Loader2 className="h-5 w-5 animate-spin" /> Aguarde…
                      </>
                    ) : isSignup ? (
                      <>
                        <UserPlus className="h-5 w-5" /> Criar conta
                      </>
                    ) : (
                      <>
                        <LogIn className="h-5 w-5" /> Entrar
                      </>
                    )}
                  </button>
                </form>
                <p className="mt-6 text-center text-sm text-muted-foreground">
                  {isSignup ? "Já tem conta?" : "Não tem conta?"}{" "}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setError(null);
                      setMode((p) => (p === "signup" ? "login" : "signup"));
                    }}
                    className="font-bold text-primary hover:underline"
                  >
                    {isSignup ? "Entrar" : "Criar conta"}
                  </button>
                </p>
              </div>
            </div>
            <p className="mt-auto pt-6 text-center text-[11px] text-muted-foreground">
              Seus dados são tratados conforme a <span className="font-semibold text-primary">LGPD</span>.
            </p>
          </div>
        }
      </main>
    );
  }

  return (
    <AuthShell wide={isWide}>
      <AuthCard aside={isWide ? <AuthPromo /> : undefined}>
        {!isWide && view === "welcome" ? (
          <div className="flex flex-col items-center text-center">
            <HeroGirl className="h-56 drop-shadow-xl sm:h-64" />
            <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight text-foreground">Olá!</h1>
            <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-muted-foreground">
              Acesse sua conta Auravit para acompanhar seus pedidos e finalizar compras com mais rapidez.
            </p>
            <div className="mt-8 grid w-full grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setView("form");
                }}
                className="brand-cta inline-flex h-12 items-center justify-center rounded-full text-[15px] font-bold"
              >
                Entrar
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("signup");
                  setView("form");
                }}
                className="inline-flex h-12 items-center justify-center rounded-full border-2 border-foreground/80 bg-card/60 text-[15px] font-bold text-foreground transition hover:bg-card"
              >
                Criar conta
              </button>
            </div>
            <AuthLegal>
              Ao continuar você concorda com o tratamento dos seus dados conforme a{" "}
              <span className="font-semibold text-primary">LGPD</span>.
            </AuthLegal>
          </div>
        ) : (
          <>
            <div className="text-left">
              {isWide ? null : (
                <button
                  type="button"
                  onClick={() => setView("welcome")}
                  className="text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  ← Voltar
                </button>
              )}
              <h1 className="mt-5 font-display text-3xl font-extrabold tracking-tight text-foreground sm:text-[34px]">
                {isSignup ? "Crie sua conta" : "Bem-vindo de volta!"}
              </h1>
              <p className="mt-3 text-sm text-muted-foreground">
                {isSignup ? "Leva menos de 1 minuto." : "Entre para continuar"}
              </p>
            </div>

            <form onSubmit={submit} className="mt-10 space-y-7 text-left">
              {isSignup && (
                <>
                  <div className="space-y-2.5">
                    <Label htmlFor="name" className={labelClass}>
                      Nome
                    </Label>
                    <div className="relative">
                      <User className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground/50" />
                      <Input
                        id="name"
                        value={name}
                        disabled={busy}
                        onChange={(e) => setName(e.target.value)}
                        required
                        className={inputClass}
                        placeholder="Seu nome completo"
                      />
                    </div>
                  </div>
                  <div className="space-y-2.5">
                    <Label htmlFor="phone" className={labelClass}>
                      Telefone / WhatsApp
                    </Label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground/50" />
                      <Input
                        id="phone"
                        value={phone}
                        inputMode="tel"
                        required
                        disabled={busy}
                        onChange={(e) => setPhone(maskPhone(e.target.value))}
                        placeholder="(11) 99999-9999"
                        className={inputClass}
                      />
                    </div>
                  </div>
                </>
              )}

              <div className="space-y-2.5">
                <Label htmlFor="email" className={labelClass}>
                  Email
                </Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground/50" />
                  <Input
                    id="email"
                    type="email"
                    autoFocus={!isSignup}
                    value={email}
                    required
                    disabled={busy}
                    placeholder="seu@email.com"
                    onChange={(e) => setEmail(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <Label htmlFor="password" className={labelClass}>
                  Senha
                </Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground/50" />
                  <Input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    required
                    minLength={1}
                    disabled={busy}
                    placeholder="••••••••"
                    onChange={(e) => setPassword(e.target.value)}
                    className={`${inputClass} pr-12`}
                    autoComplete={isSignup ? "new-password" : "current-password"}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
                    className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground/70 transition hover:bg-primary/5 hover:text-foreground"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {error && (
                <div className="flex items-start gap-2.5 rounded-2xl border border-destructive/25 bg-destructive/10 p-3 text-xs font-medium text-destructive">
                  <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              <div className="flex flex-col items-center gap-5 pt-6">
                <button
                  type="submit"
                  disabled={busy}
                  className="brand-cta inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-[15px] font-bold disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {busy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Aguarde…
                    </>
                  ) : isSignup ? (
                    <>
                      <UserPlus className="h-4 w-4" /> Criar conta
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4" /> Entrar
                    </>
                  )}
                </button>

                <p className="text-sm text-muted-foreground">
                  {isSignup ? "Já tem conta?" : "Não tem conta?"}{" "}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setError(null);
                      setMode((prev) => (prev === "signup" ? "login" : "signup"));
                    }}
                    className="font-bold text-primary hover:underline disabled:opacity-60"
                  >
                    {isSignup ? "Entrar" : "Criar conta"}
                  </button>
                </p>
              </div>
            </form>

            {!isWide && (
              <AuthLegal>
                Ao continuar você concorda com o tratamento dos seus dados conforme a{" "}
                <span className="font-semibold text-primary">LGPD</span>.
              </AuthLegal>
            )}
          </>
        )}
      </AuthCard>
    </AuthShell>
  );
}
