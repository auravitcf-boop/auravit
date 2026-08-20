import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useAlert } from "@/components/ui/AlertProvider";
import { z } from "zod";
import { useServerFn } from "@tanstack/react-start";
import { loginDeliverer } from "@/lib/deliverer-auth.functions";

import { LogIn, Mail, Phone, ShieldCheck, UserPlus, Truck } from "lucide-react";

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
  validateSearch: (search: Record<string, unknown>): { mode?: "login" | "signup" | "deliverer" } => ({
    mode: (search.mode as "login" | "signup" | "deliverer") || undefined,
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
  const [mode, setMode] = useState<"login" | "signup" | "deliverer">(initialMode ?? "login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const authDeliverer = useServerFn(loginDeliverer);

  useEffect(() => {
    if (loading || !session) return;
    // Entregadores vão para /rotas; demais usuários para a loja.
    if (mode === "deliverer") {
      window.location.href = "/rotas";
      return;
    }
    navigate({ to: "/", replace: true });
  }, [session, loading, navigate, mode]);

  const translateError = (msg: string): string => {
    const m = msg.toLowerCase();
    if (m.includes("invalid login credentials")) return "Email ou senha incorretos.";
    if (m.includes("user already registered")) return "Este email já tem cadastro. Faça login.";
    return msg;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validação + sanitização (trim/max) antes de qualquer chamada.
    let clean: any = {};
    
    if (mode === "deliverer") {
      const cleanPhone = digitsOnly(phone);
      if (cleanPhone.length < 10) {
        showAlert({ 
          title: "Verifique os dados", 
          description: "Telefone inválido.",
          type: "warning"
        });
        return;
      }
      clean = { phone: cleanPhone };
    } else {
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
    }

    setBusy(true);
    try {
      if (mode === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: clean.email, password: clean.password,
        });
        if (error) throw error;
      } else if (mode === "deliverer") {
        const cleanPhone = digitsOnly(phone);
        if (cleanPhone.length < 10) {
          throw new Error("Telefone inválido.");
        }

        const response = await authDeliverer({ data: { phone: cleanPhone } });
        
        if (!response || !response.email) {
          throw new Error("Não foi possível validar o acesso.");
        }

        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: response.email,
          password: cleanPhone,
        });
        
        if (signInError) throw signInError;
        
        // Garante que a sessão foi persistida localmente antes do redirecionamento
        const { data: { session: newSession } } = await supabase.auth.getSession();
        
        if (newSession) {
          window.location.href = "/rotas";
        } else {
          // Fallback caso a sessão demore a registrar
          setTimeout(() => {
            window.location.href = "/rotas";
          }, 500);
        }
        return;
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
        // Sincroniza com Google Contatos (background)
        syncToGoogleContacts({ 
          data: { 
            name: clean.name ?? "Novo Usuário", 
            email: clean.email,
            phone: clean.phone ? digitsOnly(clean.phone) : undefined
          } 
        }).catch(console.error);
        // Sucesso silencioso, o useEffect redireciona.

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
    <div className="flex min-h-screen items-center justify-center p-4 bg-background">
      <form onSubmit={submit} className="w-full max-w-md rounded-2xl p-8 sm:p-12 bg-card border border-border shadow-xl animate-fade-in">
        <div className="mb-6 flex flex-col items-center gap-3">
          <Logo size={44} />
          <div className="mt-1 flex items-center gap-1.5 rounded-md bg-muted px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-primary border border-border">
            <ShieldCheck className="h-3 w-3" /> Sua conta Auravit
          </div>
        </div>

        <h1 className="font-display text-2xl font-bold text-foreground">
          {mode === "login" ? "Entrar" : mode === "signup" ? "Criar conta" : "Acesso Entregador"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {mode === "login"
            ? "Acesse sua conta para acompanhar pedidos e favoritos."
            : mode === "signup"
              ? "Crie sua conta para pedir, favoritar e acompanhar o status."
              : "Entre com seu telefone para acessar suas rotas."}
        </p>

        <div className="mt-6 space-y-4">
          {mode === "deliverer" ? (
            <div>
              <Label htmlFor="phone">Telefone cadastrado</Label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input id="phone" value={phone} inputMode="tel"
                  onChange={(e) => setPhone(maskPhone(e.target.value))}
                  placeholder="(11) 99999-9999" className="pl-9" required />
              </div>
            </div>
          ) : (
            <>
              {mode === "signup" && (
                <>
                  <div>
                    <Label htmlFor="name">Nome</Label>
                    <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
                  </div>
                  <div>
                    <Label htmlFor="phone">Telefone / WhatsApp</Label>
                    <div className="relative">
                      <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <Input id="phone" value={phone} inputMode="tel"
                        onChange={(e) => setPhone(maskPhone(e.target.value))}
                        placeholder="(11) 99999-9999" className="pl-9" required />
                    </div>
                  </div>
                </>
              )}
              <div>
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input id="email" type="email" autoFocus value={email}
                    onChange={(e) => setEmail(e.target.value)} className="pl-9" required />
                </div>
              </div>
              <div>
                <Label htmlFor="password">Senha</Label>
                <Input id="password" type="password" value={password}
                  onChange={(e) => setPassword(e.target.value)} required
                  minLength={1}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"} />
              </div>
            </>
          )}

          <Button type="submit" disabled={busy} className="w-full h-12 bg-primary text-primary-foreground hover:opacity-90 transition-all font-bold text-base shadow-lg shadow-primary/20 rounded-lg">
            {mode === "login" ? <><LogIn className="mr-1.5 h-4 w-4" /> Entrar</> :
              mode === "signup" ? <><UserPlus className="mr-1.5 h-4 w-4" /> Criar conta</> :
                <><Truck className="mr-1.5 h-4 w-4" /> Acessar Rotas</>}
          </Button>

          {mode === "signup" && (
            <p className="text-center text-[11px] leading-snug text-muted-foreground">
              Ao criar sua conta você concorda com a nossa{" "}
              <Link to="/privacidade" className="font-medium text-primary hover:underline">
                Política de Privacidade
              </Link>{" "}
              (LGPD).
            </p>
          )}

          <button
            type="button"
            onClick={() => {
              if (mode === "deliverer") {
                setMode("login");
              } else {
                setMode(mode === "login" ? "signup" : "login");
              }
            }}
            className="w-full text-center text-xs text-muted-foreground hover:text-foreground"
          >
            {mode === "deliverer" ? "Voltar para o Login" : (mode === "login" ? "Não tenho conta — criar" : "Já tenho conta — entrar")}
          </button>


        </div>
      </form>
    </div>
  );
}
