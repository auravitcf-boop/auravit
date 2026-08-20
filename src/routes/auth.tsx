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
    <div className="flex min-h-screen items-center justify-center p-4 bg-[#f3f7fa] font-sans">
      <div className="w-full max-w-[490px] rounded-[32px] p-8 sm:p-14 bg-white shadow-[0_10px_40px_-15px_rgba(0,0,0,0.05)] animate-fade-in flex flex-col items-center text-center">
        {/* Header with Logo */}
        <div className="mb-10 flex flex-col items-center">
          <div className="flex items-center gap-3.5">
            <div className="flex items-center justify-center bg-[#0870C9] rounded-full p-2.5 w-[52px] h-[52px] shadow-sm">
              <Logo size={32} tagline={false} className="!gap-0 !p-0" />
            </div>
            <div className="flex flex-col items-start leading-tight">
              <span className="font-display text-[24px] font-bold text-[#0f172a] tracking-tight">Auravit</span>
              <span className="text-[10px] font-bold tracking-[0.15em] uppercase text-[#94a3b8]">
                SAÚDE & PERFORMANCE
              </span>
            </div>
          </div>
          
          <div className="mt-8 inline-flex items-center gap-2 rounded-full bg-[#e0f2fe] px-5 py-2 text-[11px] font-bold text-[#0870C9] border border-[#bae6fd]/40">
            <ShieldCheck className="h-4 w-4" /> Área exclusiva para clientes
          </div>
        </div>

        {/* Title & Description */}
        <h1 className="font-display text-[28px] leading-tight font-bold text-[#0f172a] tracking-tight">
          {mode === "signup" ? "Crie sua conta para acessar" : mode === "login" ? "Acesse sua conta" : "Acesso Entregador"}
        </h1>
        
        <p className="mt-4 text-[15px] leading-relaxed text-[#64748b] max-w-[360px]">
          {mode === "signup"
            ? "Para explorar o catálogo, favoritar produtos e enviar pedidos, é preciso ter uma conta Auravit. Leva menos de 1 minuto."
            : mode === "login"
              ? "Para acompanhar seus pedidos e produtos favoritos, acesse sua conta Auravit."
              : "Entre com seu telefone para acessar suas rotas de entrega e pedidos."}
        </p>

        {/* Auth Form */}
        <form onSubmit={submit} className="mt-10 w-full space-y-5">
          {mode === "deliverer" ? (
            <div className="text-left space-y-2">
              <Label htmlFor="phone" className="text-[11px] font-bold text-[#94a3b8] ml-1 uppercase tracking-wider">Telefone cadastrado</Label>
              <div className="relative group">
                <Phone className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#cbd5e1] group-focus-within:text-[#0870C9] transition-colors" />
                <Input id="phone" value={phone} inputMode="tel"
                  onChange={(e) => setPhone(maskPhone(e.target.value))}
                  placeholder="(11) 99999-9999" className="h-[52px] pl-12 rounded-[14px] bg-[#f8fafc] border-[#e2e8f0] focus:bg-white focus:ring-1 focus:ring-[#0870C9] transition-all text-[#0f172a] text-[15px]" required />
              </div>
            </div>
          ) : (
            <div className="space-y-5 text-left">
              {mode === "signup" && (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="name" className="text-[11px] font-bold text-[#94a3b8] ml-1 uppercase tracking-wider">Nome</Label>
                    <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required 
                      className="h-[52px] rounded-[14px] bg-[#f8fafc] border-[#e2e8f0] focus:bg-white focus:ring-1 focus:ring-[#0870C9] transition-all text-[#0f172a] text-[15px]" />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="phone" className="text-[11px] font-bold text-[#94a3b8] ml-1 uppercase tracking-wider">Telefone / WhatsApp</Label>
                    <div className="relative group">
                      <Phone className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#cbd5e1] group-focus-within:text-[#0870C9] transition-colors" />
                      <Input id="phone" value={phone} inputMode="tel"
                        onChange={(e) => setPhone(maskPhone(e.target.value))}
                        placeholder="(11) 99999-9999" className="h-[52px] pl-12 rounded-[14px] bg-[#f8fafc] border-[#e2e8f0] focus:bg-white focus:ring-1 focus:ring-[#0870C9] transition-all text-[#0f172a] text-[15px]" required />
                    </div>
                  </div>
                </>
              )}
              <div className="space-y-2">
                <Label htmlFor="email" className="text-[11px] font-bold text-[#94a3b8] ml-1 uppercase tracking-wider">Email</Label>
                <div className="relative group">
                  <Mail className="pointer-events-none absolute left-4 top-1/2 h-4.5 w-4.5 -translate-y-1/2 text-[#cbd5e1] group-focus-within:text-[#0870C9] transition-colors" />
                  <Input id="email" type="email" autoFocus={mode !== "signup"} value={email}
                    onChange={(e) => setEmail(e.target.value)} className="h-[52px] pl-12 rounded-[14px] bg-[#f8fafc] border-[#e2e8f0] focus:bg-white focus:ring-1 focus:ring-[#0870C9] transition-all text-[#0f172a] text-[15px]" required />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password" className="text-[11px] font-bold text-[#94a3b8] ml-1 uppercase tracking-wider">Senha</Label>
                <Input id="password" type="password" value={password}
                  onChange={(e) => setPassword(e.target.value)} required
                  minLength={1}
                  className="h-[52px] rounded-[14px] bg-[#f8fafc] border-[#e2e8f0] focus:bg-white focus:ring-1 focus:ring-[#0870C9] transition-all text-[#0f172a] text-[15px]"
                  autoComplete={mode === "signup" ? "new-password" : "current-password"} />
              </div>
            </div>
          )}

          {/* Buttons Group */}
          <div className="flex flex-col sm:flex-row gap-4 pt-6">
            <Button 
              type="submit" 
              disabled={busy} 
              className="flex-1 h-[52px] bg-gradient-to-r from-[#0870C9] to-[#0ea5e9] text-white hover:opacity-90 active:scale-[0.98] transition-all font-bold text-[15px] shadow-[0_8px_20px_rgba(8,112,201,0.25)] rounded-full gap-2.5 border-0"
            >
              {mode === "login" ? <><LogIn className="h-5 w-5" /> Entrar</> :
                mode === "signup" ? <><UserPlus className="h-5 w-5" /> Criar conta</> :
                  <><Truck className="h-5 w-5" /> Acessar Rotas</>}
            </Button>
            
            <Button 
              type="button" 
              variant="outline"
              onClick={() => setMode(prev => prev === "signup" ? "login" : "signup")}
              className="flex-1 h-[52px] rounded-full border-[#e2e8f0] text-[#0f172a] font-bold text-[15px] gap-2.5 hover:bg-[#f8fafc] active:scale-[0.98] transition-all shadow-sm"
            >
              {mode === "signup" ? (
                <><LogIn className="h-5 w-5 text-[#94a3b8]" /> Já tenho conta</>
              ) : (
                <><UserPlus className="h-5 w-5 text-[#94a3b8]" /> Criar conta</>
              )}
            </Button>
          </div>

          {/* Footer LGPD */}
          <div className="pt-8">
            <p className="text-center text-[12px] leading-relaxed text-[#64748b] px-4">
              Ao criar sua conta você concorda com a nossa{" "}
              <Link to="/privacidade" className="text-[#0870C9] font-medium hover:underline">
                Política de Privacidade
              </Link>{" "}
              (LGPD).
            </p>
            
            {(mode === "login" || mode === "signup") && (
              <button
                type="button"
                onClick={() => setMode("deliverer")}
                className="mt-6 w-full text-center text-[11px] font-bold text-[#94a3b8] hover:text-[#0870C9] transition-colors uppercase tracking-[0.2em]"
              >
                Acesso Entregador
              </button>
            )}
            
            {mode === "deliverer" && (
              <button
                type="button"
                onClick={() => setMode("login")}
                className="mt-6 w-full text-center text-[11px] font-bold text-[#94a3b8] hover:text-[#0870C9] transition-colors uppercase tracking-[0.2em]"
              >
                Voltar para o Login
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
  );
}
