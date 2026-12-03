import { Link, useNavigate } from "@tanstack/react-router";
import { Activity, Search, ShieldCheck, Lock, ShoppingBag, Truck, UserRound } from "lucide-react";
import { useState } from "react";
import logoAsset from "@/assets/auravit-logo-transparent.png.asset.json";
import { useAuth } from "@/hooks/useAuth";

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
          src={logoAsset.url}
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
    <header className="bg-primary text-primary-foreground">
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

/** Cabeçalho único do site público: logo, busca, Rastrear, Conta e Carrinho. */
export function SiteHeader({
  cartCount,
  onOpenCart,
  current = null,
  query,
  onQuery,
}: {
  cartCount: number;
  onOpenCart: () => void;
  current?: SitePage;
  /** Na loja, a busca filtra o catálogo na hora. Nas outras páginas, leva para a loja. */
  query?: string;
  onQuery?: (q: string) => void;
}) {
  const { isAdmin } = useAuth();
  const navigate = useNavigate();
  const [typed, setTyped] = useState("");
  const value = query ?? typed;

  const search = (e: React.FormEvent) => {
    e.preventDefault();
    if (onQuery) document.getElementById("catalogo")?.scrollIntoView({ behavior: "smooth" });
    else navigate({ to: "/", search: { q: typed.trim() || undefined } });
  };

  const searchBox = (cls: string) => (
    <form
      role="search"
      onSubmit={search}
      className={`h-11 items-center rounded-full border border-border bg-card pl-[18px] pr-1 transition focus-within:border-primary sm:h-[46px] ${cls}`}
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

  const item = (page: SitePage) =>
    `flex flex-col items-center gap-1 text-[11.5px] font-bold leading-none transition-colors hover:text-primary ${
      current === page ? "text-primary" : "text-foreground"
    }`;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-card">
      <div className="mx-auto flex h-[60px] max-w-[1200px] items-center gap-3 px-4 sm:h-[74px] sm:gap-8 sm:px-6">
        <Link to="/" aria-label="Auravit — início" className="shrink-0">
          <Logo size={38} tagline={false} className="text-lg" />
        </Link>
        {searchBox("hidden max-w-[480px] flex-1 sm:flex")}
        <nav className="ml-auto flex items-center gap-4 sm:gap-[26px]">
          {isAdmin && (
            <Link to="/admin" aria-label="Painel administrativo" className={item("painel")}>
              <ShieldCheck className="h-[22px] w-[22px]" /> Painel
            </Link>
          )}
          <Link to="/rastreio" search={{ pedido: "" }} aria-label="Rastrear pedido" className={item("rastreio")}>
            <Truck className="h-[22px] w-[22px]" /> Rastrear
          </Link>
          <Link to="/minha-conta" aria-label="Minha conta" className={item("conta")}>
            <UserRound className="h-[22px] w-[22px]" /> Conta
          </Link>
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={cartCount > 0 ? `Abrir carrinho — ${cartCount} itens` : "Abrir carrinho"}
            className={item("carrinho")}
          >
            <span className="relative">
              <ShoppingBag className="h-[22px] w-[22px]" />
              {cartCount > 0 && (
                <span className="absolute -right-2.5 -top-2 grid h-[17px] min-w-[17px] place-items-center rounded-full bg-primary px-1 text-[10px] font-extrabold tabular-nums text-primary-foreground">
                  {cartCount > 99 ? "99+" : cartCount}
                </span>
              )}
            </span>
            Carrinho
          </button>
        </nav>
      </div>
      <div className="px-4 pb-2.5 sm:hidden">{searchBox("flex")}</div>
    </header>
  );
}

/** Rodapé único do site público. */
export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-border bg-card">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center gap-x-6 gap-y-3 px-4 py-6 text-[13px] font-semibold text-muted-foreground sm:px-6">
        <Logo size={26} tagline={false} />
        <span className="flex-1" />
        <Link to="/rastreio" search={{ pedido: "" }} className="transition-colors hover:text-foreground">
          Rastrear pedido
        </Link>
        <a href="/pontos" className="transition-colors hover:text-foreground">
          Pontos de retirada
        </a>
        <span>© {new Date().getFullYear()} Auravit</span>
      </div>
    </footer>
  );
}
