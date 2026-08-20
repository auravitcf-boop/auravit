import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAlert } from "@/components/ui/AlertProvider";
import { z } from "zod";

import { LogIn, Mail, Phone, ShieldCheck, UserPlus } from "lucide-react";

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

function AuthPage() {
  const navigate = useNavigate();
  const { mode: initialMode } = Route.useSearch();
  const { showAlert } = useAlert();
  const { session, loading } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">(initialMode ?? "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);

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

    let clean: any = {};

    const parsed = mode === "login"
      ? loginSchema.safeParse({ email, password })
      : signupSchema.safeParse({ name, phone, email, password });

    if (!parsed.success) {
      showAlert({
        title: "Verifique os dados",
        description: parsed.error.issues[0]?.message ?? "Verifique os dados informados.",
        type: "warning"
      });
      return;
    }
    clean = parsed.data;

    setBusy(true);
    try {
      if (mode === "login") {
        const { error } = await supabase.auth.signInWithPassword({
          email: clean.email, password: clean.password,
        });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.signUp({
          email: clean.email,
          password: clean.password,
          options: {
            data: { name: clean.name, whatsapp: digitsOnly(clean.phone ?? "") },
            emailRedirectTo: `${window.location.origin}/minha-conta`,
          },
        });
        if (error) throw error;
        syncToGoogleContacts({
          data: {
            name: clean.name ?? "Novo Usuário",
            email: clean.email,
            phone: clean.phone ? digitsOnly(clean.phone) : undefined
          }
        }).catch(console.error);
      }
    } catch (err: any) {
      showAlert({
        title: "Falha na autenticação",
        description: translateError(err?.message ?? "Falha ao autenticar"),
        type: "error"
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-aurora flex min-h-screen items-center justify-center p-4 font-sans">
      <div className="glass-strong w-full max-w-[440px] rounded-[28px] p-8 sm:p-12 animate-fade-in flex flex-col items-center text-center">
        {/* Header */}
        <div className="mb-8 flex flex-col items-center">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary shadow-md shadow-primary/20">
              <Logo size={28} tagline={false} className="!gap-0 !p-0" />
            </div>
            <div className="flex flex-col items-start leading-tight">
              <span className="font-display text-[22px] font-bold text-foreground tracking-tight">Auravit</span>
              <span className="text-[10px] font-bold tracking-[0.15em] uppercase text-muted-foreground">
                SAÚDE & PERFORMANCE
              </span>
            </div>
          </div>

          <div className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-1.5 text-[11px] font-bold text-primary border border-primary/20">
            <ShieldCheck className="h-3.5 w-3.5" /> Área exclusiva
          </div>
        </div>

        {/* Title */}
        <h1 className="font-display text-2xl leading-tight font-bold text-foreground tracking-tight">
          {mode === "signup" ? "Criar conta" : "Acessar conta"}
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-muted-foreground max-w-[320px]">
          {mode === "signup"
            ? "Cadastre-se para favoritar produtos e enviar pedidos pelo WhatsApp."
            : "Entre para acompanhar seus pedidos e produtos favoritos."}
        </p>

        {/* Form */}
        <form onSubmit={submit} className="mt-8 w-full space-y-4 text-left">
          {mode === "signup" && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor="name" className="text-[11px] font-bold text-muted-foreground ml-1 uppercase tracking-wider">Nome</Label>
                <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required
                  className="h-12 rounded-xl bg-white/60 border-white/70 focus:bg-white focus:ring-1 focus:ring-primary transition-all text-foreground text-[15px]" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="phone" className="text-[11px] font-bold text-muted-foreground ml-1 uppercase tracking-wider">Telefone / WhatsApp</Label>
                <div className="relative group">
                  <Phone className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/60 group-focus-within:text-primary transition-colors" />
                  <Input id="phone" value={phone} inputMode="tel"
                    onChange={(e) => setPhone(maskPhone(e.target.value))}
                    placeholder="(11) 99999-9999" className="h-12 pl-11 rounded-xl bg-white/60 border-white/70 focus:bg-white focus:ring-1 focus:ring-primary transition-all text-foreground text-[15px]" required />
                </div>
              </div>
            </>
          )}
          <div className="space-y-1.5">
            <Label htmlFor="email" className="text-[11px] font-bold text-muted-foreground ml-1 uppercase tracking-wider">Email</Label>
            <div className="relative group">
              <Mail className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/60 group-focus-within:text-primary transition-colors" />
              <Input id="email" type="email" autoFocus={mode !== "signup"} value={email}
                onChange={(e) => setEmail(e.target.value)} className="h-12 pl-11 rounded-xl bg-white/60 border-white/70 focus:bg-white focus:ring-1 focus:ring-primary transition-all text-foreground text-[15px]" required />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password" className="text-[11px] font-bold text-muted-foreground ml-1 uppercase tracking-wider">Senha</Label>
            <Input id="password" type="password" value={password}
              onChange={(e) => setPassword(e.target.value)} required
              minLength={1}
              className="h-12 rounded-xl bg-white/60 border-white/70 focus:bg-white focus:ring-1 focus:ring-primary transition-all text-foreground text-[15px]"
              autoComplete={mode === "signup" ? "new-password" : "current-password"} />
          </div>

          {/* Buttons */}
          <div className="flex flex-col gap-3 pt-4">
            <Button
              type="submit"
              disabled={busy}
              className="h-12 w-full rounded-full bg-gradient-to-r from-primary to-[#0ea5e9] text-primary-foreground hover:opacity-90 active:scale-[0.98] transition-all font-bold text-[15px] shadow-lg shadow-primary/20 gap-2 border-0"
            >
              {mode === "login" ? <><LogIn className="h-5 w-5" /> Entrar</> :
                <><UserPlus className="h-5 w-5" /> Criar conta</>}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() => setMode(prev => prev === "signup" ? "login" : "signup")}
              className="h-12 w-full rounded-full border-border text-foreground font-semibold text-[15px] gap-2 hover:bg-secondary active:scale-[0.98] transition-all shadow-sm"
            >
              {mode === "signup" ? (
                <><LogIn className="h-4 w-4 text-muted-foreground" /> Já tenho conta</>
              ) : (
                <><UserPlus className="h-4 w-4 text-muted-foreground" /> Criar conta</>
              )}
            </Button>
          </div>

          {/* LGPD */}
          <p className="pt-4 text-center text-[11px] leading-relaxed text-muted-foreground px-2">
            Ao continuar você concorda com o tratamento dos seus dados conforme a LGPD.
          </p>
        </form>
      </div>
    </div>
  );
}
