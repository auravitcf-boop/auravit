import { useMemo } from "react";
import { GalleryHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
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
  "h-11 w-full min-w-0 rounded-[10px] border border-border bg-background px-2.5 text-sm font-bold text-foreground outline-none focus:border-primary disabled:opacity-60";

/**
 * Ícone "Banner da loja" no topo de Produtos: abre uma janela com para qual categoria cada banner leva quem clica nele,
 * e qual produto aparece no banner 1 (só os de Emagrecimento › Tirzepatida).
 */
export function HeroBannerButton({ products }: { products: Product[] }) {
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

  const disabled = !settings || update.isPending;

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          variant="outline"
          aria-label="Banner da loja"
          title="Banner da loja"
          className="ml-auto h-11 w-11 shrink-0 rounded-[10px] p-0 data-[state=open]:border-primary/50 data-[state=open]:bg-primary/10"
        >
          <GalleryHorizontal className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="gap-0 rounded-[20px] border-border bg-card p-4 max-sm:bottom-0 max-sm:left-0 max-sm:top-auto max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none max-sm:pb-6 sm:max-w-[560px] sm:rounded-[20px] sm:p-6">
        <DialogHeader className="space-y-1 pr-8 text-left">
          <DialogTitle className="text-lg font-extrabold">Banner da loja</DialogTitle>
          <DialogDescription className="text-[13px] font-medium">
            Para onde cada banner leva quem clica.
          </DialogDescription>
        </DialogHeader>

        <div className="mt-4 divide-y divide-border">
          {BANNERS.map((b, i) => (
            <div
              key={b.label}
              className="grid grid-cols-[84px_minmax(0,1fr)] gap-3 py-4 last:pb-0 sm:grid-cols-[150px_minmax(0,1fr)] sm:gap-4"
            >
              <div className={`grid h-[76px] place-items-center rounded-xl ${b.tone}`}>
                {i === 0 && shown?.image && (
                  <span className="grid h-12 w-12 place-items-center rounded-[10px] bg-white p-1 sm:h-14 sm:w-14">
                    <img src={shown.image} alt="" className="h-full w-full object-contain" />
                  </span>
                )}
              </div>
              <div className="min-w-0">
                <p className="mb-2 text-sm font-extrabold text-foreground">
                  {b.label} <span className="font-semibold text-muted-foreground">· {b.hint}</span>
                </p>
                <div className={i === 0 ? "grid gap-2 sm:grid-cols-2" : ""}>
                  <select
                    className={selectClass}
                    aria-label={`${b.label}: leva para a categoria`}
                    title="Leva para a categoria"
                    value={valueOf(i)}
                    disabled={disabled}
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
                    <select
                      className={selectClass}
                      aria-label="Produto que aparece no Banner 1"
                      title="Produto que aparece"
                      value={shown?.id ?? ""}
                      disabled={disabled || heroChoices.length === 0}
                      onChange={(e) => {
                        const cats = [0, 1, 2].map((k) => hb.categories[k] ?? valueOf(k));
                        save({ categories: cats, productId: e.target.value });
                      }}
                    >
                      {heroChoices.length === 0 && (
                        <option value="">Nenhum produto em {HERO_PRODUCT_PATH.join(" › ")}</option>
                      )}
                      <optgroup label={HERO_PRODUCT_PATH.join(" › ")}>
                        {heroChoices.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
