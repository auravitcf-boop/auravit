import { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  LayoutGrid,
  List,
  Loader2,
  Pencil,
  RectangleVertical,
  Smartphone,
  Square,
} from "lucide-react";
import { toast } from "sonner";

import { useCatalogCategories, useProducts } from "@/hooks/useDb";
import { desenharArte, type EstiloArte, type OpcoesArte, type ProdutoArte } from "@/lib/artes";
import { cn } from "@/lib/utils";
import { effectivePrice, type Product } from "@/types";

/** Fotos sem fundo, pelo nome do arquivo da foto no cadastro: foto nova no produto deixa de usar o recorte antigo. */
const RECORTES: Record<string, { img: string; cor: string; foto?: boolean }> = {
  "17a13c01-d826-4746-ac08-e482c4091a5f": { img: "tg-15", cor: "#6d6712" },
  "ad3e0877-f138-4ffc-9f1b-74070c74c7c2": { img: "tg-12-5", cor: "#1d4c9c" },
  "7dfb6b7c-e568-4baf-90a6-ac0e1cf95ada": { img: "tirzec", cor: "#9a7410" },
  "71886dd9-d446-489b-9d73-ba56f10f82cc": { img: "gluconex", cor: "#17326f" },
  "2c0417edf6f522d87866ba03047163b0260eb94c": { img: "lipoless", cor: "#1f2f9e" },
  c61b97742aea0117e2655417dd6e66fa6754ebad: { img: "tirzedral", cor: "#9c1418" },
  "c53f6c67-3608-4c48-b5f0-d7ac2fac6a4c": { img: "lipoland", cor: "#8a1c56" },
  "ad7a854a-978a-45e6-a0ea-3db604566bcd": { img: "sabah-sugar", cor: "#a04f66" },
  "0749953a-7ccd-4565-9414-5a0c18d1422a": { img: "sabah-delilah", cor: "#54277f" },
  "9aad6a39-5d95-4e9a-949c-2d0d6dfdab64": { img: "sabah", cor: "#661230" },
  "89704da9-7578-498d-b74f-c522aab11d5d": { img: "yara-candy", cor: "#c02a60" },
  "2a751d26-8aaa-4997-a723-028d99ce4458": { img: "maleka", cor: "#63298a" },
  // Site de origem não deixa salvar a foto; cópia local, com fundo.
  "ATACADO-USA-RETATRUTIDE": { img: "retatrutide", cor: "#0870c9", foto: true },
};

const ESTILOS: { id: EstiloArte; nome: string; cor: string }[] = [
  { id: 1, nome: "Cenário premium", cor: "linear-gradient(135deg,#0a2a66 50%,#a0651f 50%)" },
  { id: 2, nome: "Azul da loja", cor: "#1c80d8" },
  { id: 5, nome: "Arco", cor: "#efe6d6" },
];
const FORMATOS = [
  { altura: 1350, nome: "Feed", icon: RectangleVertical },
  { altura: 1080, nome: "Quadrado", icon: Square },
  { altura: 1920, nome: "Story", icon: Smartphone },
];
const MAX_CATALOGO = 12;

const brl = (v: number) =>
  v.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lerPreco = (t: string) => parseFloat(t.trim().replace(/\./g, "").replace(",", ".")) || 0;
const arquivo = (t: string) =>
  t
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Nome curto para a arte: sem a marca na frente e sem o texto entre parênteses. */
function nomeCurto(p: Product) {
  const semParenteses = p.name
    .replace(/\s*\([^)]*\)/g, "")
    .replace(/\s+-\s+/g, " ")
    .trim();
  const marca = (p.brand ?? "").trim();
  const semMarca =
    marca && semParenteses.toLowerCase().startsWith(marca.toLowerCase() + " ")
      ? semParenteses.slice(marca.length).trim()
      : semParenteses;
  return semMarca || p.name;
}

function paraArte(p: Product, categoria: string): ProdutoArte {
  const chave =
    (p.image ?? "")
      .split("?")[0]
      .split("/")
      .pop()
      ?.replace(/\.\w+$/, "") ?? "";
  const r = RECORTES[chave];
  const perfume = p.productType === "perfume";
  const cobrado = effectivePrice(p.price, p.promoPrice);
  const caixas = p.unitsPerBox ?? 0;
  return {
    nome: nomeCurto(p),
    linha: [perfume ? "Perfume" : categoria, p.brand].filter(Boolean).join(" · "),
    marca: p.brand ?? "",
    cheio: p.price,
    promo: cobrado < p.price ? cobrado : 0,
    cor: r?.cor ?? "#0870c9",
    img: r ? `/artes/${r.img}.webp` : p.image,
    recorte: !!r && !r.foto,
    tag: perfume ? p.subcategory : caixas > 1 ? `Caixa com ${caixas} ampolas` : "",
    perfume,
  };
}

