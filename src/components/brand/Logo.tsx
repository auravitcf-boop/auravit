import { Link } from "@tanstack/react-router";
import { Activity, ShieldCheck, ShoppingBag, Truck, UserRound } from "lucide-react";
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

type SitePage = "loja" | "rastreio" | "conta" | null;

/** Cabeçalho único do site público: logo, Loja, Rastrear pedido, Minha conta e Carrinho. */
export function SiteHeader({
  cartCount,
  onOpenCart,
  current = null,
}: {
  cartCount: number;
  onOpenCart: () => void;
  current?: SitePage;
}) {
  const { isAdmin } = useAuth();
  const navCls = (page: SitePage) =>
    `transition-colors hover:text-foreground ${current === page ? "text-foreground" : "text-muted-foreground"}`;

  return (
    <header className="sticky top-0 z-40 w-full border-b border-border bg-card/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center gap-7 px-4 sm:px-6">
        <Link to="/" aria-label="Auravit — início" className="shrink-0">
          <Logo size={34} tagline={false} />
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-semibold sm:flex">
          <Link to="/" className={navCls("loja")}>
            Loja
          </Link>
          <Link to="/rastreio" search={{ pedido: "" }} className={navCls("rastreio")}>
            Rastrear pedido
          </Link>
        </nav>
        <div className="ml-auto flex items-center gap-1 sm:gap-2">
          <Link
            to="/rastreio"
            search={{ pedido: "" }}
            aria-label="Rastrear pedido"
            className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-muted-foreground transition hover:bg-muted hover:text-foreground sm:hidden"
          >
            <Truck className="h-5 w-5" />
          </Link>
          {isAdmin && (
            <Link
              to="/admin"
              aria-label="Painel administrativo"
              title="Painel administrativo"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[10px] text-primary transition hover:bg-primary/10"
            >
              <ShieldCheck className="h-5 w-5" />
            </Link>
          )}
          <Link
            to="/minha-conta"
            aria-label="Minha conta"
            className={`inline-flex h-10 items-center gap-2 rounded-[10px] px-2.5 text-sm font-semibold transition hover:bg-muted hover:text-foreground sm:px-3 ${
              current === "conta" ? "text-foreground" : "text-muted-foreground"
            }`}
          >
            <UserRound className="h-5 w-5" />
            <span className="hidden sm:inline">Minha conta</span>
          </Link>
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={cartCount > 0 ? `Abrir carrinho — ${cartCount} itens` : "Abrir carrinho"}
            className="ml-1 inline-flex h-10 shrink-0 items-center gap-2 rounded-[10px] bg-primary px-3.5 text-sm font-bold text-primary-foreground transition hover:opacity-95 active:scale-[0.98] sm:px-4"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden min-[400px]:inline">Carrinho</span>
            <span className="rounded-full bg-primary-foreground/20 px-2 py-px text-xs tabular-nums">
              {cartCount > 99 ? "99+" : cartCount}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}

/** Rodapé único do site público. */
export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-6 text-[13px] font-semibold text-muted-foreground sm:px-6">
        <Logo size={26} tagline={false} />
        <span className="flex-1" />
        <Link to="/rastreio" search={{ pedido: "" }} className="transition-colors hover:text-foreground">
          Rastrear pedido
        </Link>
        <span>© {new Date().getFullYear()} Auravit</span>
      </div>
    </footer>
  );
}
