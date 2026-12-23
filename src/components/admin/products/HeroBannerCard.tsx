import { useMemo } from "react";
import { GalleryHorizontal } from "lucide-react";
import { toast } from "sonner";
import { useAppSettings, useCatalogCategories, useSettingsMutations } from "@/hooks/useDb";
import type { HeroBanner } from "@/services/db";
import type { Product } from "@/types";
import { friendlyError } from "@/utils/validation";
import { productCategoryPath } from "@/utils/category-tree";
import { HERO_PRODUCT_PATH, isHeroProductPath } from "@/utils/product-url";

/** Os três banners do topo da loja, na mesma ordem de SLIDES em routes/index.tsx. */
const BANNERS = [
  { label: "Banner 1", hint: "Tudo o que você procura", tone: "bg-[linear-gradient(135deg,#2a8ae0,#074c92)]" },
  { label: "Banner 2", hint: "Entregas", tone: "bg-[linear-gradient(135deg,#0d7353,#053f30)]" },
  { label: "Banner 3", hint: "Perfumes", tone: "bg-[linear-gradient(135deg,#8a5a2b,#4a2a12)]" },
];

const selectClass =
  "h-11 w-full rounded-[10px] lg:h-10 border border-border bg-card px-2.5 text-sm font-bold text-foreground outline-none focus:border-primary disabled:opacity-60";

/**
 * Cartão "Banner da loja": para qual categoria cada banner leva quem clica nele,
 * e qual produto aparece no banner 1 (só os de Emagrecimento › Tirzepatida).
 */
export function HeroBannerCard({ products }: { products: Product[] }) {
  const { data: settings } = useAppSettings();
  const { update } = useSettingsMutations();

  const visible = useMemo(() => products.filter((p) => p.publicVisible && p.available && p.category), [products]);
  const { data: tree = [] } = useCatalogCategories();
  const heroChoices = useMemo(() => visible.filter((p) => isHeroProductPath(productCategoryPath(p, tree))), [visible, tree]);
  const categories = useMemo(() => [...new Set(visible.map((p) => p.category))].sort((a, b) => a.localeCompare(b, "pt-BR")), [visible]);

  const current: HeroBanner = settings?.heroBanner ?? { categories: [null, null, null], productId: null };
  const pending = update.isPending ? update.variables?.heroBanner : undefined;
  const hb = pending ?? current;

  // Produto do banner 1: o escolhido (se for de Tirzepatida); senão o primeiro de Tirzepatida, igual à loja.
  const shown = heroChoices.find((p) => p.id === hb.productId) ?? heroChoices[0];
  const firstCat = hb.categories[0] ?? shown?.category ?? visible[0]?.category ?? "";

  /** Valor mostrado em cada banner: o escolhido ou, se ainda não escolheu, o padrão da loja. */
  const valueOf = (i: number) => {
    const c = hb.categories[i];
    if (c !== null && c !== undefined) return c;
    if (i === 0) return firstCat;
    if (i === 2) return categories.includes("Perfumes") ? "Perfumes" : "";
    return "";
  };

  const save = (next: HeroBanner) =>
    update.mutate(
      { heroBanner: next },
      {
        onSuccess: () => toast.success("Banner da loja salvo"),
        onError: (e) => toast.error(friendlyError(e, "Não foi possível salvar o banner. Tente de novo.")),
      },
    );

  const setCategory = (i: number, cat: string) => {
    const cats = [0, 1, 2].map((k) => (k === i ? cat : (hb.categories[k] ?? valueOf(k))));
    save({ categories: cats, productId: hb.productId });
  };

  return (
    <section className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-center gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-primary-soft text-primary">
          <GalleryHorizontal className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-extrabold tracking-tight text-foreground">Banner da loja</h2>
          <p className="text-xs font-medium text-muted-foreground">
            Quem clicar no banner vai direto para a categoria escolhida.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        {BANNERS.map((b, i) => (
          <div key={b.label} className="rounded-xl border border-border p-3">
            <div className={`relative flex h-16 items-end overflow-hidden rounded-[10px] p-2.5 text-white ${b.tone}`}>
              <span className="text-xs font-extrabold">
                {b.label} <span className="font-semibold opacity-80">· {b.hint}</span>
              </span>
              {i === 0 && shown?.image && (
                <span className="absolute right-2 top-2 grid h-12 w-12 place-items-center rounded-lg bg-white p-1">
                  <img src={shown.image} alt="" className="h-full w-full object-contain" />
                </span>
              )}
            </div>
            <label className="mb-1 mt-3 block text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
              Leva para a categoria
            </label>
            <select
              className={selectClass}
              value={valueOf(i)}
              disabled={!settings || update.isPending}
              onChange={(e) => setCategory(i, e.target.value)}
            >
              <option value="">Não leva a lugar nenhum</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            {i === 0 && (
              <>
                <label className="mb-1 mt-3 block text-[11px] font-extrabold uppercase tracking-[0.08em] text-muted-foreground">
                  Produto que aparece
                </label>
                <select
                  className={selectClass}
                  value={shown?.id ?? ""}
                  disabled={!settings || update.isPending || heroChoices.length === 0}
                  onChange={(e) => {
                    const cats = [0, 1, 2].map((k) => hb.categories[k] ?? valueOf(k));
                    save({ categories: cats, productId: e.target.value });
                  }}
                >
                  {heroChoices.length === 0 && <option value="">Nenhum produto em {HERO_PRODUCT_PATH.join(" › ")}</option>}
                  <optgroup label={HERO_PRODUCT_PATH.join(" › ")}>
                    {heroChoices.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
