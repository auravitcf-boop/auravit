import { friendlyError } from "@/utils/validation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useMemo, useRef, useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  Check,
  ChevronDown,
  Package,
  Plus,
  Search,
  X,
  LayoutList,
  LayoutGrid,
  List as ListIcon,
  CircleHelp,
  Calculator,
  Truck,
  Clock,
  TestTube,
  SlidersHorizontal,
  ArrowLeft,
  Bell,
  Funnel,
  Percent,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { brl } from "@/utils/format";
import { effectivePrice, isSoldOut, priceFromProfit, productProfit, type Product, type ProductType } from "@/types";
import { CategoryIcon } from "@/components/catalog/category-icons";
import { categoryPathNames } from "@/utils/category-tree";
import { type CatalogCategory, setProductOrder } from "@/services/db";
import {
  useCatalogCategories,
  useCatalogCategoryMutations,
  useCategories,
  useProducts,
  useProductMutations,
  useSubcategories,
  useBrands,
  useAppSettings,
  useSettingsMutations,
} from "@/hooks/useDb";
import { RichTextEditor } from "@/components/admin/products/RichTextEditor";
import { plainText } from "@/lib/rich-text";
import { CatalogCategoriesDialog } from "@/components/admin/products/CatalogCategoriesDialog";
import { HeroBannerButton } from "@/components/admin/products/HeroBannerButton";
import {
  type Form,
  empty,
  type ProductsView,
  readView,
  VIEW_KEY_ALL,
  VIEW_KEY_CAT,
  type SituationFilter,
  isLowStock,
  situationOf,
  SITUATION_FILTERS,
  num,
  money2,
  perAmpoule,
  schema,
} from "@/components/admin/products/product-model";
import { StockPill } from "@/components/admin/products/product-stock";
import { ProductSummaryDialog } from "@/components/admin/products/product-cards";
import {
  type SideCategory,
  type ProductGroup,
  CategoryTitle,
  FilterTag,
  ProductGroups,
} from "@/components/admin/products/product-groups";
import {
  STEP_NAMES,
  PhotoDrop,
  ExtraPhotoSlot,
  StepLabel,
  Seg,
  TreeCategoryPicker,
  CategoryPicker,
  NumBox,
  PromoField,
  ProfitLine,
  SelectBox,
  IconPick,
  ToggleRow,
} from "@/components/admin/products/product-form-fields";