const botao = "grid h-11 w-11 shrink-0 place-items-center rounded-xl transition-colors";

export function ArtsTab() {
  const { data: products = [], isLoading } = useProducts();
  const { data: categorias = [] } = useCatalogCategories();
  const [marcados, setMarcados] = useState<string[]>([]);
  const [estilo, setEstilo] = useState<EstiloArte>(1);
  const [altura, setAltura] = useState(1350);
  const [layout, setLayout] = useState<"grade" | "lista">("grade");
  const [editando, setEditando] = useState(false);
  const [texto, setTexto] = useState<{ nome?: string; preco?: string }>({});
  const [desenhando, setDesenhando] = useState(true);
  const [erro, setErro] = useState("");
  const canvas = useRef<HTMLCanvasElement>(null);
  const faixa = useRef<HTMLDivElement>(null);

  const lista = useMemo(() => products.filter((p) => p.publicVisible && p.image), [products]);
  const sel = useMemo(() => {
    const achados = marcados
      .map((id) => lista.find((p) => p.id === id))
      .filter((p): p is Product => !!p);
    return achados.length ? achados : lista.slice(0, 1);
  }, [marcados, lista]);
  const catalogo = sel.length > 1;

  const opcoes = useMemo<OpcoesArte | null>(() => {
    if (!sel.length) return null;
    const nomeCat = (p: Product) =>
      categorias.find((c) => c.id === p.categoryId)?.name || p.category;
    const produtos = sel.map((p) => paraArte(p, nomeCat(p)));
    const unico = (l: string[]) => (new Set(l).size === 1 ? l[0] : "");
    const titulo =
      unico(sel.map(nomeCat)) || unico(sel.map((p) => p.category)) || "Destaques da loja";
    if (produtos.length === 1) {
      const p = produtos[0];
      if (texto.nome?.trim()) p.nome = texto.nome.trim();
      const v = texto.preco != null ? lerPreco(texto.preco) : 0;
      if (v > 0) {
        const cheio = Math.max(p.cheio, v);
        p.promo = p.promo && v < cheio ? v : 0;
        p.cheio = p.promo ? cheio : v;
      }
    }
    return {
      estilo,
      altura,
      layout,
      produtos,
      titulo: (produtos.length > 1 && texto.nome?.trim()) || titulo,
      sub: unico(produtos.map((p) => p.tag)),
    };
  }, [sel, categorias, estilo, altura, layout, texto]);

  useEffect(() => {
    if (!opcoes) return;
    let atual = true;
    setDesenhando(true);
    const t = document.createElement("canvas");
    desenharArte(t, opcoes)
      .then(() => {
        const alvo = canvas.current;
        if (!atual || !alvo) return;
        alvo.width = t.width;
        alvo.height = t.height;
        alvo.getContext("2d")?.drawImage(t, 0, 0);
        setErro("");
        setDesenhando(false);
      })
      .catch((e: Error) => {
        if (!atual) return;
        setErro(e.message);
        setDesenhando(false);
      });
    return () => {
      atual = false;
    };
  }, [opcoes]);

  // A roda do mouse anda pela faixa de produtos.
  const temLista = lista.length > 0;
  useEffect(() => {
    const el = faixa.current;
    if (!el) return;
    const roda = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || el.scrollWidth <= el.clientWidth) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener("wheel", roda, { passive: false });
    return () => el.removeEventListener("wheel", roda);
  }, [temLista]);

  const marcar = (id: string) => {
    const ids = sel.map((p) => p.id);
    if (ids.includes(id)) {
      if (ids.length === 1) return;
      setMarcados(ids.filter((v) => v !== id));
    } else {
      if (ids.length >= MAX_CATALOGO) {
        toast.info(`O catálogo aceita até ${MAX_CATALOGO} produtos.`);
        return;
      }
      setMarcados([...ids, id]);
    }
    setTexto({});
  };

  const baixar = () => {
    if (!opcoes || !canvas.current) return;
    const nome = `auravit-${arquivo(catalogo ? `catalogo ${opcoes.titulo}` : opcoes.produtos[0].nome)}.png`;
    canvas.current.toBlob((blob) => {
      if (!blob) {
        toast.error("Não foi possível salvar a imagem. Tente de novo.");
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = nome;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }, "image/png");
  };

  if (!lista.length || !opcoes)
    return (
      <div className="grid min-h-[60vh] place-items-center text-sm text-muted-foreground">
        {isLoading ? (
          <Loader2 className="h-6 w-6 animate-spin" />
        ) : (
          "Nenhum produto visível na loja."
        )}
      </div>
    );

  const campo =
    "h-11 min-w-0 rounded-xl border border-border bg-background px-3 text-base font-semibold text-foreground outline-none focus-visible:border-primary sm:text-sm";
  const unicoProduto = opcoes.produtos[0];

  return (
    <div className="fixed inset-x-0 bottom-[86px] top-0 flex flex-col items-center gap-3 px-3 pt-3 md:bottom-0 md:left-[92px] md:gap-4 md:p-6">
      <h1 className="sr-only">Criar artes</h1>

      <div className="relative min-h-0 w-full flex-1">
        <canvas
          ref={canvas}
          width={1080}
          height={altura}
          role="img"
          aria-label={catalogo ? `Catálogo ${opcoes.titulo}` : `Arte de ${unicoProduto.nome}`}
          className={cn(
            "absolute inset-0 m-auto h-auto max-h-full w-auto max-w-full rounded-2xl transition-opacity",
            erro ? "opacity-0" : desenhando && "opacity-70",
          )}
        />
        {erro && (
          <p
            role="alert"
            className="absolute inset-0 m-auto h-fit max-w-sm text-center text-sm text-muted-foreground"
          >
            {erro}
          </p>
        )}
      </div>

      <div className="grid w-full min-w-0 max-w-[720px] shrink-0 grid-cols-1 gap-1.5 rounded-[20px] border border-border bg-card p-2">
        <div
          ref={faixa}
          role="group"
          aria-label="Produtos"
          className="flex min-w-0 gap-2 overflow-x-auto p-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {lista.map((p) => {
            const ativo = sel.includes(p);
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => marcar(p.id)}
                aria-pressed={ativo}
                aria-label={p.name}
                title={p.name}
                className={cn(
                  "h-14 w-14 shrink-0 rounded-[14px] border-2 p-0.5 transition-opacity",
                  ativo ? "border-primary" : "border-transparent opacity-55 hover:opacity-100",
                )}
              >
                <img
                  src={p.image}
                  alt=""
                  loading="lazy"
                  className="h-full w-full rounded-[10px] bg-white object-contain"
                />
              </button>
            );
          })}
        </div>

        {editando && (
          <div className="flex gap-2 px-1">
            <input
              aria-label={catalogo ? "Título do catálogo" : "Nome na arte"}
              className={cn(campo, "flex-1")}
              value={texto.nome ?? (catalogo ? opcoes.titulo : unicoProduto.nome)}
              onChange={(e) => setTexto((t) => ({ ...t, nome: e.target.value }))}
            />
            {!catalogo && (
              <input
                aria-label="Preço no Pix"
                inputMode="decimal"
                className={cn(campo, "w-28")}
                value={texto.preco ?? brl(unicoProduto.promo || unicoProduto.cheio)}
                onChange={(e) => setTexto((t) => ({ ...t, preco: e.target.value }))}
              />
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5">
          <div role="group" aria-label="Estilo" className="flex gap-1">
            {ESTILOS.map((e) => (
              <button
                key={e.id}
                type="button"
                onClick={() => setEstilo(e.id)}
                aria-pressed={estilo === e.id}
                aria-label={e.nome}
                title={e.nome}
                className={cn(botao, estilo === e.id ? "bg-accent" : "hover:bg-accent/60")}
              >
                <span className="h-[22px] w-[22px] rounded-full" style={{ background: e.cor }} />
              </button>
            ))}
          </div>
          <div role="group" aria-label="Formato" className="flex gap-1">
            {FORMATOS.map((f) => (
              <button
                key={f.altura}
                type="button"
                onClick={() => setAltura(f.altura)}
                aria-pressed={altura === f.altura}
                aria-label={f.nome}
                title={f.nome}
                className={cn(
                  botao,
                  altura === f.altura
                    ? "bg-accent text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <f.icon className="h-[18px] w-[18px]" />
              </button>
            ))}
          </div>
          <div className="flex w-full gap-1 px-1 sm:w-auto sm:px-0">
            {catalogo && (
              <button
                type="button"
                onClick={() => setLayout(layout === "grade" ? "lista" : "grade")}
                aria-label={layout === "grade" ? "Mudar para lista" : "Mudar para grade"}
                title={layout === "grade" ? "Mudar para lista" : "Mudar para grade"}
                className={cn(botao, "text-muted-foreground hover:text-foreground")}
              >
                {layout === "grade" ? (
                  <List className="h-[18px] w-[18px]" />
                ) : (
                  <LayoutGrid className="h-[18px] w-[18px]" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => setEditando(!editando)}
              aria-pressed={editando}
              aria-label={catalogo ? "Editar título" : "Editar nome e preço"}
              title={catalogo ? "Editar título" : "Editar nome e preço"}
              className={cn(
                botao,
                editando
                  ? "bg-accent text-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Pencil className="h-[18px] w-[18px]" />
            </button>
            <button
              type="button"
              onClick={baixar}
              disabled={desenhando || !!erro}
              aria-label="Baixar imagem"
              title="Baixar imagem"
              className="grid h-11 flex-1 place-items-center rounded-xl bg-primary text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50 sm:w-11 sm:flex-none"
            >
              <Download className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
