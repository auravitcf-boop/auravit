import { Link, useNavigate } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  Search,
  ShieldCheck,
  Lock,
  MapPin,
  MessageCircle,
  ShoppingBag,
  Truck,
  UserRound,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoriesNavMenu, CategoriesSheetButton } from "@/components/catalog/CategoriesMenu";
import { STORE_WHATSAPP } from "@/config/store";
import { useEffect, useId, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";

/** Caminho que cruza o "A" do símbolo. */
const ROUTE = "M9 73 C36 84 66 74 80 46";

/**
 * Símbolo da Auravit (o "A" com a rota que chega), sem fundo. Um só azul (#0870C9) e um só verde (#43A83F);
 * nas faixas coloridas (`onBlue`) fica todo branco; no tema escuro só o azul vira branco.
 */
export function LogoMark({ size = 40, onBlue = false, className = "" }: { size?: number; onBlue?: boolean; className?: string }) {
  const mask = useId();
  const main = onBlue ? "stroke-white" : "stroke-[#0870C9] dark:stroke-white";
  return (
    <svg width={size} height={size} viewBox="2 5 94 94" fill="none" aria-hidden className={`shrink-0 ${className}`}>
      <mask id={mask} maskUnits="userSpaceOnUse" x="0" y="0" width="100" height="100">
        <rect width="100" height="100" fill="#fff" />
        <path d={ROUTE} stroke="#000" strokeWidth="17" />
        <path d="M69 45 L88 28 L93 53Z" fill="#000" stroke="#000" strokeWidth="8" strokeLinejoin="round" />
      </mask>
      <path
        d="M17 91 L45.5 19 Q50 9 54.5 19 L83 91"
        className={main}
        strokeWidth="12.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        mask={`url(#${mask})`}
      />
      <g className={onBlue ? "text-white" : "text-[#43A83F]"} stroke="currentColor">
        <path d={ROUTE} strokeWidth="8.5" strokeLinecap="round" />
        <path d="M70 45 L88 29 L92 52Z" fill="currentColor" strokeWidth="3" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/** Nome da loja nos mesmos tons do símbolo: "Aura" em azul e "vit" em verde; todo branco nas faixas coloridas. */
export function LogoName({ onBlue = false }: { onBlue?: boolean }) {
  return (
    <>
      <span className={onBlue ? "text-white" : "text-[#0870C9] dark:text-white"}>Aura</span>
      <span className={onBlue ? "text-white" : "text-[#43A83F]"}>vit</span>
    </>
  );
}

export function Logo({
  size = 40,
  onBlue = false,
  className,
}: {
  size?: number;
  tagline?: boolean;
  priority?: boolean;
  onBlue?: boolean;
  className?: string;
}) {
  return (
    <div className={`flex items-center gap-2 ${className || ""}`}>
      <LogoMark size={size} onBlue={onBlue} />
      <div className="font-display font-bold text-foreground tracking-tight transition-colors">
        <LogoName onBlue={onBlue} />
      </div>
    </div>
  );
}

/** Cabeçalho azul das telas de compra (checkout, link do pedido e Pix), sem menu. */
export function SecureHeader({ label, linkHome = true }: { label: string; linkHome?: boolean }) {
  const logo = <Logo size={40} onBlue className="text-lg [&>div]:text-white" />;
  const [first, ...rest] = label.split(" ");
  return (
    <header className="bg-hero-top text-primary-foreground">
      <div className="mx-auto flex h-[60px] max-w-[1200px] items-center justify-between px-4 sm:h-[70px] sm:px-6">
        {linkHome ? (
          <Link to="/" aria-label="Auravit — loja">
            {logo}
          </Link>
        ) : (
          logo
        )}
        <span className="flex items-center gap-2 text-[12px] font-extrabold uppercase leading-tight">
          <Lock className="h-[19px] w-[19px]" aria-hidden />
          <span>
            {first}
            <br />
            {rest.join(" ")}
          </span>
        </span>
      </div>
    </header>
  );
}

type SitePage = "loja" | "rastreio" | "conta" | "carrinho" | "painel" | null;

/** Aviso de "adicionado ao carrinho": o cabeçalho mostra a janelinha embaixo do ícone do carrinho. */
export type CartAdded = { name: string; variant: string; price: string; image?: string };
export function announceCartAdd(detail: CartAdded) {
  window.dispatchEvent(new CustomEvent<CartAdded>("auravit:added", { detail }));
}

/** Mini sacola: produto, fechar e ação única para abrir o carrinho. Fecha sozinha em 4 s. */
function CartAddedPopover({ onOpenCart }: { onOpenCart: () => void }) {
  const [item, setItem] = useState<CartAdded | null>(null);
  // O topo rola com a página: longe dele, o aviso se prende ao canto da tela para continuar visível.
  const [floating, setFloating] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    const on = (e: Event) => {
      setFloating(window.scrollY > 40);
      setItem((e as CustomEvent<CartAdded>).detail);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setItem(null), 4000);
    };
    // O carrinho aberto já mostra o item: o aviso não fica por baixo dele.
    const hide = () => setItem(null);
    window.addEventListener("auravit:added", on);
    window.addEventListener("auravit:cart-opened", hide);
    return () => {
      window.removeEventListener("auravit:added", on);
      window.removeEventListener("auravit:cart-opened", hide);
      clearTimeout(timer.current);
    };
  }, []);
  if (!item) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className={`${floating ? "fixed right-3 top-[60px] sm:right-6 sm:top-[68px] lg:top-3" : "absolute right-0 top-full mt-2"} z-50 w-[354px] max-w-[calc(100vw-24px)] overflow-hidden rounded-[20px] border border-border bg-card text-foreground shadow-[var(--shadow-float)] animate-in fade-in slide-in-from-top-1 duration-200 motion-reduce:animate-none`}
    >
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 p-[18px]">
        <div className="flex min-w-0 items-center gap-3">
        {item.image ? (
          <img src={item.image} alt="" width={48} height={58} className="h-[58px] w-12 shrink-0 object-contain" />
        ) : null}
        <div className="min-w-0 flex-1">
          <b className="block break-words text-[14px] leading-normal text-foreground">{item.name}</b>
          <span className="mt-1 block text-xs leading-normal text-muted-foreground">
            {item.variant ? `${item.variant} · ` : ""}
            Adicionado ao carrinho
          </span>
        </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="Fechar aviso"
          title="Fechar aviso"
          onClick={() => setItem(null)}
          className="h-6 w-6 shrink-0 text-muted-foreground shadow-none"
        >
          <X className="h-4 w-4" />
        </Button>
      </div>
        <Button
          type="button"
          onClick={() => {
            setItem(null);
            onOpenCart();
          }}
          className="h-12 w-full justify-between rounded-none px-[18px] text-[13px] font-bold shadow-none"
        >
          Ver carrinho
          <ArrowRight className="h-[18px] w-[18px]" />
        </Button>
    </div>
  );
}

