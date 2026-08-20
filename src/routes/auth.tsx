import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";

import { ArrowRight, LogIn, Mail, Phone, ShieldAlert, User, UserPlus } from "lucide-react";

import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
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
  "h-14 w-full rounded-xl border-border/70 bg-white/70 pl-11 pr-4 text-[15px] text-foreground placeholder:text-muted-foreground/50 focus:border-primary/50 focus:bg-white focus:ring-1 focus:ring-primary/20 transition-all";

const labelClass = "ml-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground";

function AuthPage() {
  const navigate = useNavigate();
  const { mode: initialMode } = Route.useSearch();
  const { session, loading } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">(initialMode ?? "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
    <div className="relative grid min-h-screen place-items-center overflow-hidden bg-[#f3f7fa] px-4 py-10 font-sans text-foreground sm:px-6">
      {/* Glows decorativos */}
      <div className="pointer-events-none absolute -left-32 top-0 h-96 w-96 rounded-full bg-primary/15 blur-[120px]" />
      <div className="pointer-events-none absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-primary/10 blur-[120px]" />
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-[28rem] w-[28rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary/[0.06] blur-[140px]" />

      <div className="relative z-10 w-full max-w-md">
        <form
          onSubmit={submit}
          className="relative overflow-hidden rounded-3xl border border-white/70 bg-white/75 p-8 shadow-[0_30px_80px_-40px_rgba(15,27,61,0.45)] backdrop-blur-xl sm:p-10"
        >
          {/* Borda brilhante superior */}
          <div className="absolute inset-x-0 top-0 h-px bg-linear-to-r from-transparent via-primary/40 to-transparent" />

          <div className="flex flex-col items-center text-center">
            <div className="relative mb-6">
              <div className="absolute inset-0 rounded-2xl bg-primary/20 blur-xl" />
              <div className="relative flex h-20 w-20 items-center justify-center rounded-2xl border border-primary/20 bg-linear-to-br from-primary/15 to-primary/5 shadow-lg shadow-primary/10">
                {isSignup ? <UserPlus className="h-9 w-9 text-primary" /> : <User className="h-9 w-9 text-primary" />}
              </div>
            </div>

            <Logo size={34} />

            <p className="mt-5 text-[10px] font-bold uppercase tracking-[0.25em] text-primary">Área exclusiva</p>
            <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {isSignup ? "Criar conta" : "Acessar conta"}
            </h1>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted-foreground">
              {isSignup
                ? "Cadastre-se para favoritar produtos e enviar pedidos pelo WhatsApp."
                : "Entre para acompanhar seus pedidos e produtos favoritos."}
            </p>
          </div>

          <div className="mt-8 space-y-4 text-left">
            {isSignup && (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="name" className={labelClass}>Nome</Label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
                    <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required className={inputClass} />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="phone" className={labelClass}>Telefone / WhatsApp</Label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
                    <Input id="phone" value={phone} inputMode="tel" required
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
                <Input id="email" type="email" autoFocus={!isSignup} value={email} required
                  onChange={(e) => setEmail(e.target.value)} className={inputClass} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="password" className={labelClass}>Senha</Label>
              <div className="relative">
                <ShieldAlert className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/50" />
                <Input id="password" type="password" value={password} required minLength={1}
                  onChange={(e) => setPassword(e.target.value)} className={inputClass}
                  autoComplete={isSignup ? "new-password" : "current-password"} />
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 text-xs font-medium text-rose-600">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="space-y-3 pt-1">
              <Button
                type="submit"
                disabled={busy}
                className="group h-14 w-full rounded-xl bg-primary font-bold text-primary-foreground shadow-lg shadow-primary/20 transition-all hover:bg-primary/90 hover:shadow-primary/30 disabled:opacity-50 disabled:shadow-none"
              >
                <span className="flex items-center justify-center gap-2">
                  {busy ? "Aguarde…" : isSignup ? "Criar conta" : "Entrar"}
                  {!busy && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
                </span>
              </Button>

              <Button
                type="button"
                variant="outline"
                onClick={() => { setError(null); setMode((prev) => (prev === "signup" ? "login" : "signup")); }}
                className="h-14 w-full gap-2 rounded-xl border-border/70 bg-white/60 text-[15px] font-semibold text-foreground transition-all hover:bg-white active:scale-[0.99]"
              >
                {isSignup ? (
                  <><LogIn className="h-4 w-4 text-muted-foreground" /> Já tenho conta</>
                ) : (
                  <><UserPlus className="h-4 w-4 text-muted-foreground" /> Criar conta</>
                )}
              </Button>
            </div>
          </div>

          <p className="mt-6 text-center text-[11px] leading-relaxed text-muted-foreground/70">
            Ao continuar você concorda com o tratamento dos seus dados conforme a LGPD.
          </p>
        </form>

        <p className="mt-8 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground/50">
          Acesso exclusivo para clientes Auravit
        </p>
      </div>
    </div>
  );
}
