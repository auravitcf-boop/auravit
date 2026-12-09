export const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function maskPhone(v: string) {
  let d = v.replace(/\D/g, "");
  // Remove o código do país (55) quando vem junto: 55 + DDD + número.
  if ((d.length === 12 || d.length === 13) && d.startsWith("55")) d = d.slice(2);
  d = d.slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export const digitsOnly = (v: string) => v.replace(/\D/g, "");

/**
 * Normaliza um telefone brasileiro para o formato aceito pelo wa.me:
 * apenas dígitos, com DDI 55, sem zeros à esquerda, sem espaços ou símbolos.
 * Retorna null quando o número é inválido (menos de 10 dígitos nacionais).
 */
export function waNumber(phone: string | null | undefined): string | null {
  if (!phone) return null;
  let d = phone.replace(/\D/g, "");
  // Remove zeros à esquerda (ex.: 011 98888-7777, 0055...)
  d = d.replace(/^0+/, "");
  // Se já vem com DDI 55, isola o número nacional
  let national = d.startsWith("55") ? d.slice(2) : d;
  // Alguns cadastros podem ter zero interno após o 55 (ex.: 55011...)
  national = national.replace(/^0+/, "");
  if (national.length < 10 || national.length > 11) return null;
  return `55${national}`;
}

/** Monta um link wa.me válido, com mensagem opcional. Retorna null se inválido. */
export function waLink(phone: string | null | undefined, message?: string): string | null {
  const n = waNumber(phone);
  if (!n) return null;
  return `https://wa.me/${n}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

export function formatDate(ts: number) {
  return new Date(ts).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** "novembro de 2026" -> "Novembro 2026" (sem o "de" e com a primeira letra maiúscula). */
export function monthYearLabel(d: Date): string {
  const s = d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }).replace(/\s+de\s+/i, " ");
  return s.charAt(0).toLocaleUpperCase("pt-BR") + s.slice(1);
}

export function maskCEP(v: string) {
  const d = digitsOnly(v).slice(0, 8);
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
}

export function maskCPF(v: string) {
  const d = digitsOnly(v).slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

/** Validação de CPF (dígitos verificadores). */
export function isValidCPF(v: string) {
  const d = digitsOnly(v);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const calc = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

/** Normaliza texto para comparação: sem acentos, minúsculo e sem espaços extras. */
export function normalizeText(v: string | null | undefined): string {
  return (v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/\s+/g, " ");
}

const NAME_PARTICLES = new Set(["da", "de", "do", "das", "dos", "e"]);
/** Nome compacto para listas; não altera o nome completo do cadastro. */
export function shortPersonName(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).join(" ");
}

/** "ana FREITAS da silva" -> "Ana Freitas da Silva" */
export function formatPersonName(name: string): string {
  return (name || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleLowerCase("pt-BR")
    .split(" ")
    .map((w, i) => (i > 0 && NAME_PARTICLES.has(w) ? w : w.charAt(0).toLocaleUpperCase("pt-BR") + w.slice(1)))
    .join(" ");
}

/** Código oficial do pedido, ex.: #AV876C6B. */
export const orderCode = (o: { id: string }) => `#AV${o.id.slice(0, 6).toUpperCase()}`;

/** Imagens das prévias de link (WhatsApp etc.), servidas por /api/public/client-error?img=… */
export type PreviewImage = "pedido" | "rastreio" | "pontos" | "entregador" | "loja" | "conta";

/** Tags da imagem grande da prévia do link (cartão azul Auravit, 1200×630). */
export function previewImageMeta(kind: PreviewImage) {
  const url = `https://auravit.site/api/public/client-error?img=${kind}`;
  return [
    { property: "og:image", content: url },
    { property: "og:image:type", content: "image/jpeg" },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "630" },
    { property: "og:image:alt", content: "Auravit" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: url },
  ];
}

/** Código do pedido para o título da prévia (sem o #). Aceita só letras e números. */
export const previewOrderCode = (code: string | null | undefined) =>
  String(code ?? "")
    .replace(/[^0-9a-z]/gi, "")
    .toUpperCase()
    .slice(0, 12);

/** Cabeçalho do link do pedido (/pedido/<token> e /p/<código>): título com o número do pedido. */
export function orderLinkHead(
  order:
    | { id: string; origin?: string | null; paymentMethod?: string | null; allowPayOnDelivery?: boolean }
    | null
    | undefined,
) {
  // Link só do Pix (pedido do admin): sem prévia no WhatsApp (sem imagem, título nem texto).
  if (order && order.origin !== "link" && order.paymentMethod === "pix" && !order.allowPayOnDelivery) {
    return {
      meta: [
        { title: "Auravit" },
        { property: "og:title", content: "" },
        { property: "og:description", content: "" },
        { property: "og:image", content: "" },
        { name: "twitter:card", content: "summary" },
        { name: "robots", content: "noindex, nofollow" },
      ],
    };
  }
  const code = order?.id ? previewOrderCode(orderCode(order)) : "";
  const title = code ? `Pedido ${code} · Auravit` : "Seu pedido · Auravit";
  const description = "Seus dados já estão preenchidos. Confira o endereço e escolha o pagamento.";
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      ...previewImageMeta("pedido"),
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
      { name: "robots", content: "noindex, nofollow" },
    ],
  };
}

/** Nome exibido do pedido: nome do cliente ou "Aguardando cliente" (pedido por link ainda não preenchido). */
export function orderDisplayName(o: { id: string; clientName?: string | null }): string {
  const n = (o.clientName ?? "").trim();
  return n || "Aguardando cliente";
}

/**
 * Endereço de entrega completo em uma linha, pronto para colar no WhatsApp.
 * Ex.: "Rod. Amaral Peixoto, 6701 · Samburá, Cabo Frio - RJ · CEP 28922-100".
 * Retorna null quando o pedido não tem endereço informado.
 */
export function fullDeliveryAddress(o: {
  deliveryStreet?: string;
  deliveryNumber?: string;
  deliveryComplement?: string;
  deliveryNeighborhood?: string;
  deliveryCity?: string;
  deliveryState?: string;
  deliveryCep?: string;
  deliveryReference?: string;
}): string | null {
  const t = (v?: string) => (v ?? "").trim();
  const street = [t(o.deliveryStreet), t(o.deliveryNumber)].filter(Boolean).join(", ");
  const streetLine = street && t(o.deliveryComplement) ? `${street} · ${t(o.deliveryComplement)}` : street;
  const cityLine = [t(o.deliveryCity), t(o.deliveryState)].filter(Boolean).join(" - ");
  const regionLine = [t(o.deliveryNeighborhood), cityLine].filter(Boolean).join(", ");
  const extras = [
    t(o.deliveryCep) ? `CEP ${t(o.deliveryCep)}` : "",
    t(o.deliveryReference) ? `Ref.: ${t(o.deliveryReference)}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
  const parts = [streetLine, regionLine, extras].filter(Boolean);
  return parts.length ? parts.join(" · ") : null;
}
