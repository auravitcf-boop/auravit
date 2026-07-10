import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { LogIn, Mail, ShieldCheck, UserPlus } from "lucide-react";

import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar — Auravit" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const { session, loading } = useAuth();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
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
    if (mode === "signup" && password.length < 8) {
      toast.error("Use uma senha com pelo menos 8 caracteres.");
      return;
    }
    setBusy(true);
    try {
      if (mode === "login") {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        const meta = (data.user?.user_metadata ?? {}) as { name?: string };
        const first = (meta.name ?? email).trim().split(" ")[0];
        const h = new Date().getHours();
        const saud = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
        toast.success(`${saud}, ${first}`, {
          description: "Sessão iniciada — tudo pronto para continuar.",
          duration: 3200,
        });
      } else {
        const { error } = await supabase.auth.signUp({
          email, password,
          options: {
            data: { name },
            emailRedirectTo: `${window.location.origin}/minha-conta`,
          },
        });
        if (error) throw error;
        const first = name.trim().split(" ")[0] || "por aqui";
        toast.success(`Bem-vindo(a), ${first}`, {
          description: "Sua conta Auravit foi criada com sucesso.",
          duration: 3500,
        });
      }

    } catch (err: any) {
      toast.error(translateError(err?.message ?? "Falha ao autenticar"));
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
            <div>
              <Label htmlFor="name">Nome</Label>
              <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
            </div>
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
