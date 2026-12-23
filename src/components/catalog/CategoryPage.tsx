import { useState, type ReactNode } from "react";
import { ChevronRight, Clock, Globe, Heart, MessageCircle, Package } from "lucide-react";
import type { TrustPoint } from "@/components/catalog/TrustPills";
import type { Product } from "@/types";

/** Cartões do topo da página de categoria; "Caixa ou ampola" só aparece onde existe ampola. */
export const categoryPoints = (hasAmpoule: boolean): TrustPoint[] => [
  { icon: Globe, title: "Direto do Paraguai", text: "Produtos importados" },
  hasAmpoule
    ? { icon: Package, title: "Caixa ou ampola", text: "Escolha no próprio cartão" }
    : { icon: MessageCircle, title: "Atendimento próprio", text: "Fale com a gente no WhatsApp" },
  { icon: Clock, title: "Estoque ou encomenda", text: "Avisado em cada produto" },
  { icon: Heart, title: "Salve seus favoritos", text: "Toque no coração" },
];

/** Categorias com foto própria no fundo do banner; as outras usam a faixa azul com a foto de um produto. */
const CATEGORY_PHOTOS: Record<string, string> = {
  Perfumes: "/banners/banner-perfumes-contraste.webp",
};

/** Cabeçalho da categoria, no mesmo estilo do banner da página inicial. */
export function CategoryHero({
  title,
  text,
  product,
  onHome,
  mobileSearch,
  desktopSearch,
}: {
  title: string;
  text: string;
  product?: Product;
  onHome: () => void;
  mobileSearch: ReactNode;
  desktopSearch: ReactNode;
}) {
  const [failedPhoto, setFailedPhoto] = useState("");
  // Se a foto não carregar, o banner volta para a faixa azul com o produto.
  const photo = CATEGORY_PHOTOS[title] === failedPhoto ? undefined : CATEGORY_PHOTOS[title];
  return (
    <section className="relative isolate overflow-hidden rounded-b-[26px] pb-[62px] pt-[62px] hero-blue sm:rounded-b-[36px] sm:pb-[92px] sm:pt-[76px]">
      {photo && (
        <div aria-hidden className="absolute inset-0 -z-10 hero-photo-perfumes">
          <img
            src={photo}
            alt=""
            width={1792}
            height={1008}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            onError={() => setFailedPhoto(photo)}
            className="size-full hero-photo-mask"
          />
          <span className="absolute inset-0 hero-photo-shade" />
        </div>
      )}
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        {/* Com foto, a busca do celular sobe para não cobrir os produtos. */}
        {photo && mobileSearch}
        <div
          className={`grid sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] sm:items-center sm:gap-8 sm:pt-5 ${
            photo
              ? "min-h-[176px] items-start pt-3.5 sm:min-h-[300px] lg:min-h-[340px]"
              : "grid-cols-[minmax(0,1fr)_116px] items-center gap-2.5 pt-1.5"
          }`}
        >
          <div className="min-w-0">
            <nav
              aria-label="Você está em"
              className="flex items-center gap-1.5 text-[12px] font-semibold sm:text-[13px]"
            >
              <button
                type="button"
                onClick={onHome}
                className="tap -my-3 py-3 opacity-85 transition hover:opacity-100"
              >
                Início
              </button>
              <ChevronRight className="h-3.5 w-3.5 opacity-85" aria-hidden />
              <span className="truncate font-extrabold">{title}</span>
            </nav>
            <h1 className="mt-2 text-[clamp(20px,6.6vw,26px)] font-extrabold leading-[1.06] tracking-[-0.03em] [overflow-wrap:anywhere] sm:mt-3 sm:text-[38px] lg:text-[54px]">
              {title}
            </h1>
            <p
              className={`mt-2 text-balance text-[13px] leading-normal opacity-90 sm:mt-3.5 sm:max-w-[520px] sm:text-[17px] ${photo ? "max-w-[176px]" : "max-w-[520px]"}`}
            >
              {text}
            </p>
            {desktopSearch}
          </div>
          {!photo && (
            <div className="relative grid h-[116px] place-items-center sm:h-[280px] lg:h-[320px]">
              <span
                aria-hidden
                className="absolute h-[116px] w-[116px] rounded-full bg-primary-foreground/15 sm:h-[280px] sm:w-[280px] lg:h-[320px] lg:w-[320px]"
              />
              <span className="relative grid h-[100px] w-[100px] place-items-center overflow-hidden rounded-[20px] bg-card p-2 shadow-[var(--shadow-float)] sm:h-[230px] sm:w-[230px] sm:rounded-[30px] sm:p-4 lg:h-[270px] lg:w-[270px]">
                {product && (
                  <img
                    src={product.image}
                    alt={product.name}
                    width={640}
                    height={640}
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    className="h-full min-h-0 w-full object-contain"
                  />
                )}
              </span>
            </div>
          )}
        </div>
        {!photo && mobileSearch}
      </div>
    </section>
  );
}

/** "Todos" e as subcategorias em botões; no celular a linha rola para o lado. */
export function SubcategoryChips({
  options,
  value,
  onPick,
}: {
  options: string[];
  value?: string;
  onPick: (name?: string) => void;
}) {
  return (
    <div className="flex min-w-0 gap-2 overflow-x-auto max-sm:-mx-4 max-sm:w-[calc(100%+32px)] max-sm:shrink-0 max-sm:px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {[undefined, ...options].map((name) => (
        <button
          key={name ?? ""}
          type="button"
          onClick={() => onPick(name)}
          aria-pressed={name === value}
          className={`h-11 shrink-0 whitespace-nowrap rounded-full border px-4 text-[13px] font-extrabold transition sm:px-5 sm:text-[14px] ${
            name === value
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-foreground hover:border-primary hover:text-primary"
          }`}
        >
          {name ?? "Todos"}
        </button>
      ))}
    </div>
  );
}