/** Cabeçalho único do site público: faixa azul no topo da página (rola junto com ela) com logo, busca, Rastrear, Conta e Carrinho. */
export function SiteHeader({
  cartCount,
  onOpenCart,
  current = null,
  query,
  onQuery,
  hideSearch = false,
  transparent = false,
  activeCategory,
}: {
  cartCount: number;
  onOpenCart: () => void;
  current?: SitePage;
  /** Na loja, a busca filtra o catálogo na hora. Nas outras páginas, leva para a loja. */
  query?: string;
  onQuery?: (q: string) => void;
  /** A página inicial já mostra a busca grande no banner. */
  hideSearch?: boolean;
  /** Na página inicial, o banner continua atrás do topo. O topo nunca acompanha a rolagem. */
  transparent?: boolean;
  /** Categoria aberta na loja, marcada no menu Categorias. */
  activeCategory?: string;
}) {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const [typed, setTyped] = useState("");
  const value = query ?? typed;
  // No celular o carrinho fica preso no canto; fora da faixa azul ele fica azul, para aparecer no fundo claro.
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (onQuery) document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" });
    else navigate({ to: "/", search: typed.trim() ? { q: typed.trim() } : {} });
  };

  const searchBox = (cls: string) => (
    <form
      role="search"
      onSubmit={search}
      className={`h-11 items-center rounded-full bg-card pl-[18px] pr-1 text-foreground ${cls}`}
    >
      <input
        type="search"
        value={value}
        onChange={(e) => (onQuery ?? setTyped)(e.target.value)}
        placeholder="Buscar produtos"
        aria-label="Buscar produtos"
        className="min-w-0 flex-1 appearance-none bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground sm:text-sm [&::-webkit-search-cancel-button]:hidden"
      />
      <button
        type="submit"
        aria-label="Buscar"
        className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition hover:bg-primary/90"
      >
        <Search className="h-[18px] w-[18px]" />
      </button>
    </form>
  );

  const pill = (page: SitePage) =>
    `tap inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-3 text-[13px] font-bold transition sm:h-11 sm:px-4 ${
      current === page ? "bg-primary-foreground/30" : "bg-primary-foreground/15 hover:bg-primary-foreground/25"
    }`;
  const navLink = "opacity-90 transition hover:opacity-100";

  return (
    <header
      className={`${transparent ? "absolute bg-transparent" : "relative bg-hero-top"} top-0 z-40 w-full text-primary-foreground`}
    >
      <div className="relative mx-auto flex h-[62px] max-w-[1200px] items-center gap-2 px-4 sm:h-[76px] sm:gap-6 sm:px-6">
        <CategoriesSheetButton
          active={activeCategory}
          className="tap -ml-1 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-foreground/15 transition hover:bg-primary-foreground/25 lg:hidden"
        />
        {/* No celular fica só o logo, no meio; Rastrear e Conta passam para dentro do menu. */}
        <Link
          to="/"
          aria-label="Auravit — início"
          className="shrink-0 max-lg:absolute max-lg:left-1/2 max-lg:-translate-x-1/2"
        >
          <Logo
            size={44}
            onBlue
            className="text-lg max-lg:[&>div]:hidden [&>div]:text-primary-foreground"
          />
        </Link>
        <nav aria-label="Seções" className="hidden items-center gap-6 text-sm font-semibold lg:flex">
          <Link to="/" className={navLink}>
            Início
          </Link>
          <CategoriesNavMenu className={navLink} active={activeCategory} />
          <Link to="/" hash="duvidas" className={navLink}>
            Dúvidas
          </Link>
        </nav>
        {!hideSearch && searchBox("hidden max-w-[360px] flex-1 md:flex")}
        <div className="relative ml-auto flex items-center gap-1.5 sm:gap-2.5">
          {isAdmin && (
            <Link to="/admin" aria-label="Painel administrativo" className={pill("painel")}>
              <ShieldCheck className="h-[18px] w-[18px]" /> <span className="hidden sm:inline">Painel</span>
            </Link>
          )}
          <Link to="/rastreio" search={{ pedido: "" }} aria-label="Rastrear pedido" className={`${pill("rastreio")} max-lg:hidden`}>
            <Truck className="h-[18px] w-[18px]" /> <span className="hidden sm:inline">Rastrear</span>
          </Link>
          <Link to="/minha-conta" aria-label="Minha conta" className={`${pill("conta")} max-lg:hidden`}>
            <UserRound className="h-[18px] w-[18px]" /> <span className="hidden sm:inline">Conta</span>
          </Link>
          {/* Guarda o lugar do carrinho no topo, já que no celular ele é fixo na tela. */}
          <span aria-hidden className="h-10 w-[68px] shrink-0 lg:hidden" />
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={cartCount > 0 ? `Abrir carrinho — ${cartCount} itens` : "Abrir carrinho"}
            className={`tap inline-flex h-10 min-w-[68px] shrink-0 items-center justify-center gap-2 rounded-full bg-card px-3.5 text-[13px] font-extrabold tabular-nums text-primary transition hover:bg-card/90 max-lg:fixed max-lg:right-4 max-lg:top-[11px] sm:h-11 sm:px-4 sm:max-lg:right-6 sm:max-lg:top-4 ${
              scrolled ? "max-lg:bg-primary max-lg:text-primary-foreground max-lg:shadow-[var(--shadow-float)]" : ""
            }`}
          >
            <ShoppingBag className="h-[18px] w-[18px]" />
            {cartCount > 99 ? "99+" : cartCount}
          </button>
          <CartAddedPopover onOpenCart={onOpenCart} />
        </div>
      </div>
      {!hideSearch && <div className="px-4 pb-3 md:hidden">{searchBox("flex")}</div>}
    </header>
  );
}

