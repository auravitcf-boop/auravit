import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";

import { Eye, EyeOff, Loader2, Lock, LogIn, Mail, Phone, ShieldAlert, User, UserPlus } from "lucide-react";

import { AuthCard, AuthHeader, AuthLegal, AuthShell } from "@/components/auth/AuthCard";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { digitsOnly, maskPhone } from "@/utils/format";
import { syncToGoogleContacts } from "@/lib/google-contacts.functions";

const loginSchema = z.object({
  email: z.string().trim().email("Email inválido").max(255, "Email muito longo"),
  password: z.string().min(1, "Informe sua senha").max(200, "Senha muito longa"),
});

const signupSchema = z.object({
  name: z.string().trim().min(2, "Nome muito curto").max(80, "Nome muito longo"),
  phone: z.string().refine((v) => digitsOnly(v).length >= 10, "Telefone inválido"),
  email: z.string().trim().email("Email inválido").max(255, "Email muito longo"),
  password: z.string().min(1, "Informe a senha").max(200, "Senha muito longa"),
});

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { mode?: "login" | "signup" } => ({
    mode: (search.mode as "login" | "signup") || undefined,
  }),
  head: () => ({
    meta: [
      { title: "Entrar — Auravit" },
      { name: "description", content: "Acesse sua conta Auravit para acompanhar pedidos e favoritos." },
      { name: "robots", content: "noindex, nofollow" },
    ],
    links: [{ rel: "canonical", href: "https://sunny-loops-hub.lovable.app/auth" }],
  }),
  component: AuthPage,
});

const inputClass =
  "h-12 w-full rounded-2xl border-border/60 bg-white/70 pl-11 pr-4 text-[15px] text-foreground placeholder:text-muted-foreground/50 transition-all focus:border-primary/50 focus:bg-white focus:ring-4 focus:ring-primary/10";

const labelClass = "ml-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground";

function AuthPage() {
  const navigate = useNavigate();
  const { mode: initialMode } = Route.useSearch();
  const { session, loading } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">(initialMode ?? "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (loading || !session) return;
    navigate({ to: "/", replace: true });
  }, [session, loading, navigate]);

  const translateError = (msg: string): string => {
    const m = msg.toLowerCase();
    if (m.includes("invalid login credentials")) return "Email ou senha incorretos.";
    if (m.includes("user already registered")) return "Este email já tem cadastro. Faça login.";
    return msg;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const parsed = mode === "login"
      ? loginSchema.safeParse({ email, password })
      : signupSchema.safeParse({ name, phone, email, password });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Verifique os dados informados.");
      return;
    }
    const clean: any = parsed.data;

    setBusy(true);
    try {
      if (mode === "login") {
        const { error: err } = await supabase.auth.signInWithPassword({
          email: clean.email, password: clean.password,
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
        syncToGoogleContacts({
          data: {
            name: clean.name ?? "Novo Usuário",
            email: clean.email,
            phone: clean.phone ? digitsOnly(clean.phone) : undefined
          }
        }).catch(console.error);
      }
    } catch (err: any) {
      setError(translateError(err?.message ?? "Falha ao autenticar"));
    } finally {
      setBusy(false);
    }
  };

  const isSignup = mode === "signup";

  return (
    <AuthShell>
      <AuthCard>
        <AuthHeader
          title={isSignup ? "Crie sua conta para acessar" : "Acesse sua conta"}
          subtitle={
            isSignup
              ? "Para explorar o catálogo, favoritar produtos e enviar pedidos, é preciso ter uma conta Auravit. Leva menos de 1 minuto."
              : "Entre para acompanhar seus pedidos, favoritos e finalizar compras com mais rapidez."
          }
        />

        <form onSubmit={submit} className="mt-8 space-y-4 text-left">
          {isSignup && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="name" className={labelClass}>Nome</Label>
                <div className="relative">
                  <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
                  <Input id="name" value={name} disabled={busy} onChange={(e) => setName(e.target.value)} required className={inputClass} placeholder="Seu nome completo" />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone" className={labelClass}>Telefone / WhatsApp</Label>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
                  <Input id="phone" value={phone} inputMode="tel" required disabled={busy}
                    onChange={(e) => setPhone(maskPhone(e.target.value))}
                    placeholder="(11) 99999-9999" className={inputClass} />
                </div>
              </div>
            </>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="email" className={labelClass}>Email</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
              <Input id="email" type="email" autoFocus={!isSignup} value={email} required disabled={busy}
                placeholder="seu@email.com"
                onChange={(e) => setEmail(e.target.value)} className={inputClass} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password" className={labelClass}>Senha</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
              <Input id="password" type={showPassword ? "text" : "password"} value={password} required minLength={1}
                disabled={busy} placeholder="••••••••"
                onChange={(e) => setPassword(e.target.value)} className={`${inputClass} pr-12`}
                autoComplete={isSignup ? "new-password" : "current-password"} />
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
            <div className="flex items-start gap-2.5 rounded-2xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs font-medium text-rose-600">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col gap-3 pt-2 sm:flex-row">
            <button
              type="submit"
              disabled={busy}
              className="brand-cta inline-flex h-12 w-full items-center justify-center gap-2 rounded-full px-6 text-[15px] font-bold disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? (
                <><Loader2 className="h-4 w-4 animate-spin" /> Aguarde…</>
              ) : isSignup ? (
                <><UserPlus className="h-4 w-4" /> Criar conta</>
              ) : (
                <><LogIn className="h-4 w-4" /> Entrar</>
              )}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => { setError(null); setMode((prev) => (prev === "signup" ? "login" : "signup")); }}
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-border/70 bg-white/80 px-6 text-[15px] font-semibold text-foreground transition-all hover:bg-white active:scale-[0.99] disabled:opacity-60"
            >
              {isSignup ? (
                <><LogIn className="h-4 w-4 text-muted-foreground" /> Já tenho conta</>
              ) : (
                <><UserPlus className="h-4 w-4 text-muted-foreground" /> Criar conta</>
              )}
            </button>
          </div>
        </form>

        <AuthLegal>
          Ao continuar você concorda com o tratamento dos seus dados conforme a{" "}
          <span className="font-semibold text-primary">LGPD</span>.
        </AuthLegal>
      </AuthCard>
    </AuthShell>
  );
}
