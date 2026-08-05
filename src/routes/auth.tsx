import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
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

const loginSchema = z.object({
  email: z.string().trim().email("Email inválido").max(255, "Email muito longo"),
  password: z.string().min(1, "Informe sua senha").max(200, "Senha muito longa"),
});

const signupSchema = z.object({
  name: z.string().trim().min(2, "Nome muito curto").max(80, "Nome muito longo"),
  phone: z.string().refine((v) => digitsOnly(v).length >= 10, "Telefone inválido"),
  email: z.string().trim().email("Email inválido").max(255, "Email muito longo"),
  password: z.string().min(8, "A senha precisa ter pelo menos 8 caracteres").max(200, "Senha muito longa"),
});


export const Route = createFileRoute("/auth")({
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
  const { showAlert } = useAlert();
  const { session, loading } = useAuth();

  const [mode, setMode] = useState<"login" | "signup">("login");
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
    if (m.includes("pwned") || m.includes("leaked") || m.includes("compromised") ||
        m.includes("weak") || m.includes("easy to guess"))
      return "Essa senha é fraca ou já apareceu em vazamentos. Escolha outra, com no mínimo 8 caracteres e misturando letras, números e símbolos.";
    if (m.includes("invalid login credentials")) return "Email ou senha incorretos.";
    if (m.includes("user already registered")) return "Este email já tem cadastro. Faça login.";
    if (m.includes("password should be")) return "A senha precisa ter pelo menos 8 caracteres.";
    return msg;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validação + sanitização (trim/max) antes de qualquer chamada.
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
    const clean = parsed.data as { email: string; password: string; name?: string; phone?: string };

    setBusy(true);
    try {
      if (mode === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: clean.email, password: clean.password,
        });
        if (error) throw error;
        const meta = (data.user?.user_metadata ?? {}) as { name?: string };
        const rawName = (meta.name ?? clean.email.split("@")[0] ?? "").trim();
        const first = rawName.split(" ")[0] || "por aqui";
        const now = new Date();
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const tzShort = tz.split("/").pop()?.replace(/_/g, " ") ?? tz;
        const hourLabel = new Intl.DateTimeFormat("pt-BR", {
          hour: "2-digit", minute: "2-digit", timeZone: tz,
        }).format(now);
        const h = now.getHours();
        const period =
          h < 5 ? { saud: "Boa madrugada", note: "A calmaria da madrugada é sua — bons momentos para focar." }
          : h < 12 ? { saud: "Bom dia", note: "Comece o dia com energia — seu catálogo está pronto." }
          : h < 18 ? { saud: "Boa tarde", note: "Uma tarde produtiva combina com escolhas certas." }
          : h < 22 ? { saud: "Boa noite", note: "Fim de dia merecido — aproveite com tranquilidade." }
          : { saud: "Boa noite", note: "Silêncio da noite: o momento ideal para decisões refinadas." };
        showAlert({
          title: `${period.saud}, ${first}`,
          description: `${period.note} · ${hourLabel} • ${tzShort}`,
          type: "success"
        });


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
        const first = (clean.name ?? "").split(" ")[0] || "por aqui";
        showAlert({
          title: `Bem-vindo(a), ${first}`,
          description: "Sua conta Auravit foi criada com sucesso.",
          type: "success"
        });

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
    <div className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="glass-strong w-full max-w-sm rounded-3xl p-8 animate-fade-in">
        <div className="mb-6 flex flex-col items-center gap-3">
          <Logo size={44} />
          <div className="mt-1 flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-[11px] font-medium text-primary">
            <ShieldCheck className="h-3 w-3" /> Sua conta Auravit
          </div>
        </div>

        <h1 className="font-display text-2xl">
          {mode === "login" ? "Entrar" : "Criar conta"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {mode === "login"
            ? "Acesse sua conta para acompanhar pedidos e favoritos."
            : "Crie sua conta para pedir, favoritar e acompanhar o status."}
        </p>

        <div className="mt-6 space-y-4">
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

          <Button type="submit" disabled={busy} className="w-full gradient-brand text-primary-foreground">
            {mode === "login" ? <><LogIn className="mr-1.5 h-4 w-4" /> Entrar</> :
              <><UserPlus className="mr-1.5 h-4 w-4" /> Criar conta</>}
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
            onClick={() => setMode(mode === "login" ? "signup" : "login")}
            className="w-full text-center text-xs text-muted-foreground hover:text-foreground"
          >
            {mode === "login" ? "Não tenho conta — criar" : "Já tenho conta — entrar"}
          </button>

        </div>
      </form>
    </div>
  );
}