/** Garantias da loja, repetidas no banner, no carrinho e no rodapé. */
export const TRUST_POINTS = [
  { icon: ShieldCheck, title: "Produto lacrado", text: "Original, lacrado de fábrica" },
  { icon: Lock, title: "Pix seguro", text: "QR Code ou copia e cola" },
  { icon: Truck, title: "Envio por transportadora", text: "Frete calculado pelo CEP" },
  { icon: MapPin, title: "Entrega com rastreio", text: "Acompanhe pelo site" },
] as const;

export const HELP_LINK = `https://wa.me/${STORE_WHATSAPP}?text=${encodeURIComponent("Olá! Vim pelo site e gostaria de atendimento.")}`;

/** Botão flutuante de atendimento no WhatsApp, só no computador (no celular ele cobria os produtos). */
export function WhatsAppHelp() {
  return (
    <a
      href={HELP_LINK}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar com a Auravit no WhatsApp"
      className="fixed bottom-4 right-4 z-30 hidden h-[52px] w-[52px] place-items-center rounded-full bg-success text-primary-foreground shadow-[var(--shadow-float)] transition hover:scale-105 sm:bottom-6 sm:right-6 sm:grid"
    >
      <MessageCircle className="h-6 w-6" />
    </a>
  );
}

/** Rodapé único do site público. */
export function SiteFooter() {
  const col = "text-[13px] font-extrabold uppercase tracking-wide text-foreground";
  const link = "block py-1 text-sm text-muted-foreground transition-colors hover:text-primary";
  return (
    <footer className="mt-14 bg-card">
      <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-10 sm:grid-cols-2 sm:px-6 lg:grid-cols-[1.4fr_1fr_1fr_1.2fr]">
        <div>
          <Logo size={34} tagline={false} className="text-lg" />
          <p className="mt-3 max-w-[280px] text-sm leading-relaxed text-muted-foreground">
            Sua loja de importados do Paraguai.
          </p>
        </div>
        <div>
          <p className={col}>Loja</p>
          <div className="mt-2">
            <Link to="/" hash="catalogo" className={link}>
              Catálogo
            </Link>
            <Link to="/" hash="duvidas" className={link}>
              Dúvidas frequentes
            </Link>
            <Link to="/minha-conta" className={link}>
              Minha conta
            </Link>
          </div>
        </div>
        <div>
          <p className={col}>Entrega</p>
          <div className="mt-2">
            <Link to="/rastreio" search={{ pedido: "" }} className={link}>
              Rastrear pedido
            </Link>
            <span className={link}>Envio por transportadora</span>
          </div>
        </div>
        <div>
          <p className={col}>Atendimento</p>
          <a
            href={HELP_LINK}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-3 inline-flex h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-extrabold text-primary-foreground transition hover:bg-primary/90"
          >
            <MessageCircle className="h-[18px] w-[18px]" /> Falar no WhatsApp
          </a>
          <p className="mt-3 text-sm text-muted-foreground">Tire suas dúvidas antes de comprar.</p>
        </div>
      </div>
      <div className="border-t border-border">
        <p className="mx-auto max-w-[1200px] px-4 py-4 text-[12.5px] font-semibold text-muted-foreground sm:px-6">
          © {new Date().getFullYear()} Auravit · Seus dados são tratados conforme a LGPD.
        </p>
      </div>
    </footer>
  );
}
