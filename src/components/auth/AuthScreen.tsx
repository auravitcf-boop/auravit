import { Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Heart,
  IdCard,
  KeyRound,
  Loader2,
  Lock,
  Mail,
  MessageCircle,
  Package,
  Phone,
  ShieldAlert,
  Truck,
  UserRound,
  Zap,
} from "lucide-react";

import { AccessShell } from "@/components/auth/AccessShell";
import { LogoMark, LogoName } from "@/components/brand/Logo";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { STORE_WHATSAPP } from "@/config/store";
import { useAuth } from "@/hooks/useAuth";
import { resetPasswordWithCode } from "@/lib/password-reset.functions";
import { digitsOnly, maskPhone, waLink } from "@/utils/format";
import { normalizeResetCode, RESET_CODE_LENGTH } from "@/utils/password-reset";
import { friendlyError, MIN_PASSWORD } from "@/utils/validation";

type Mode = "login" | "signup" | "recover";
const HELP_WHATSAPP =
  waLink(STORE_WHATSAPP, "Olá! Esqueci a senha da minha conta e preciso de um código de acesso.") ??
  `https://wa.me/${STORE_WHATSAPP}`;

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
      : v.password.length < MIN_PASSWORD
        ? `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres`
        : v.password.length > 200
          ? "Senha muito longa"
          : null)
  );
}

function validateRecover(v: { email: string; code: string; identity: string; password: string }): string | null {
  const emailError = checkEmail(v.email);
  if (emailError) return emailError;
  if (normalizeResetCode(v.code).length !== RESET_CODE_LENGTH)
    return `O código tem ${RESET_CODE_LENGTH} caracteres`;
  if (digitsOnly(v.identity).length < 10) return "Informe o CPF ou o WhatsApp do cadastro";
  if (v.password.length < MIN_PASSWORD) return `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres`;
  if (v.password.length > 72) return "Senha muito longa";
  return null;
}

const BENEFITS = [
  [Package, "Pedidos em um só lugar", "Acompanhe cada compra e o rastreio."],
  [Zap, "Compra mais rápida", "Seus dados já preenchidos no próximo pedido."],
  [Heart, "Favoritos sempre com você", "Seus itens salvos em qualquer aparelho."],
] as const;
const TRACK_STEPS = ["Confirmado", "Despachado", "A caminho", "Entregue"] as const;

/** Atraso em cascata das entradas animadas (`acct-in` em src/styles.css). */
const stagger = (i: number) => ({ "--i": i }) as React.CSSProperties;

/** Força da senha só como orientação visual; a regra de aceite continua a mesma. */
function passwordStrength(pw: string): 0 | 1 | 2 | 3 {
  if (!pw) return 0;
  let score = 1;
  if (pw.length >= 8 && /[a-z]/i.test(pw) && /\d/.test(pw)) score = 2;
  if (score === 2 && (pw.length >= 12 || /[^a-z0-9]/i.test(pw))) score = 3;
  return score as 1 | 2 | 3;
}
const STRENGTH_LABEL = ["", "Senha fraca", "Senha boa", "Senha forte"] as const;