export function ProductsTab() {
  const { data: products = [] } = useProducts();
  const { data: storedCats = [] } = useCategories();
  const { data: treeCats = [] } = useCatalogCategories();
  const { data: storedSubs = [] } = useSubcategories();
  const { data: storedBrands = [] } = useBrands();
  const { create, update, remove } = useProductMutations();
  const { data: appSettings } = useAppSettings();
  const { update: updateSettings } = useSettingsMutations();

  const toggleLowStock = (on: boolean) =>
    updateSettings.mutate(
      { showLowStock: on },
      {
        onSuccess: () =>
          toast.success(on ? "Aviso ligado no catálogo" : "Aviso desligado no catálogo"),
        onError: () => toast.error("Não foi possível salvar. Tente de novo."),
      },
    );

  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [toDelete, setToDelete] = useState<Product | null>(null);
  const [form, setForm] = useState<Form>(empty);
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [filterSubcategory, setFilterSubcategory] = useState<string>("");
  // Grade ou lista: uma escolha para "Todos" e outra para as categorias, lembradas neste navegador.
  const [viewAll, setViewAll] = useState<ProductsView>("list");
  const [viewCat, setViewCat] = useState<ProductsView>("grid");
  useEffect(() => {
    setViewAll(readView(VIEW_KEY_ALL, "list"));
    setViewCat(readView(VIEW_KEY_CAT, "grid"));
  }, []);
  const [filterBrand, setFilterBrand] = useState<string>("");
  const [filterSituation, setFilterSituation] = useState<"" | SituationFilter>("");
  const [viewing, setViewing] = useState<Product | null>(null);
  const viewingLive = viewing ? (products.find((p) => p.id === viewing.id) ?? viewing) : null;
  const [catsOpen, setCatsOpen] = useState(false);
  const qc = useQueryClient();
  const catMut = useCatalogCategoryMutations();

  // Ordem da loja: muda arrastando na própria lista. Salva na hora, com "Desfazer" no aviso.
  // Vários movimentos seguidos viram um só "Desfazer", que volta à ordem de antes do primeiro.
  const productUndo = useRef<string[] | null>(null);
  const saveProductOrder = (ids: string[], undoing = false) => {
    const prev = products.map((p) => p.id);
    const byId = new Map(products.map((p) => [p.id, p]));
    const next = ids.map((id) => byId.get(id)).filter((p): p is Product => !!p);
    qc.setQueryData(["products", "all"], next);
    if (!undoing && !productUndo.current) productUndo.current = prev;
    setProductOrder(ids)
      .then(() => qc.invalidateQueries({ queryKey: ["products"] }))
      .catch(() => {
        productUndo.current = null;
        qc.setQueryData(["products", "all"], prev.map((id) => byId.get(id)).filter(Boolean));
        toast.error("Não foi possível salvar a ordem. Tente de novo.", { id: "product-order" });
      });
    if (undoing) {
      toast.success("Ordem anterior de volta.", { id: "product-order" });
      return;
    }
    const clear = () => (productUndo.current = null);
    toast.success("Ordem salva. A loja já mostra assim.", {
      id: "product-order",
      action: {
        label: "Desfazer",
        onClick: () => {
          const back = productUndo.current;
          productUndo.current = null;
          if (back) saveProductOrder(back, true);
        },
      },
      onDismiss: clear,
      onAutoClose: clear,
    });
  };
  /** Troca a ordem de um grupo de produtos sem mexer nos outros: eles ocupam as mesmas posições de antes. */
  const reorderProducts = (before: string[], after: string[]) => {
    const all = products.map((p) => p.id);
    const inGroup = new Set(before);
    let k = 0;
    saveProductOrder(all.map((id) => (inGroup.has(id) ? after[k++] : id)));
  };

  const catUndo = useRef<{ ids: string[] } | null>(null);
  const saveCategoryOrder = (ids: string[], prevIds: string[], undoing = false) => {
    const prevCats = qc.getQueryData<CatalogCategory[]>(["catalog-categories"]);
    qc.setQueryData<CatalogCategory[]>(["catalog-categories"], (list) =>
      list?.map((c) => (ids.includes(c.id) ? { ...c, position: ids.indexOf(c.id) + 1 } : c)),
    );
    if (!undoing && !catUndo.current) catUndo.current = { ids: prevIds };
    catMut.reorder.mutate(ids, {
      onError: () => {
        catUndo.current = null;
        qc.setQueryData(["catalog-categories"], prevCats);
        toast.error("Não foi possível salvar a ordem das categorias. Tente de novo.", {
          id: "category-order",
        });
      },
    });
    if (undoing) {
      toast.success("Ordem anterior de volta.", { id: "category-order" });
      return;
    }
    const clear = () => (catUndo.current = null);
    toast.success("Ordem das categorias salva. A loja já mostra assim.", {
      id: "category-order",
      action: {
        label: "Desfazer",
        onClick: () => {
          const back = catUndo.current;
          catUndo.current = null;
          if (back) saveCategoryOrder(back.ids, ids, true);
        },
      },
      onDismiss: clear,
      onAutoClose: clear,
    });
  };
  // o produto aberto no cadastro acompanha a lista (estoque atualizado após lançar)
  const editingLive = editing ? (products.find((p) => p.id === editing.id) ?? editing) : null;

  const categoryOptions = useMemo(
    () =>
      Array.from(new Set([...storedCats, ...products.map((p) => p.category)].filter(Boolean))).sort(
        (a, b) => a.localeCompare(b, "pt-BR"),
      ),
    [products, storedCats],
  );

  const subcategoryOptionsFor = (cat: string) => {
    const fromStored = storedSubs.filter((s) => s.categoryName === cat).map((s) => s.name);
    const fromProducts = products
      .filter((p) => p.category === cat && p.subcategory)
      .map((p) => p.subcategory);
    return Array.from(new Set([...fromStored, ...fromProducts])).sort((a, b) =>
      a.localeCompare(b, "pt-BR"),
    );
  };

  const brandOptions = useMemo(
    () =>
      Array.from(new Set([...storedBrands, ...products.map((p) => p.brand).filter(Boolean)])).sort(
        (a, b) => a.localeCompare(b, "pt-BR"),
      ),
    [products, storedBrands],
  );

  // Grupo dentro da categoria: perfumes por Feminino/Masculino (o "100 ml" é o tamanho), o resto pela subcategoria.
  // A subcategoria vem do texto ou, nos produtos ligados à árvore (Emagrecimento › Tirzepatida), do nó da árvore.
  const subFromTree = (p: Product) => {
    const node = p.categoryId ? treeCats.find((c) => c.id === p.categoryId) : undefined;
    return node?.parentId ? node.name : "";
  };
  const groupOf = (p: Product) =>
    (p.productType === "perfume" ? (p.details?.gender ?? "") : p.subcategory || subFromTree(p)) ||
    "";

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchQ = !q.trim()
        ? true
        : `${p.name} ${p.category} ${p.subcategory} ${p.brand} ${p.description}`
            .toLowerCase()
            .includes(q.toLowerCase());
      const matchCat =
        !filterCategory ||
        (filterCategory === "Sem categoria" ? !p.category : p.category === filterCategory);
      const matchSub = !filterSubcategory || groupOf(p) === filterSubcategory;
      const matchBrand = !filterBrand || p.brand === filterBrand;
      return matchQ && matchCat && matchSub && matchBrand;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- groupOf lê treeCats
  }, [products, q, filterCategory, filterSubcategory, filterBrand, treeCats]);
  const matchSituation = (p: Product, s: SituationFilter) =>
    s === "low" ? isLowStock(p) : situationOf(p) === s;
  const shown = filterSituation
    ? filtered.filter((p) => matchSituation(p, filterSituation))
    : filtered;
  const situationChips = SITUATION_FILTERS.map((s) => ({
    ...s,
    n: s.id
      ? filtered.filter((p) => matchSituation(p, s.id as SituationFilter)).length
      : filtered.length,
  }));
  const activeSituation = situationChips.find((s) => s.id === filterSituation);

  // Árvore lateral: categoria → subcategorias, contando os produtos que batem com a busca.
  const sideTree = useMemo(() => {
    const byQ = products.filter(
      (p) =>
        !q.trim() ||
        `${p.name} ${p.category} ${p.subcategory} ${p.brand} ${p.description}`
          .toLowerCase()
          .includes(q.toLowerCase()),
    );
    const cats = new Map<string, { n: number; subs: Map<string, number> }>();
    for (const p of byQ) {
      const c = p.category || "Sem categoria";
      const e = cats.get(c) ?? { n: 0, subs: new Map<string, number>() };
      e.n += 1;
      const g = groupOf(p);
      if (g) e.subs.set(g, (e.subs.get(g) ?? 0) + 1);
      cats.set(c, e);
    }
    // Ordem da árvore de categorias (a mesma da loja); as sem cadastro na árvore vêm depois, por nome.
    const searching = !!q.trim();
    const byPos = (a: CatalogCategory, b: CatalogCategory) =>
      a.position - b.position || a.name.localeCompare(b.name, "pt-BR");
    const roots = treeCats.filter((c) => !c.parentId).sort(byPos);
    const list: SideCategory[] = [];
    const seen = new Set<string>();
    const subsOf = (rootId: string | null, catName: string) => {
      const e = cats.get(catName);
      const out: SideCategory["subs"] = [];
      const seenSub = new Set<string>();
      if (rootId)
        for (const s of treeCats.filter((c) => c.parentId === rootId).sort(byPos)) {
          seenSub.add(s.name);
          const n = e?.subs.get(s.name) ?? 0;
          if (n || !searching) out.push({ id: s.id, name: s.name, n });
        }
      for (const [name, n] of [...(e?.subs.entries() ?? [])].sort(([a], [b]) =>
        a.localeCompare(b, "pt-BR"),
      ))
        if (!seenSub.has(name)) out.push({ id: null, name, n });
      return out;
    };
    for (const r of roots) {
      seen.add(r.name);
      const n = cats.get(r.name)?.n ?? 0;
      if (n || !searching)
        list.push({ id: r.id, name: r.name, icon: r.icon, n, subs: subsOf(r.id, r.name) });
    }
    for (const name of [...cats.keys()]
      .filter((c) => !seen.has(c) && c !== "Sem categoria")
      .sort((a, b) => a.localeCompare(b, "pt-BR")))
      list.push({ id: null, name, n: cats.get(name)!.n, subs: subsOf(null, name) });
    if (cats.has("Sem categoria"))
      list.push({ id: null, name: "Sem categoria", n: cats.get("Sem categoria")!.n, subs: [] });
    return { total: byQ.length, list };
  }, [products, q, treeCats]);

  // Blocos da lista, na ordem da lateral; dentro de cada um, os produtos na ordem da loja.
  const groups = useMemo<ProductGroup[]>(() => {
    const out: ProductGroup[] = [];
    for (const c of sideTree.list) {
      const inCat = shown.filter((p) => (p.category || "Sem categoria") === c.name);
      if (!inCat.length) continue;
      out.push({
        name: c.name,
        icon: c.icon,
        direct: inCat.filter((p) => !groupOf(p)),
        subs: c.subs
          .map((s) => ({ name: s.name, items: inCat.filter((p) => groupOf(p) === s.name) }))
          .filter((s) => s.items.length),
      });
    }
    return out;
  }, [sideTree, shown]);
  const view = filterCategory ? viewCat : viewAll;
  const setView = (v: ProductsView) => {
    (filterCategory ? setViewCat : setViewAll)(v);
    try {
      localStorage.setItem(filterCategory ? VIEW_KEY_CAT : VIEW_KEY_ALL, v);
    } catch {
      /* navegador sem armazenamento: vale só nesta visita */
    }
  };
  const pickCategory = (cat: string, sub = "") => {
    setFilterCategory(cat);
    setFilterSubcategory(sub);
    setFilterBrand("");
  };

  // Cadastro em etapas (menu lateral): qual etapa está aberta e os ajudantes de preço
  const [step, setStep] = useState(0);
  const [costCalc, setCostCalc] = useState(false);
  const [priceCalc, setPriceCalc] = useState(false);
  const [promoOpen, setPromoOpen] = useState(false);
  const [ampPromoOpen, setAmpPromoOpen] = useState(false);
  /** Perfume: o freteiro é uma % do valor da caixa. */
  const [freightPct, setFreightPct] = useState("");
  /** Calculadora do preço: último campo digitado (margem ou reais). null = os dois acompanham o preço. */
  const [profitMode, setProfitMode] = useState<"margin" | "money" | null>(null);
  const [profitTarget, setProfitTarget] = useState("");
  const resetFormUi = (f: Form) => {
    setStep(0);
    setCostCalc(false);
    setPriceCalc(false);
    setPromoOpen(!!f.promoPrice);
    setAmpPromoOpen(!!f.ampoulePromoPrice);
    const c = num(f.costPrice);
    const s = num(f.shippingCost);
    setFreightPct(
      f.productType === "perfume" && c > 0 && s > 0
        ? money2((s / c) * 100).replace(/,00$/, "")
        : "",
    );
    setProfitMode(null);
    setProfitTarget("");
  };

  const openNew = () => {
    setEditing(null);
    setForm(empty);
    resetFormUi(empty);
    setOpen(true);
  };
  const openEdit = (p: Product) => {
    setEditing(p);
    const next: Form = {
      name: p.name,
      description: p.description,
      category: p.category,
      categoryId: p.categoryId ?? "",
      subcategory: p.subcategory ?? "",
      brand: p.brand ?? "",
      price: String(p.price),
      listPrice: p.listPrice != null ? String(p.listPrice) : "",
      promoPrice: p.promoPrice != null ? String(p.promoPrice) : "",
      costPrice: String(p.costPrice ?? 0),
      shippingCost: String(p.shippingCost ?? 0),
      dosesPerUnit: p.dosesPerUnit > 0 ? String(p.dosesPerUnit) : "",
      weeksPerDose: p.weeksPerDose > 0 ? String(p.weeksPerDose) : "",
      image: p.image,
      gallery: Array.isArray(p.details?.gallery) ? p.details.gallery : [],
      available: p.available,
      featured: p.featured,
      publicVisible: p.publicVisible,
      stock: p.stock === "preorder" ? "preorder" : "ready",
      hasAmpoule: !!p.ampoulePrice,
      ampoulePrice: p.ampoulePrice != null ? String(p.ampoulePrice) : "",
      ampouleListPrice: p.ampouleListPrice != null ? String(p.ampouleListPrice) : "",
      ampoulePromoPrice: p.ampoulePromoPrice != null ? String(p.ampoulePromoPrice) : "",
      ampouleCostPrice: p.ampouleCostPrice != null ? String(p.ampouleCostPrice) : "",
      ampouleShippingCost: p.ampouleShippingCost != null ? String(p.ampouleShippingCost) : "",
      unitsPerBox: p.unitsPerBox != null ? String(p.unitsPerBox) : "6",
      productType: p.productType ?? "medicine",
      concentration: p.details?.concentration ?? "",
      gender: p.details?.gender ?? "",
      family: p.details?.family ?? "",
      relatedProductIds: p.relatedProductIds ?? [],
    };
    setForm(next);
    resetFormUi(next);
    setOpen(true);
  };

  /** Escolhe um nó da árvore: o produto guarda o nó e o nome da categoria principal dele. */
  const setCategory = (id: string) => {
    const path = categoryPathNames(id, treeCats);
    const v = path[0] ?? "";
    const isTirz = path.some((n) => n.trim().toLowerCase() === "tirzepatida");
    setForm((f) => ({
      ...f,
      category: v,
      categoryId: id,
      // reset subcategory when category changes
      subcategory: f.category === v ? f.subcategory : "",
      hasAmpoule: f.hasAmpoule || isTirz,
      ...(isTirz
        ? {
            dosesPerUnit: "6",
            weeksPerDose: "1",
            unitsPerBox: f.unitsPerBox && num(f.unitsPerBox) > 0 ? f.unitsPerBox : "4",
          }
        : {}),
    }));
  };

  // Custo e frete da ampola saem sozinhos: caixa ÷ ampolas por caixa.
  const autoAmpouleCost = perAmpoule(form.costPrice, form.unitsPerBox);
  const autoAmpouleShipping = perAmpoule(form.shippingCost, form.unitsPerBox);
  const isMedicine = form.productType === "medicine";
  const sellsAmpoule = isMedicine && form.hasAmpoule;

  /** Custo da caixa = valor da caixa + freteiro (guardados em separado). */
  const costTotal = (num(form.costPrice) || 0) + (num(form.shippingCost) || 0);
  /** Com freteiro, o campo Custo mostra a soma; digitar nele vira o custo inteiro. */
  const costDisplay = num(form.shippingCost) > 0 ? money2(costTotal) : form.costPrice;
  /** Preço de venda pela margem ou pelo lucro em reais. */
  const priceFor = (cost: number, mode: "margin" | "money" | null, target: string) => {
    const p = mode ? priceFromProfit(cost, mode, num(target)) : null;
    return p === null ? "" : money2(p);
  };
  /** O custo mudou: com lucro escolhido, o preço de venda acompanha. */
  const withCost = (f: Form): Form => {
    const p = priceFor(
      (num(f.costPrice) || 0) + (num(f.shippingCost) || 0),
      profitMode,
      profitTarget,
    );
    return p ? { ...f, price: p } : f;
  };
  const shipFromPct = (box: string, pct: string) =>
    num(box) > 0 && num(pct) > 0 ? money2((num(box) * num(pct)) / 100) : "";
  const setCostTotal = (v: string) =>
    setForm((f) => withCost({ ...f, costPrice: v, shippingCost: "" }));
  const setBox = (v: string) =>
    setForm((f) =>
      withCost({
        ...f,
        costPrice: v,
        ...(f.productType === "perfume" && freightPct
          ? { shippingCost: shipFromPct(v, freightPct) }
          : {}),
      }),
    );
  const setFreight = (v: string) => {
    if (form.productType === "perfume") {
      setFreightPct(v);
      setForm((f) => withCost({ ...f, shippingCost: shipFromPct(f.costPrice, v) }));
    } else setForm((f) => withCost({ ...f, shippingCost: v }));
  };
  const setTarget = (mode: "margin" | "money", target: string) => {
    setProfitMode(mode);
    setProfitTarget(target);
    const p = priceFor(costTotal, mode, target);
    if (p) setForm((f) => ({ ...f, price: p }));
  };
  /** Preço digitado à mão: margem e lucro passam a acompanhar o preço. */
  const setPrice = (v: string) => {
    setProfitMode(null);
    setProfitTarget("");
    setForm((f) => ({ ...f, price: v }));
  };
  const listPrice = num(form.price) || 0;
  const listProfit = listPrice - costTotal;
  const hasProfit = costTotal > 0 && listPrice > 0;
  const marginField =
    profitMode === "margin"
      ? profitTarget
      : hasProfit
        ? String(Math.round((listProfit / listPrice) * 1000) / 10).replace(".", ",")
        : "";
  const moneyField = profitMode === "money" ? profitTarget : hasProfit ? money2(listProfit) : "";
  const marginTooHigh = profitMode === "margin" && num(profitTarget) >= 100;
  const changeType = (t: ProductType) => {
    if (t === form.productType) return;
    setFreightPct("");
    setForm((f) => ({ ...f, productType: t }));
  };

  /** O que falta em cada etapa para poder salvar. */
  const stepNeeds: string[][] = [
    [!form.image && "foto", !form.name.trim() && "nome", !form.category && "categoria"],
    [!(num(form.price) > 0) && "preço de venda"],
    [sellsAmpoule && !(num(form.ampoulePrice) > 0) && "venda da ampola"],
    [],
    [],
  ].map((xs) => xs.filter((x): x is string => !!x));

  // "Compre junto": busca pelo nome; entra qualquer produto ativo para compra e com estoque
  // (ou sob encomenda), mesmo oculto na loja.
  const [relatedQuery, setRelatedQuery] = useState("");
  const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const relatedTerm = semAcento(relatedQuery.trim());
  const relatedCandidates = relatedTerm
    ? products
        .filter(
          (p) =>
            p.id !== editing?.id &&
            p.available &&
            !isSoldOut(p) &&
            !form.relatedProductIds.includes(p.id) &&
            semAcento(`${p.name} ${p.brand}`).includes(relatedTerm),
        )
        .slice(0, 8)
    : [];
  const relatedChosen = form.relatedProductIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is Product => !!p);

  const save = async () => {
    const missingAt = stepNeeds.findIndex((n) => n.length > 0);
    if (missingAt >= 0) {
      setStep(missingAt);
      return toast.error(`Preencha: ${stepNeeds[missingAt].join(", ")}`);
    }
    const parsed = schema.safeParse({
      ...form,
      price: num(form.price),
      costPrice: num(form.costPrice),
      shippingCost: num(form.shippingCost),
      dosesPerUnit: num(form.dosesPerUnit),
      weeksPerDose: num(form.weeksPerDose),
    });
    if (!parsed.success)
      return toast.error(parsed.error.issues[0]?.message ?? "Verifique os campos obrigatórios");

    if (sellsAmpoule && !(num(form.ampoulePrice) > 0))
      return toast.error("Informe o preço de venda da ampola ou desligue a venda por ampola");

    // A loja ignora promoção que não fica abaixo do preço normal: avisa em vez de salvar calado.
    if (num(form.promoPrice) > 0 && num(form.promoPrice) >= num(form.price)) {
      setStep(1);
      return toast.error(
        `O preço promocional (${brl(num(form.promoPrice))}) precisa ser menor que o preço de venda (${brl(num(form.price))}).`,
      );
    }
    if (
      sellsAmpoule &&
      num(form.ampoulePromoPrice) > 0 &&
      num(form.ampoulePromoPrice) >= num(form.ampoulePrice)
    ) {
      setStep(2);
      return toast.error(
        `A promoção da ampola (${brl(num(form.ampoulePromoPrice))}) precisa ser menor que o preço da ampola (${brl(num(form.ampoulePrice))}).`,
      );
    }

    const ampouleFields: Partial<Product> = sellsAmpoule
      ? {
          ampoulePrice: num(form.ampoulePrice) || 0,
          ampouleListPrice: num(form.ampouleListPrice) || undefined,
          ampoulePromoPrice: num(form.ampoulePromoPrice) || undefined,
          ampouleCostPrice: num(autoAmpouleCost) || 0,
          ampouleShippingCost: num(autoAmpouleShipping) || 0,
          unitsPerBox: num(form.unitsPerBox) || 1,
        }
      : {
          ampoulePrice: undefined,
          ampouleListPrice: undefined,
          ampoulePromoPrice: undefined,
          ampouleCostPrice: undefined,
          ampouleShippingCost: undefined,
          unitsPerBox: isMedicine ? num(form.unitsPerBox) || undefined : undefined,
        };

    const base: Partial<Product> = {
      ...parsed.data,
      ...ampouleFields,
      ...(isMedicine ? {} : { dosesPerUnit: 1, weeksPerDose: 1 }),
      listPrice: num(form.listPrice) || undefined,
      promoPrice: num(form.promoPrice) || undefined,
      available: form.available,
      featured: form.featured,
      publicVisible: form.publicVisible,
      stock: form.stock,
      productType: form.productType,
      details: {
        ...(form.productType === "perfume"
          ? { concentration: form.concentration, gender: form.gender, family: form.family }
          : {}),
        // Fotos extras ficam em details para não precisar de coluna nova no banco.
        ...(form.gallery.length ? { gallery: form.gallery } : {}),
      },
      relatedProductIds: form.relatedProductIds,
      categoryId: form.categoryId || null,
    };

    try {
      if (editing) await update.mutateAsync({ id: editing.id, patch: base });
      else await create.mutateAsync(base);
      toast.success(editing ? "Produto atualizado" : "Produto cadastrado");
      setOpen(false);
    } catch (e: any) {
      toast.error(friendlyError(e, "Falha ao salvar"));
    }
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    await remove.mutateAsync(toDelete.id);
    toast.success("Produto excluído");
    setToDelete(null);
  };

  const previewProfit = productProfit({
    price: effectivePrice(num(form.price) || 0, num(form.promoPrice) || undefined),
    costPrice: num(form.costPrice) || 0,
    shippingCost: num(form.shippingCost) || 0,
  });
  const boxSale = effectivePrice(num(form.price) || 0, num(form.promoPrice) || undefined);
  const margin = boxSale > 0 ? (previewProfit / boxSale) * 100 : 0;
  const ampSale = effectivePrice(
    num(form.ampoulePrice) || 0,
    num(form.ampoulePromoPrice) || undefined,
  );
  const previewAmpouleProfit = sellsAmpoule
    ? ampSale - (num(autoAmpouleCost) || 0) - (num(autoAmpouleShipping) || 0)
    : 0;
  const ampouleMargin = sellsAmpoule && ampSale > 0 ? (previewAmpouleProfit / ampSale) * 100 : 0;

  const saving = create.isPending || update.isPending;
  const descPlain = plainText(form.description);
  const units = num(form.unitsPerBox);
  const ampCostShown = perAmpoule(costTotal > 0 ? money2(costTotal) : "", form.unitsPerBox);
  const stepSummary = [
    [form.name.trim(), form.category, form.brand].filter(Boolean).join(" · ") ||
      "Foto, nome e categoria",
    num(form.price) > 0
      ? [
          `Venda ${brl(boxSale)}`,
          costTotal > 0 && `custo ${brl(costTotal)}`,
          costTotal > 0 && `margem ${Math.round(margin)}%`,
        ]
          .filter(Boolean)
          .join(" · ")
      : "Custo e venda",
    isMedicine
      ? [
          form.subcategory,
          units > 0 && `${units} ampolas`,
          num(form.dosesPerUnit) > 0 && `${num(form.dosesPerUnit)} doses`,
          num(form.weeksPerDose) > 0 && `a cada ${num(form.weeksPerDose)} sem.`,
          form.hasAmpoule
            ? `caixa e ampola${num(form.ampoulePrice) > 0 ? ` ${brl(num(form.ampoulePrice))}` : ""}`
            : "só a caixa",
        ]
          .filter(Boolean)
          .join(" · ") || "Dosagem e ampolas"
      : form.productType === "perfume"
        ? [form.subcategory, form.concentration, form.gender].filter(Boolean).join(" · ") ||
          "Volume e concentração"
        : form.subcategory || "Versão ou tamanho",
    descPlain
      ? descPlain.length > 60
        ? `${descPlain.slice(0, 60)}…`
        : descPlain
      : "Texto da página do produto",
    [
      form.stock === "preorder" ? "Por encomenda" : "Pronta entrega",
      form.publicVisible ? "visível" : "oculto",
      form.available ? "ativo" : "inativo",
      form.featured && "destaque",
      relatedChosen.length > 0 && `${relatedChosen.length} no compre junto`,
    ]
      .filter(Boolean)
      .join(" · "),
  ];
  const stepFilled = [
    true,
    true,
    isMedicine
      ? !!(form.subcategory || form.dosesPerUnit)
      : form.productType === "perfume"
        ? !!(form.subcategory || form.concentration)
        : true,
    !!descPlain,
    true,
  ];
  const stepDone = stepNeeds.map((n, i) => n.length === 0 && stepFilled[i]);
  const lastStep = STEP_NAMES.length - 1;

  return (
    <div className="space-y-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <h1 className="min-w-0 truncate font-display text-2xl font-extrabold tracking-tight text-foreground">
          Produtos
        </h1>
        <HeroBannerButton products={products} />
        {/* "Organizar" junta categorias e o aviso de poucas unidades; a ordem da loja muda arrastando na lista. */}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button
              variant="outline"
              className="group h-11 shrink-0 gap-2 rounded-[10px] px-3 font-bold data-[state=open]:border-primary/50 data-[state=open]:bg-primary/10 sm:px-3.5"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span className="hidden sm:inline">Organizar</span>
              <ChevronDown className="h-4 w-4 text-muted-foreground transition group-data-[state=open]:rotate-180" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" sideOffset={8} className="w-[320px] rounded-2xl p-1.5">
            <DropdownMenuItem
              onClick={() => setCatsOpen(true)}
              className="gap-3 rounded-xl px-3 py-2.5"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-secondary text-muted-foreground">
                <LayoutList className="h-4 w-4" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-extrabold text-foreground">Categorias</span>
                <span className="block text-xs font-medium text-muted-foreground">
                  Criar, renomear e organizar
                </span>
              </span>
            </DropdownMenuItem>
            <div className="mx-2 my-1 h-px bg-border" />
            <label
              title="Mostra “Só restam 2 caixas” no catálogo e na página do produto"
              className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 hover:bg-accent"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-secondary text-muted-foreground">
                <Bell className="h-4 w-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-extrabold text-foreground">
                  Aviso de poucas unidades
                </span>
                <span className="block text-xs font-medium text-muted-foreground">
                  Mostra o alerta na loja
                </span>
              </span>
              <Switch
                checked={
                  updateSettings.isPending
                    ? !!updateSettings.variables?.showLowStock
                    : (appSettings?.showLowStock ?? true)
                }
                disabled={!appSettings || updateSettings.isPending}
                onCheckedChange={toggleLowStock}
                aria-label="Aviso de poucas unidades no catálogo"
                className="scale-[0.85]"
              />
            </label>
          </DropdownMenuContent>
        </DropdownMenu>
        <CatalogCategoriesDialog open={catsOpen} onOpenChange={setCatsOpen} products={products} />
        <Button onClick={openNew} className="h-11 shrink-0 rounded-[10px] px-3.5 font-bold sm:px-4">
          <Plus className="mr-1.5 h-4 w-4" /> <span className="sm:hidden">Novo</span>
          <span className="hidden sm:inline">Novo produto</span>
        </Button>
      </div>

      <div className="min-w-0 space-y-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar produto ou marca"
            className="h-[50px] truncate rounded-full border-border bg-card pl-11 pr-14 text-sm text-foreground shadow-none"
          />
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                aria-label="Filtrar produtos"
                title="Filtrar"
                className={cn(
                  "tap absolute right-1.5 top-1/2 grid h-[38px] w-[38px] -translate-y-1/2 place-items-center rounded-full transition data-[state=open]:bg-primary/15 data-[state=open]:text-primary",
                  filterSituation
                    ? "bg-primary/15 text-primary"
                    : "text-muted-foreground hover:bg-accent hover:text-foreground",
                )}
              >
                <Funnel className="h-[17px] w-[17px]" />
                {filterSituation && (
                  <span className="absolute right-[7px] top-[7px] h-[7px] w-[7px] rounded-full bg-primary ring-2 ring-card" />
                )}
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={8}
              className="max-h-[70vh] w-[250px] overflow-y-auto rounded-2xl p-1.5"
            >
              <p className="px-3 pb-1 pt-1.5 text-[11px] font-extrabold uppercase tracking-[0.12em] text-muted-foreground/70">
                Situação
              </p>
              {situationChips.map((s) => (
                <DropdownMenuItem
                  key={s.id || "all"}
                  onClick={() => setFilterSituation(s.id)}
                  className={cn(
                    "gap-2.5 rounded-xl px-3 py-2.5 text-sm font-bold",
                    filterSituation === s.id && "bg-primary/10",
                  )}
                >
                  <span
                    className="h-2 w-2 shrink-0 rounded-full"
                    style={{ backgroundColor: s.color }}
                  />
                  <span className="flex-1">{s.label}</span>
                  {filterSituation === s.id && <Check className="h-4 w-4 text-primary" />}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* Categorias em chips (R8): ícone e nome, em cima da lista. O pontinho marca quem tem subcategorias
              (pílulas abaixo do título). No celular a fileira rola para o lado. A ordem muda em Organizar › Categorias. */}
        <div className="flex items-start gap-2">
          <nav
            aria-label="Categorias"
            className="-mx-1 flex min-w-0 flex-1 gap-2 overflow-x-auto px-1 py-0.5 [scrollbar-width:none] sm:flex-wrap sm:overflow-visible"
          >
            {[
              {
                name: "",
                label: "Todos",
                icon: <LayoutList className="h-[19px] w-[19px]" />,
                subs: 0,
              },
              ...sideTree.list.map((c) => ({
                name: c.name,
                label: c.name,
                icon:
                  c.name === "Sem categoria" ? (
                    <CircleHelp className="h-[19px] w-[19px]" />
                  ) : (
                    <CategoryIcon name={c.icon} className="h-[19px] w-[19px]" />
                  ),
                subs: c.subs.length,
              })),
            ].map((c) => {
              const on = filterCategory === c.name;
              return (
                <button
                  key={c.name || "all"}
                  type="button"
                  onClick={() => pickCategory(c.name)}
                  aria-current={on ? "true" : undefined}
                  className={cn(
                    "inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-[14px] border bg-card pl-3 pr-4 text-sm font-bold transition",
                    on
                      ? "border-primary text-foreground ring-[0.5px] ring-inset ring-primary"
                      : "border-border text-muted-foreground hover:border-[#3a434e] hover:text-foreground",
                  )}
                >
                  <span className={cn("grid place-items-center", on && "text-primary")}>
                    {c.icon}
                  </span>
                  {c.label}
                  {c.subs > 0 && (
                    <span
                      aria-hidden
                      className="h-[5px] w-[5px] rounded-full bg-muted-foreground/70"
                    />
                  )}
                </button>
              );
            })}
          </nav>
          {/* Grade | Lista (V1): vale para a tela atual (Todos ou categoria) */}
          <div
            role="group"
            aria-label="Ver produtos em"
            className="mt-0.5 inline-flex shrink-0 gap-0.5 rounded-xl border border-border bg-card p-[3px]"
          >
            {(
              [
                { v: "grid", label: "Grade", Icon: LayoutGrid },
                { v: "list", label: "Lista", Icon: ListIcon },
              ] as const
            ).map(({ v, label, Icon }) => {
              const on = view === v;
              return (
                <button
                  key={v}
                  type="button"
                  onClick={() => setView(v)}
                  aria-pressed={on}
                  aria-label={label}
                  title={label}
                  className={cn(
                    "tap grid h-9 w-[38px] place-items-center rounded-[9px] transition",
                    on
                      ? "bg-[#12273b] text-primary"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  <Icon className="h-[18px] w-[18px]" />
                </button>
              );
            })}
          </div>
        </div>

        {/* Mesma altura e recuo do título da categoria em "Todos", para não pular ao trocar */}
        {filterCategory && (
          <div className="flex min-h-11 items-center px-0.5">
            <CategoryTitle
              name={filterCategory}
              icon={sideTree.list.find((c) => c.name === filterCategory)?.icon}
            />
          </div>
        )}

        {/* Grupos da categoria escolhida em pílulas: Todos e os grupos (perfumes: Feminino e Masculino) */}
        {(() => {
          const found =
            sideTree.list.find((c) => c.name === filterCategory)?.subs.filter((s) => s.n > 0) ?? [];
          const isPerfume = products.some(
            (p) => p.category === filterCategory && p.productType === "perfume",
          );
          const names = isPerfume
            ? [
                "Feminino",
                "Masculino",
                ...found.map((x) => x.name).filter((n) => n !== "Feminino" && n !== "Masculino"),
              ]
            : found.map((x) => x.name);
          if (!names.length) return null;
          const subs = [{ name: "" }, ...names.map((name) => ({ name }))];
          return (
            <div
              role="tablist"
              aria-label={`Subcategorias de ${filterCategory}`}
              className="flex flex-wrap gap-2"
            >
              {subs.map((s) => {
                const on = filterSubcategory === s.name;
                const label = s.name || "Todos";
                return (
                  <button
                    key={s.name || "all"}
                    type="button"
                    role="tab"
                    aria-selected={on}
                    onClick={() => pickCategory(filterCategory, s.name)}
                    className={cn(
                      "min-h-11 shrink-0 whitespace-nowrap rounded-full border px-[18px] text-sm font-bold transition",
                      on
                        ? "border-primary bg-primary/15 text-foreground"
                        : "border-border bg-card text-[#cfd6dd] hover:border-[#3a434e] hover:text-foreground",
                    )}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          );
        })()}

        {activeSituation?.id && (
          <div className="flex flex-wrap gap-2">
            <FilterTag
              color={activeSituation.color}
              label={activeSituation.label}
              onClear={() => setFilterSituation("")}
            />
          </div>
        )}

        {shown.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-6 text-center text-sm text-muted-foreground sm:p-10">
            Nenhum produto encontrado.
          </div>
        ) : (
          <ProductGroups
            groups={groups}
            flat={!!filterCategory}
            list={view === "list"}
            onReorder={reorderProducts}
            onEdit={openEdit}
            onDelete={setToDelete}
            onView={setViewing}
          />
        )}
      </div>

      <ProductSummaryDialog
        product={viewingLive}
        onOpenChange={(o) => !o && setViewing(null)}
        onEdit={(p) => {
          setViewing(null);
          openEdit(p);
        }}
        onToggleVisible={(p) =>
          update.mutate(
            { id: p.id, patch: { publicVisible: !p.publicVisible } },
            {
              onSuccess: () =>
                toast.success(
                  p.publicVisible ? "Produto oculto na loja" : "Produto visível na loja",
                ),
              onError: () => toast.error("Não foi possível salvar. Tente de novo."),
            },
          )
        }
        busy={update.isPending}
      />

      <Dialog open={open} onOpenChange={setOpen} modal={false}>
        <DialogContent
          onInteractOutside={(e) => e.preventDefault()}
          onOpenAutoFocus={(e) => e.preventDefault()}
          className="admin-shell-content bottom-0 left-0 right-0 top-0 block h-[100dvh] max-h-none w-auto max-w-none translate-x-0 translate-y-0 overflow-y-auto overscroll-contain rounded-none border-0 bg-background p-0 text-foreground shadow-none custom-scrollbar data-[state=closed]:zoom-out-100 data-[state=open]:zoom-in-100 sm:w-auto sm:rounded-none sm:p-0 md:left-[92px] [&>button:last-child]:hidden"
        >
          <div className="mx-auto w-full max-w-6xl px-4 pb-10 pt-4 sm:px-8 sm:pt-8">
            <DialogHeader className="mb-4 flex-row items-center gap-2 space-y-0 text-left sm:mb-5 sm:gap-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Voltar"
                className="-ml-2 grid h-11 w-11 shrink-0 place-items-center rounded-xl text-muted-foreground hover:bg-accent hover:text-foreground sm:hidden"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <DialogTitle className="min-w-0 flex-1 truncate text-xl font-extrabold leading-8 tracking-tight text-foreground sm:text-2xl">
                {editing ? "Editar produto" : "Novo produto"}
              </DialogTitle>
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
                className="hidden h-11 shrink-0 rounded-[10px] border-border bg-transparent px-4 font-bold sm:inline-flex"
              >
                Cancelar
              </Button>
              <Button
                type="button"
                onClick={() => void save()}
                disabled={saving}
                className="h-11 shrink-0 rounded-[10px] px-4 font-bold sm:px-5"
              >
                {saving ? (
                  <span
                    className="mr-2 h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                    aria-hidden="true"
                  />
                ) : (
                  <Check className="mr-1.5 h-4 w-4" />
                )}
                {saving ? "Salvando..." : "Salvar"}
              </Button>
            </DialogHeader>

            <div className="grid items-start gap-4 md:grid-cols-[240px_minmax(0,1fr)] md:gap-5">
              {/* Etapas: no computador, lista à esquerda com o resumo de cada uma; no celular, uma faixa que rola */}
              <nav
                aria-label="Etapas"
                className="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 [scrollbar-width:none] md:sticky md:top-8 md:mx-0 md:flex-col md:gap-0.5 md:overflow-visible md:rounded-2xl md:border md:border-border md:bg-card md:p-2 [&::-webkit-scrollbar]:hidden"
              >
                {STEP_NAMES.map((name, i) => {
                  const current = step === i;
                  return (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setStep(i)}
                      aria-current={current ? "step" : undefined}
                      className={cn(
                        "flex min-h-[44px] shrink-0 items-center gap-2.5 rounded-xl border border-border px-3 py-2 text-left transition md:w-full md:border-transparent md:px-2.5",
                        current
                          ? "border-primary/50 bg-primary/10"
                          : "bg-card hover:bg-accent md:bg-transparent",
                      )}
                    >
                      <span
                        className={cn(
                          "grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-extrabold",
                          current
                            ? "bg-primary text-primary-foreground"
                            : stepDone[i]
                              ? "bg-emerald-500 text-white"
                              : "bg-muted text-muted-foreground",
                        )}
                      >
                        {!current && stepDone[i] ? (
                          <Check className="h-3.5 w-3.5" strokeWidth={3} />
                        ) : (
                          i + 1
                        )}
                      </span>
                      <span className="min-w-0 md:flex-1">
                        <span
                          className={cn(
                            "block whitespace-nowrap text-sm font-bold",
                            current ? "text-foreground" : "text-foreground/90",
                          )}
                        >
                          {name}
                        </span>
                        <span className="hidden truncate text-xs text-muted-foreground md:block">
                          {stepSummary[i]}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </nav>

              <section
                aria-labelledby="product-step-title"
                className="min-w-0 rounded-2xl border border-primary/40 bg-card p-4 sm:p-5"
              >
                <header className="mb-4 flex items-center gap-2.5">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-primary text-xs font-extrabold text-primary-foreground">
                    {step + 1}
                  </span>
                  <h2 id="product-step-title" className="text-lg font-extrabold text-foreground">
                    {STEP_NAMES[step]}
                  </h2>
                </header>

                <div className="space-y-4">
                  {step === 0 && (
                    <>
                      <div className="grid gap-4 sm:grid-cols-[206px_minmax(0,1fr)]">
                        {/* Foto principal + até 3 fotos extras ao lado (prévia "B"). */}
                        <div>
                          <div className="grid grid-cols-[minmax(0,1fr)_56px] grid-rows-3 gap-2 sm:grid-cols-[150px_48px]">
                            <div className="row-span-3">
                              <PhotoDrop
                                value={form.image}
                                onChange={(v) => setForm((f) => ({ ...f, image: v }))}
                              />
                            </div>
                            {[0, 1, 2].map((k) => (
                              <ExtraPhotoSlot
                                key={k}
                                value={form.gallery[k] ?? ""}
                                disabled={k > form.gallery.length}
                                onChange={(url) =>
                                  setForm((f) => {
                                    const g = [...f.gallery];
                                    if (url) g[k] = url;
                                    else g.splice(k, 1);
                                    return { ...f, gallery: g.filter(Boolean) };
                                  })
                                }
                              />
                            ))}
                          </div>
                          <p className="mt-1.5 text-[11px] text-muted-foreground">
                            Principal + até 3 extras
                          </p>
                        </div>
                        <div className="min-w-0 space-y-4">
                          <div>
                            <StepLabel>Tipo de produto</StepLabel>
                            <Seg
                              label="Tipo de produto"
                              value={form.productType}
                              options={[
                                ["medicine", "Medicamento"],
                                ["perfume", "Perfume"],
                                ["other", "Outro"],
                              ]}
                              onChange={changeType}
                            />
                          </div>
                          <label className="block">
                            <StepLabel required>Nome do produto</StepLabel>
                            <Input
                              value={form.name}
                              maxLength={80}
                              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                              placeholder={
                                form.productType === "perfume"
                                  ? "Ex.: Perfume 100 ml"
                                  : form.productType === "other"
                                    ? "Ex.: Kit acessórios"
                                    : "Ex.: Tirzepatida 15 mg"
                              }
                              className="h-11 rounded-xl border-border bg-[#12161b] text-[15px] font-semibold text-foreground"
                            />
                          </label>
                        </div>
                      </div>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="min-w-0">
                          <StepLabel required>Categoria</StepLabel>
                          <TreeCategoryPicker
                            valueId={form.categoryId}
                            fallback={form.category}
                            categories={treeCats}
                            onChange={setCategory}
                          />
                        </div>
                        <div className="min-w-0">
                          <StepLabel optional>Marca</StepLabel>
                          <CategoryPicker
                            value={form.brand}
                            options={brandOptions}
                            onChange={(v) => setForm((f) => ({ ...f, brand: v }))}
                            placeholder="Selecione"
                          />
                        </div>
                      </div>
                    </>
                  )}

                  {step === 1 && (
                    <>
                      <div className="grid items-start gap-4 sm:grid-cols-2">
                        <div className="min-w-0">
                          <StepLabel>Preço de custo</StepLabel>
                          <NumBox
                            ariaLabel="Preço de custo"
                            value={costDisplay}
                            onChange={setCostTotal}
                            action={{
                              icon: <Calculator className="h-[18px] w-[18px]" />,
                              label: "Calcular custo: caixa + freteiro",
                              active: costCalc,
                              onClick: () => setCostCalc(!costCalc),
                            }}
                          />
                          {costCalc && (
                            <div className="mt-2 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-end gap-2 rounded-xl border border-border bg-background/40 p-3">
                              <div className="min-w-0">
                                <StepLabel small>Caixa</StepLabel>
                                <NumBox
                                  ariaLabel="Valor da caixa"
                                  value={form.costPrice}
                                  onChange={setBox}
                                  autoFocus
                                />
                              </div>
                              <span className="pb-3 text-base font-bold text-muted-foreground">
                                +
                              </span>
                              <div className="min-w-0">
                                <StepLabel small>Freteiro</StepLabel>
                                {form.productType === "perfume" ? (
                                  <NumBox
                                    ariaLabel="Freteiro em porcentagem da caixa"
                                    prefix=""
                                    suffix="%"
                                    money={false}
                                    placeholder="Ex.: 10"
                                    value={freightPct}
                                    onChange={setFreight}
                                  />
                                ) : (
                                  <NumBox
                                    ariaLabel="Freteiro em reais"
                                    value={form.shippingCost}
                                    onChange={setFreight}
                                  />
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <StepLabel required>
                            {sellsAmpoule ? "Preço de venda da caixa" : "Preço de venda"}
                          </StepLabel>
                          <NumBox
                            ariaLabel="Preço de venda"
                            value={form.price}
                            onChange={setPrice}
                            action={{
                              icon: <Percent className="h-[18px] w-[18px]" />,
                              label: "Calcular pelo lucro",
                              active: priceCalc,
                              onClick: () => setPriceCalc(!priceCalc),
                            }}
                          />
                          {priceCalc && (
                            <div className="mt-2 rounded-xl border border-border bg-background/40 p-3">
                              <div className="grid grid-cols-2 gap-2">
                                <div className="min-w-0">
                                  <StepLabel small>Margem</StepLabel>
                                  <NumBox
                                    ariaLabel="Margem em porcentagem do preço de venda"
                                    prefix=""
                                    suffix="%"
                                    money={false}
                                    placeholder="Ex.: 43"
                                    value={marginField}
                                    onChange={(v) => setTarget("margin", v)}
                                    autoFocus
                                  />
                                </div>
                                <div className="min-w-0">
                                  <StepLabel small>Lucro em reais</StepLabel>
                                  <NumBox
                                    ariaLabel="Lucro em reais"
                                    value={moneyField}
                                    onChange={(v) => setTarget("money", v)}
                                  />
                                </div>
                              </div>
                              {marginTooHigh && (
                                <p role="alert" className="mt-2 text-xs font-semibold text-red-400">
                                  A margem precisa ser menor que 100%.
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                      <PromoField
                        open={promoOpen}
                        value={form.promoPrice}
                        onOpen={() => setPromoOpen(true)}
                        onChange={(v) => setForm((f) => ({ ...f, promoPrice: v }))}
                        onRemove={() => {
                          setPromoOpen(false);
                          setForm((f) => ({ ...f, promoPrice: "" }));
                        }}
                      />
                      {costTotal > 0 && boxSale > 0 && (
                        <ProfitLine profit={previewProfit} margin={margin} />
                      )}
                    </>
                  )}

                  {step === 2 && isMedicine && (
                    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                      <div className="min-w-0">
                        <StepLabel>Dosagem</StepLabel>
                        <CategoryPicker
                          value={form.subcategory}
                          options={subcategoryOptionsFor(form.category)}
                          onChange={(v) => setForm((f) => ({ ...f, subcategory: v }))}
                          placeholder="Ex.: 15 mg"
                        />
                      </div>
                      <div className="min-w-0">
                        <StepLabel>Ampolas por caixa</StepLabel>
                        <NumBox
                          ariaLabel="Ampolas por caixa"
                          prefix=""
                          suffix="ampolas"
                          money={false}
                          integer
                          placeholder="Ex.: 4"
                          value={form.unitsPerBox}
                          onChange={(v) => setForm((f) => ({ ...f, unitsPerBox: v }))}
                        />
                      </div>
                      <div className="min-w-0">
                        <StepLabel>Doses mínimas por ampola</StepLabel>
                        <NumBox
                          ariaLabel="Doses mínimas por ampola"
                          prefix=""
                          suffix="doses"
                          money={false}
                          integer
                          placeholder="Ex.: 4"
                          value={form.dosesPerUnit}
                          onChange={(v) => setForm((f) => ({ ...f, dosesPerUnit: v }))}
                        />
                      </div>
                      <div className="min-w-0">
                        <StepLabel>Intervalo entre doses</StepLabel>
                        <NumBox
                          ariaLabel="Intervalo entre doses em semanas"
                          prefix=""
                          suffix="semana(s)"
                          money={false}
                          integer
                          placeholder="Ex.: 1"
                          value={form.weeksPerDose}
                          onChange={(v) => setForm((f) => ({ ...f, weeksPerDose: v }))}
                        />
                      </div>
                    </div>
                  )}
                  {step === 2 && form.productType === "perfume" && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="min-w-0">
                        <StepLabel>Volume</StepLabel>
                        <CategoryPicker
                          value={form.subcategory}
                          options={subcategoryOptionsFor(form.category)}
                          onChange={(v) => setForm((f) => ({ ...f, subcategory: v }))}
                          placeholder="Ex.: 100 ml"
                        />
                      </div>
                      <SelectBox
                        label="Concentração"
                        value={form.concentration}
                        options={[
                          "Eau de Parfum",
                          "Eau de Toilette",
                          "Parfum",
                          "Extrait de Parfum",
                          "Body splash",
                        ]}
                        onChange={(v) => setForm((f) => ({ ...f, concentration: v }))}
                      />
                      <SelectBox
                        label="Gênero"
                        value={form.gender}
                        options={["Unissex", "Feminino", "Masculino"]}
                        onChange={(v) => setForm((f) => ({ ...f, gender: v }))}
                      />
                      <SelectBox
                        label="Família olfativa"
                        value={form.family}
                        options={[
                          "Amadeirado",
                          "Floral",
                          "Oriental",
                          "Cítrico",
                          "Gourmand",
                          "Aromático",
                          "Fresco",
                        ]}
                        onChange={(v) => setForm((f) => ({ ...f, family: v }))}
                      />
                    </div>
                  )}
                  {step === 2 && form.productType === "other" && (
                    <div className="max-w-md">
                      <StepLabel optional>Versão ou tamanho</StepLabel>
                      <CategoryPicker
                        value={form.subcategory}
                        options={subcategoryOptionsFor(form.category)}
                        onChange={(v) => setForm((f) => ({ ...f, subcategory: v }))}
                        placeholder="Ex.: caixa com 10"
                      />
                    </div>
                  )}

                  {step === 2 && isMedicine && (
                    <div className="space-y-4 border-t border-border pt-4">
                      <div>
                        <StepLabel>Como vende</StepLabel>
                        <IconPick
                          label="Como vende"
                          value={form.hasAmpoule ? "both" : "box"}
                          options={[
                            ["box", "Só a caixa", <Package key="b" className="h-5 w-5" />],
                            ["both", "Caixa e ampola", <TestTube key="a" className="h-5 w-5" />],
                          ]}
                          onChange={(v) => setForm((f) => ({ ...f, hasAmpoule: v === "both" }))}
                        />
                      </div>
                      {form.hasAmpoule && (
                        <>
                          <div className="grid items-start gap-4 sm:grid-cols-2">
                            <div className="min-w-0">
                              <StepLabel>Custo da ampola</StepLabel>
                              <NumBox
                                ariaLabel="Custo da ampola"
                                value={ampCostShown}
                                placeholder="automático"
                                readOnly
                              />
                              <p className="mt-1.5 text-xs text-muted-foreground">
                                {!(units > 0)
                                  ? "Informe as ampolas por caixa acima."
                                  : costTotal > 0
                                    ? `${brl(costTotal)} ÷ ${units} ampolas`
                                    : "Preencha o custo em Preço."}
                              </p>
                            </div>
                            <div className="min-w-0">
                              <StepLabel required>Venda da ampola</StepLabel>
                              <NumBox
                                ariaLabel="Venda da ampola"
                                value={form.ampoulePrice}
                                onChange={(v) => setForm((f) => ({ ...f, ampoulePrice: v }))}
                              />
                            </div>
                          </div>
                          <PromoField
                            open={ampPromoOpen}
                            value={form.ampoulePromoPrice}
                            label="Preço promocional da ampola"
                            onOpen={() => setAmpPromoOpen(true)}
                            onChange={(v) => setForm((f) => ({ ...f, ampoulePromoPrice: v }))}
                            onRemove={() => {
                              setAmpPromoOpen(false);
                              setForm((f) => ({ ...f, ampoulePromoPrice: "" }));
                            }}
                          />
                          {ampSale > 0 && num(ampCostShown) > 0 && (
                            <ProfitLine
                              label="Lucro da ampola"
                              profit={previewAmpouleProfit}
                              margin={ampouleMargin}
                            />
                          )}
                        </>
                      )}
                    </div>
                  )}

                  {step === 3 && (
                    <RichTextEditor
                      value={form.description}
                      onChange={(v) => setForm((f) => ({ ...f, description: v }))}
                      placeholder="Para que serve, como usar e o que vem na caixa."
                    />
                  )}

                  {step === 4 && (
                    <>
                      <div>
                        <StepLabel>Entrega</StepLabel>
                        <IconPick
                          label="Entrega"
                          value={form.stock}
                          options={[
                            ["ready", "Pronta entrega", <Truck key="r" className="h-5 w-5" />],
                            ["preorder", "Por encomenda", <Clock key="p" className="h-5 w-5" />],
                          ]}
                          onChange={(v) => setForm((f) => ({ ...f, stock: v }))}
                        />
                        {editingLive && (
                          <p className="mt-2 flex items-center justify-between gap-2 text-sm text-muted-foreground">
                            Estoque agora
                            <StockPill p={editingLive} />
                          </p>
                        )}
                      </div>
                      <div className="grid gap-2">
                        <ToggleRow
                          label="Visível na loja"
                          hint="Aparece no catálogo e na busca."
                          checked={form.publicVisible}
                          onChange={(v) => setForm((f) => ({ ...f, publicVisible: v }))}
                        />
                        <ToggleRow
                          label="Ativo para compra"
                          hint="Pode ir para o carrinho."
                          checked={form.available}
                          onChange={(v) => setForm((f) => ({ ...f, available: v }))}
                        />
                        <ToggleRow
                          label="Em destaque"
                          hint="Entra na vitrine da página inicial."
                          checked={form.featured}
                          onChange={(v) => setForm((f) => ({ ...f, featured: v }))}
                        />
                      </div>
                      <div>
                        <StepLabel optional>Compre junto</StepLabel>
                        {relatedChosen.length > 0 && (
                          <div className="mb-2 flex flex-wrap gap-2">
                            {relatedChosen.map((p) => (
                              <span
                                key={p.id}
                                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-muted pl-3 pr-1 text-[13px] font-semibold text-foreground"
                              >
                                {p.name}
                                <button
                                  type="button"
                                  aria-label={`Tirar ${p.name}`}
                                  onClick={() =>
                                    setForm((f) => ({
                                      ...f,
                                      relatedProductIds: f.relatedProductIds.filter(
                                        (id) => id !== p.id,
                                      ),
                                    }))
                                  }
                                  className="grid h-7 w-7 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        {form.relatedProductIds.length < 3 && (
                          <div>
                            <div className="relative">
                              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                              <Input
                                value={relatedQuery}
                                onChange={(e) => setRelatedQuery(e.target.value)}
                                placeholder="Buscar produto para sugerir"
                                aria-label="Buscar produto para o compre junto"
                                className="h-11 rounded-xl border-border bg-[#12161b] pl-9"
                              />
                            </div>
                            {relatedTerm && (
                              <div className="mt-1.5 overflow-hidden rounded-xl border border-border bg-popover">
                                {relatedCandidates.length === 0 ? (
                                  <div className="px-3 py-2.5 text-sm text-muted-foreground">
                                    Nenhum produto ativo com esse nome
                                  </div>
                                ) : (
                                  relatedCandidates.map((p) => (
                                    <button
                                      key={p.id}
                                      type="button"
                                      onClick={() => {
                                        setForm((f) => ({
                                          ...f,
                                          relatedProductIds: [...f.relatedProductIds, p.id],
                                        }));
                                        setRelatedQuery("");
                                      }}
                                      className="flex min-h-[44px] w-full items-center justify-between gap-3 border-t border-border/60 px-3 py-2.5 text-left text-sm first:border-t-0 hover:bg-accent"
                                    >
                                      <span className="min-w-0 truncate font-semibold text-foreground">
                                        {p.name}
                                        {!p.publicVisible && (
                                          <span className="ml-1.5 text-[11px] font-semibold text-muted-foreground">
                                            · oculto
                                          </span>
                                        )}
                                      </span>
                                      <span className="num shrink-0 text-muted-foreground">
                                        {brl(effectivePrice(p.price, p.promoPrice))}
                                      </span>
                                    </button>
                                  ))
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <div className="mt-5 flex gap-2">
                  {step > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setStep(step - 1)}
                      className="h-11 rounded-xl border-border bg-transparent px-4 font-bold"
                    >
                      Voltar
                    </Button>
                  )}
                  <Button
                    type="button"
                    disabled={step === lastStep && saving}
                    onClick={() => (step < lastStep ? setStep(step + 1) : void save())}
                    className="h-11 flex-1 rounded-xl font-bold"
                  >
                    {step < lastStep ? "Continuar" : saving ? "Salvando..." : "Salvar produto"}
                  </Button>
                </div>
              </section>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={!!toDelete} onOpenChange={(o) => !o && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>
              Essa ação não pode ser desfeita e removerá o produto do catálogo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-md bg-accent border-border text-muted-foreground hover:bg-accent/80 hover:text-foreground">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="bg-destructive hover:bg-destructive/90 rounded-md text-white font-bold border-none"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
