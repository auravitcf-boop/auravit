import { Link, useNavigate } from "@tanstack/react-router";
import {
  Activity,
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
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@/hooks/useAuth";

/** Logo em 120 px (webp, ~6 KB) embutida no código: a original tinha 457 KB e atrasava a abertura do site. */
export const LOGO_SRC =
  "data:image/webp;base64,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";

export function Logo({
  size = 40,
  tagline = true,
  priority = true,
  className,
}: {
  size?: number;
  tagline?: boolean;
  priority?: boolean;
  className?: string;
}) {
  const [error, setError] = useState(false);

  return (
    <div className={`flex items-center gap-2 ${className || ""}`}>
      {error ? (
        <Activity size={size} />
      ) : (
        <img
          src={LOGO_SRC}
          alt="Auravit"
          width={size}
          height={size}
          style={{ width: size, height: size }}
          className="rounded-md"
          onError={() => setError(true)}
        />
      )}
      <div className="font-display font-bold text-foreground tracking-tight transition-colors">Auravit</div>
    </div>
  );
}

/** Cabeçalho azul das telas de compra (checkout, link do pedido e Pix), sem menu. */
export function SecureHeader({ label, linkHome = true }: { label: string; linkHome?: boolean }) {
  const logo = <Logo size={40} tagline={false} className="text-lg [&>div]:text-white" />;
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
      className={`${floating ? "fixed right-3 top-3 sm:right-6" : "absolute right-0 top-full mt-2"} z-50 w-[354px] max-w-[calc(100vw-24px)] overflow-hidden rounded-[20px] border border-border bg-card text-foreground shadow-[var(--shadow-float)] animate-in fade-in slide-in-from-top-1 duration-200 motion-reduce:animate-none`}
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
        className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition hover:bg-primary/90"
      >
        <Search className="h-[18px] w-[18px]" />
      </button>
    </form>
  );

  const pill = (page: SitePage) =>
    `inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-3 text-[13px] font-bold transition sm:h-11 sm:px-4 ${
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
          className="-ml-1 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-primary-foreground/15 transition hover:bg-primary-foreground/25 lg:hidden"
        />
        {/* No celular fica só o logo, no meio; Rastrear e Conta passam para dentro do menu. */}
        <Link
          to="/"
          aria-label="Auravit — início"
          className="shrink-0 max-lg:absolute max-lg:left-1/2 max-lg:-translate-x-1/2"
        >
          <Logo
            size={40}
            tagline={false}
            className="text-lg max-lg:[&>div]:hidden [&>div]:text-primary-foreground [&>img]:rounded-xl [&>img]:bg-card [&>img]:p-0.5"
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
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={cartCount > 0 ? `Abrir carrinho — ${cartCount} itens` : "Abrir carrinho"}
            className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-card px-3.5 text-[13px] font-extrabold tabular-nums text-primary transition hover:bg-card/90 sm:h-11 sm:px-4"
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

/** Botão flutuante de atendimento no WhatsApp, sempre visível nas páginas da loja. */
export function WhatsAppHelp({ raised = false }: { raised?: boolean }) {
  return (
    <a
      href={HELP_LINK}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Falar com a Auravit no WhatsApp"
      className={`fixed right-4 z-30 grid h-[52px] w-[52px] place-items-center rounded-full bg-success text-primary-foreground shadow-[var(--shadow-float)] transition hover:scale-105 sm:bottom-6 sm:right-6 ${
        raised ? "bottom-[88px]" : "bottom-4"
      }`}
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
            Produtos originais e lacrados, pagamento seguro e entrega com rastreio.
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
          <p className="mt-3 text-sm text-muted-foreground">Pix com QR Code ou copia e cola.</p>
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