/** Painel azul ao lado do formulário: o que a conta oferece e uma ilustração animada do acompanhamento. */
function AccountShowcase() {
  return (
    <section
      aria-label="Vantagens da conta"
      className="relative isolate flex flex-col overflow-hidden rounded-[26px] p-6 shadow-[var(--shadow-float)] hero-blue sm:p-9 lg:min-h-[640px] lg:p-11"
    >
      <span
        aria-hidden
        className="auth-blob pointer-events-none absolute -left-24 top-1/3 -z-10 h-72 w-72 rounded-full bg-primary-foreground/10 blur-3xl"
      />
      <span
        aria-hidden
        className="auth-blob pointer-events-none absolute -bottom-24 right-0 -z-10 h-80 w-80 rounded-full bg-primary-foreground/15 blur-3xl [animation-delay:-6s]"
      />
      <Package
        aria-hidden
        strokeWidth={1}
        className="acct-float pointer-events-none absolute -right-10 -top-8 -z-10 h-[190px] w-[190px] opacity-15 sm:h-[300px] sm:w-[300px]"
      />

      <div className="acct-in flex items-center justify-between gap-3" style={stagger(0)}>
        <Link to="/" aria-label="Auravit: voltar à loja" className="flex items-center gap-2.5">
          <LogoMark size={40} onBlue />
          <span className="text-lg font-extrabold tracking-tight">
            <LogoName onBlue />
          </span>
        </Link>
        <Link
          to="/"
          className="group inline-flex h-9 items-center gap-1.5 rounded-full border border-primary-foreground/25 bg-primary-foreground/10 px-3.5 text-[13px] font-bold transition hover:bg-primary-foreground/20"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          Voltar à loja
        </Link>
      </div>

      <p
        className="acct-in mt-7 text-[11px] font-extrabold uppercase tracking-[0.28em] opacity-80 sm:mt-12"
        style={stagger(1)}
      >
        Minha conta
      </p>
      <h2
        className="acct-in mt-3 text-[28px] font-extrabold leading-[1.05] tracking-tight sm:text-[40px] lg:text-[46px]"
        style={stagger(2)}
      >
        Sua Auravit,
        <br />
        mais perto.
      </h2>
      <p
        className="acct-in mt-3 max-w-[420px] text-sm leading-relaxed opacity-90 sm:text-base"
        style={stagger(3)}
      >
        Tudo o que você precisa para comprar com praticidade.
      </p>

      <ul className="mt-7 hidden max-w-[460px] space-y-2.5 sm:block">
        {BENEFITS.map(([Icon, title, text], i) => (
          <li
            key={title}
            style={stagger(4 + i)}
            className="acct-in group flex items-center gap-4 rounded-2xl border border-transparent px-3 py-2.5 transition duration-300 hover:translate-x-1 hover:border-primary-foreground/15 hover:bg-primary-foreground/10"
          >
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-primary-foreground/20 bg-primary-foreground/10 transition duration-300 group-hover:scale-110 group-hover:bg-primary-foreground group-hover:text-primary">
              <Icon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-extrabold">{title}</p>
              <p className="text-[13px] opacity-85">{text}</p>
            </div>
          </li>
        ))}
      </ul>

      <div className="acct-in mt-auto hidden pt-8 lg:block" style={stagger(7)}>
        <div className="grid grid-cols-[auto_minmax(0,0.75fr)_minmax(0,1.7fr)] items-center gap-3.5 rounded-2xl border border-primary-foreground/15 bg-hero-top/70 p-5">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-primary-foreground/15">
            <Truck className="acct-truck h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11.5px] opacity-75">Exemplo de acompanhamento</p>
            <p className="text-[13.5px] font-bold leading-snug">Status e rastreio da sua compra.</p>
          </div>
          <div aria-hidden className="relative">
            <span className="absolute left-[12.5%] right-[12.5%] top-[5px] h-0.5 rounded-full bg-primary-foreground/25">
              <span className="acct-track-fill block h-full w-2/3 rounded-full bg-primary-foreground" />
            </span>
            <ol className="relative grid grid-cols-4 text-center text-[11px]">
              {TRACK_STEPS.map((step, i) => (
                <li key={step} className={`acct-step acct-step-${i} relative pt-5`}>
                  <span className="acct-dot absolute left-1/2 top-0 h-3 w-3 -translate-x-1/2 rounded-full" />
                  {step}
                </li>
              ))}
            </ol>
          </div>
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
  /** Entrada do painel (/admin): tela dividida, só para entrar (sem "Criar conta"). */
  admin?: boolean;
}) {
  const navigate = useNavigate();
  const { session, loading } = useAuth();
  const [mode, setMode] = useState<Mode>(initialMode ?? "login");
  const [code, setCode] = useState("");
  const [identity, setIdentity] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const resetPassword = useServerFn(resetPasswordWithCode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  const translateError = (msg: string): string =>
    friendlyError(msg, "Não foi possível entrar agora. Tente de novo em instantes.");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const clean = { name: name.trim(), phone, email: email.trim(), password, code, identity };
    const invalid =
      mode === "login"
        ? validateLogin(clean)
        : mode === "signup"
          ? validateSignup(clean)
          : validateRecover(clean);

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
      } else if (mode === "recover") {
        const res = await resetPassword({
          data: { email: clean.email, code: clean.code, identity: clean.identity, password: clean.password },
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        setCode("");
        setIdentity("");
        const { error: err } = await supabase.auth.signInWithPassword({
          email: clean.email,
          password: clean.password,
        });
        if (err) {
          // A senha já foi trocada; só a entrada automática falhou.
          setPassword("");
          setMode("login");
          setNotice("Senha alterada! Entre com a nova senha.");
        }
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
  const isRecover = mode === "recover";
  const switchMode = (next: Mode) => {
    if (busy) return;
    setError(null);
    setNotice(null);
    if (next === "recover" || isRecover) setPassword("");
    setMode(next);
  };

  const fieldCls =
    "h-[52px] w-full rounded-2xl border border-border bg-card pl-12 pr-11 text-[15px] text-foreground shadow-none transition-[border-color,box-shadow] duration-200 placeholder:text-muted-foreground/60 focus-visible:border-primary focus-visible:ring-[3px] focus-visible:ring-primary/15 focus-visible:ring-offset-0";
  const fieldLabel = "mb-2 block text-[13.5px] font-bold text-foreground";
  const fieldIcon =
    "pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground transition-colors duration-200 group-focus-within:text-primary";
  const okMark = (ok: boolean) =>
    ok && (
      <span
        aria-hidden
        className="acct-pop pointer-events-none absolute right-3.5 top-1/2 grid h-6 w-6 -translate-y-1/2 place-items-center rounded-full bg-success/15 text-success"
      >
        <Check className="h-3.5 w-3.5" strokeWidth={3} />
      </span>
    );
  const nameOk = name.trim().length >= 2;
  const phoneOk = digitsOnly(phone).length >= 10;
  const emailOk = checkEmail(email.trim()) === null;
  const strength = passwordStrength(password);

  const form = (
    <>
      {!admin && isRecover && (
        <button
          type="button"
          disabled={busy}
          onClick={() => switchMode("login")}
          className="group inline-flex h-11 items-center gap-1.5 text-[15px] font-bold text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-0.5" />
          Voltar para entrar
        </button>
      )}
      {!admin && !isRecover && (
        <div
          role="tablist"
          aria-label="Entrar ou criar conta"
          className="relative grid w-[248px] max-w-full grid-cols-2 border-b border-border"
        >
          {(["login", "signup"] as const).map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={mode === m}
              disabled={busy}
              onClick={() => switchMode(m)}
              className={`h-11 text-[15px] transition-colors duration-200 ${
                mode === m
                  ? "font-extrabold text-foreground"
                  : "font-semibold text-muted-foreground hover:text-foreground"
              }`}
            >
              {m === "login" ? "Entrar" : "Criar conta"}
            </button>
          ))}
          <span
            aria-hidden
            className={`absolute -bottom-px left-0 h-[3px] w-1/2 rounded-full bg-primary transition-transform duration-300 ease-out ${isSignup ? "translate-x-full" : ""}`}
          />
        </div>
      )}

      <div key={mode}>
        <h1
          className={`acct-in font-extrabold leading-tight tracking-tight text-foreground ${admin ? "text-2xl" : "mt-7 text-[28px] sm:text-[32px]"}`}
          style={stagger(0)}
        >
          {admin ? "Entrar" : isRecover ? "Crie uma nova senha" : isSignup ? "Crie sua conta" : "Que bom te ver!"}
        </h1>
        <p
          className="acct-in mb-6 mt-2 text-sm leading-normal text-muted-foreground"
          style={stagger(1)}
        >
          {admin
            ? "Use seu e-mail e sua senha."
            : isRecover
              ? "Peça seu código de acesso à Auravit pelo WhatsApp e informe os dados abaixo."
              : isSignup
                ? "Leva menos de um minuto."
                : "Acesse sua conta para continuar."}
        </p>

        {isRecover && (
          <a
            href={HELP_WHATSAPP}
            target="_blank"
            rel="noreferrer"
            className="acct-in mb-5 flex items-center gap-3 rounded-2xl bg-primary-soft p-3.5 text-sm text-foreground transition hover:brightness-95"
            style={stagger(2)}
          >
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-card text-primary">
              <MessageCircle className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block font-extrabold">Ainda não tem o código?</span>
              <span className="block text-[13px] text-muted-foreground">Pedir pelo WhatsApp da Auravit</span>
            </span>
            <ArrowRight className="ml-auto h-[18px] w-[18px] shrink-0 text-primary" />
          </a>
        )}
        {notice && (
          <p
            role="status"
            className="mb-5 flex items-start gap-2.5 rounded-[16px] border border-success/25 bg-success/10 p-3 text-[13px] font-semibold text-success"
          >
            <Check className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={3} />
            {notice}
          </p>
        )}

        <form onSubmit={submit} className="space-y-3.5">
          {isSignup && (
            <>
              <div className="acct-in" style={stagger(2)}>
                <Label htmlFor="name" className={fieldLabel}>
                  Nome
                </Label>
                <div className="group relative">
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
                  {okMark(nameOk)}
                </div>
              </div>
              <div className="acct-in" style={stagger(3)}>
                <Label htmlFor="phone" className={fieldLabel}>
                  WhatsApp
                </Label>
                <div className="group relative">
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
                  {okMark(phoneOk)}
                </div>
              </div>
            </>
          )}

          <div className="acct-in" style={stagger(isSignup ? 4 : 2)}>
            <Label htmlFor="email" className={fieldLabel}>
              E-mail
            </Label>
            <div className="group relative">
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
              {okMark(emailOk)}
            </div>
          </div>

          {isRecover && (
            <>
              <div className="acct-in" style={stagger(3)}>
                <Label htmlFor="reset-code" className={fieldLabel}>
                  Código de acesso
                </Label>
                <div className="group relative">
                  <KeyRound aria-hidden className={fieldIcon} />
                  <Input
                    id="reset-code"
                    value={code}
                    required
                    disabled={busy}
                    maxLength={RESET_CODE_LENGTH + 2}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    placeholder="Ex.: K7M2QX"
                    className={`${fieldCls} font-bold uppercase tracking-[0.2em] placeholder:font-normal placeholder:tracking-normal`}
                    autoComplete="one-time-code"
                    autoCapitalize="characters"
                    spellCheck={false}
                  />
                  {okMark(normalizeResetCode(code).length === RESET_CODE_LENGTH)}
                </div>
              </div>
              <div className="acct-in" style={stagger(4)}>
                <Label htmlFor="reset-identity" className={fieldLabel}>
                  CPF ou WhatsApp do cadastro
                </Label>
                <div className="group relative">
                  <IdCard aria-hidden className={fieldIcon} />
                  <Input
                    id="reset-identity"
                    value={identity}
                    required
                    disabled={busy}
                    inputMode="numeric"
                    maxLength={20}
                    onChange={(e) => setIdentity(e.target.value.replace(/[^\d().\-\s+]/g, ""))}
                    placeholder="Somente números"
                    className={fieldCls}
                    autoComplete="off"
                  />
                  {okMark(digitsOnly(identity).length >= 10)}
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  Use o CPF. Se o seu cadastro não tem CPF, use o WhatsApp com DDD.
                </p>
              </div>
            </>
          )}

          <div className="acct-in" style={stagger(isSignup || isRecover ? 5 : 3)}>
            <div className="flex items-baseline justify-between gap-3">
              <Label htmlFor="password" className={fieldLabel}>
                {isRecover ? "Nova senha" : "Senha"}
              </Label>
              {mode === "login" && !admin && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => switchMode("recover")}
                  className="mb-2 text-[13px] font-bold text-primary underline-offset-4 hover:underline"
                >
                  Esqueci minha senha
                </button>
              )}
            </div>
            <div className="group relative">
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
                className={fieldCls}
                autoComplete={isSignup || isRecover ? "new-password" : "current-password"}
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
            {(isSignup || isRecover) && (
              <div className="mt-2.5 flex items-center gap-3">
                <div aria-hidden className="grid flex-1 grid-cols-3 gap-1.5">
                  {[1, 2, 3].map((n) => (
                    <span key={n} className="h-1.5 overflow-hidden rounded-full bg-secondary">
                      <span
                        className={`block h-full origin-left rounded-full transition-transform duration-300 ease-out ${
                          strength >= n ? "scale-x-100" : "scale-x-0"
                        } ${strength === 1 ? "bg-destructive" : strength === 2 ? "bg-primary" : "bg-success"}`}
                      />
                    </span>
                  ))}
                </div>
                <p
                  aria-live="polite"
                  className="w-[150px] shrink-0 text-right text-xs font-semibold text-muted-foreground"
                >
                  {STRENGTH_LABEL[strength] || "Use letras e números"}
                </p>
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="acct-shake flex items-start gap-2.5 rounded-[16px] border border-destructive/25 bg-destructive/10 p-3 text-[13px] font-medium text-destructive"
            >
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="acct-in pt-1.5" style={stagger(isSignup || isRecover ? 6 : 4)}>
            <button
              type="submit"
              disabled={busy}
              className={`auth-btn group inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-full bg-primary text-[15px] font-extrabold text-primary-foreground shadow-[var(--shadow-soft)] hover:-translate-y-0.5 hover:shadow-[var(--shadow-float)] disabled:cursor-not-allowed disabled:opacity-60 ${busy ? "" : "auth-btn-shine"}`}
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Aguarde…
                </>
              ) : (
                <>
                  {isRecover ? "Trocar senha" : isSignup ? "Criar conta" : admin ? "Entrar no painel" : "Entrar"}
                  <ArrowRight className="h-[18px] w-[18px] transition-transform duration-200 group-hover:translate-x-1" />
                </>
              )}
            </button>
          </div>
        </form>

        {!admin && !isRecover && (
          <p
            className="acct-in mt-5 text-center text-sm text-muted-foreground"
            style={stagger(isSignup ? 7 : 5)}
          >
            {isSignup ? "Já tem conta?" : "Ainda não tem conta?"}{" "}
            <button
              type="button"
              disabled={busy}
              onClick={() => switchMode(isSignup ? "login" : "signup")}
              className="font-extrabold text-primary underline-offset-4 hover:underline"
            >
              {isSignup ? "Entrar" : "Criar conta"}
            </button>
          </p>
        )}
      </div>

      <p className="mt-[18px] flex items-center justify-center gap-1.5 text-center text-xs font-semibold text-muted-foreground">
        <Lock className="h-3.5 w-3.5 text-primary" />{" "}
        {admin ? "Só para a equipe Auravit." : "Seus dados são tratados conforme a LGPD."}
      </p>
    </>
  );

  if (admin)
    return (
      <AccessShell title="Painel Auravit" text="Pedidos, produtos e entregas em um só lugar.">
        {form}
      </AccessShell>
    );

  return (
    <div className="flex min-h-dvh flex-col bg-background font-sans">
      <main className="mx-auto flex w-full max-w-[1200px] flex-1 items-start px-4 py-4 sm:px-6 sm:py-8 lg:items-center lg:py-10">
        <div className="grid w-full gap-6 lg:gap-14 lg:grid-cols-[1.15fr_minmax(0,0.85fr)] lg:items-stretch">
          <AccountShowcase />
          <div className="flex min-w-0 flex-col justify-center lg:py-6">{form}</div>
        </div>
      </main>
    </div>
  );
}
