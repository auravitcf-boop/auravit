/**
 * Descrição com formatação simples, guardada como texto (estilo Markdown curto):
 * **negrito**, _itálico_, ~~tachado~~, `código`, "- " lista, "1. " lista numerada e "> " citação.
 * Texto sem marcação continua aparecendo como antes (cada linha numa linha).
 */

export type Inline =
  | { t: "text"; v: string }
  | { t: "code"; v: string }
  | { t: "b" | "i" | "s"; c: Inline[] };

export type Block =
  | { t: "p"; lines: Inline[][] }
  | { t: "ul" | "ol"; items: Inline[][] }
  | { t: "quote"; lines: Inline[][] }
  | { t: "gap" };

const INLINE = /`([^`\n]+)`|\*\*(.+?)\*\*|~~(.+?)~~|(?<![\p{L}\p{N}_])_(.+?)_(?![\p{L}\p{N}_])/u;

export function parseInline(s: string): Inline[] {
  const out: Inline[] = [];
  let rest = s;
  while (rest) {
    const m = INLINE.exec(rest);
    if (!m) {
      out.push({ t: "text", v: rest });
      break;
    }
    if (m.index > 0) out.push({ t: "text", v: rest.slice(0, m.index) });
    if (m[1] !== undefined) out.push({ t: "code", v: m[1] });
    else if (m[2] !== undefined) out.push({ t: "b", c: parseInline(m[2]) });
    else if (m[3] !== undefined) out.push({ t: "s", c: parseInline(m[3]) });
    else out.push({ t: "i", c: parseInline(m[4]) });
    rest = rest.slice(m.index + m[0].length);
  }
  return out;
}

const UL = /^\s*[-*•]\s+/;
const OL = /^\s*\d+[.)]\s+/;
const QT = /^\s*>\s?/;

export function parseRich(text: string): Block[] {
  const lines = (text ?? "").replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  for (const raw of lines) {
    const last = blocks[blocks.length - 1];
    if (!raw.trim()) {
      if (blocks.length && last?.t !== "gap") blocks.push({ t: "gap" });
      continue;
    }
    if (UL.test(raw) || OL.test(raw)) {
      const t = UL.test(raw) ? "ul" : "ol";
      const item = parseInline(raw.replace(t === "ul" ? UL : OL, ""));
      if (last?.t === t) last.items.push(item);
      else blocks.push({ t, items: [item] });
      continue;
    }
    if (QT.test(raw)) {
      const line = parseInline(raw.replace(QT, ""));
      if (last?.t === "quote") last.lines.push(line);
      else blocks.push({ t: "quote", lines: [line] });
      continue;
    }
    const line = parseInline(raw);
    if (last?.t === "p") last.lines.push(line);
    else blocks.push({ t: "p", lines: [line] });
  }
  if (blocks[blocks.length - 1]?.t === "gap") blocks.pop();
  return blocks;
}

/** Texto limpo, sem marcações (para busca, resumo e meta description). */
export function plainText(text: string): string {
  const flat = (xs: Inline[]): string =>
    xs.map((x) => (x.t === "text" || x.t === "code" ? x.v : flat(x.c))).join("");
  return parseRich(text)
    .map((b) =>
      b.t === "gap"
        ? ""
        : b.t === "p" || b.t === "quote"
          ? b.lines.map(flat).join(" ")
          : b.items.map(flat).join(" · "),
    )
    .filter(Boolean)
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------- editor (HTML de um campo editável ⇄ texto) ----------

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function inlineHtml(xs: Inline[]): string {
  return xs
    .map((x) =>
      x.t === "text"
        ? esc(x.v)
        : x.t === "code"
          ? `<code>${esc(x.v)}</code>`
          : `<${x.t}>${inlineHtml(x.c)}</${x.t}>`,
    )
    .join("");
}

export function richToHtml(text: string): string {
  return parseRich(text)
    .map((b) => {
      if (b.t === "gap") return "<div><br></div>";
      if (b.t === "p") return b.lines.map((l) => `<div>${inlineHtml(l) || "<br>"}</div>`).join("");
      if (b.t === "quote")
        return `<blockquote>${b.lines.map((l) => `<div>${inlineHtml(l) || "<br>"}</div>`).join("")}</blockquote>`;
      return `<${b.t}>${b.items.map((i) => `<li>${inlineHtml(i) || "<br>"}</li>`).join("")}</${b.t}>`;
    })
    .join("");
}

/** Põe os espaços das pontas para fora da marcação: "** a **" vira " **a** ". */
function wrap(mark: string, inner: string) {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner)!;
  return m[2] ? `${m[1]}${mark}${m[2]}${mark}${m[3]}` : inner;
}

function inlineMd(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return (node.textContent ?? "").replace(/\u00a0/g, " ");
  if (!(node instanceof HTMLElement)) return "";
  const kids = () => Array.from(node.childNodes).map(inlineMd).join("");
  switch (node.tagName) {
    case "BR":
      return "\n";
    case "B":
    case "STRONG":
      return wrap("**", kids());
    case "I":
    case "EM":
      return wrap("_", kids());
    case "S":
    case "STRIKE":
    case "DEL":
      return wrap("~~", kids());
    case "CODE":
      return node.textContent ? `\`${node.textContent.replace(/`/g, "'")}\`` : "";
    case "SPAN": {
      const st = node.style;
      let s = kids();
      if (st.fontWeight === "bold" || Number(st.fontWeight) >= 600) s = wrap("**", s);
      if (st.fontStyle === "italic") s = wrap("_", s);
      if (
        st.textDecorationLine?.includes("line-through") ||
        st.textDecoration?.includes("line-through")
      )
        s = wrap("~~", s);
      return s;
    }
    default:
      return kids();
  }
}

const BLOCK_TAGS = new Set(["DIV", "P", "UL", "OL", "BLOCKQUOTE", "H1", "H2", "H3", "H4", "LI"]);

function blockLines(el: Node, prefix: (i: number) => string, out: string[]) {
  let buf = "";
  let n = 0;
  const flush = () => {
    // um <br> no fim da linha é só o jeito do navegador manter a linha aberta
    const b = buf.replace(/\n$/, "");
    if (b) for (const l of b.split("\n")) out.push(prefix(n++) + l);
    buf = "";
  };
  for (const child of Array.from(el.childNodes)) {
    if (child instanceof HTMLElement && BLOCK_TAGS.has(child.tagName)) {
      flush();
      if (child.tagName === "UL" || child.tagName === "OL") {
        let k = 0;
        for (const li of Array.from(child.children)) {
          const text = inlineMd(li).replace(/\n+$/, "").replace(/\n/g, " ");
          out.push(child.tagName === "UL" ? `- ${text}` : `${++k}. ${text}`);
        }
      } else if (child.tagName === "BLOCKQUOTE") {
        const inner: string[] = [];
        blockLines(child, () => "", inner);
        for (const l of inner) out.push(`> ${l}`);
      } else {
        const inner: string[] = [];
        blockLines(child, () => "", inner);
        if (!inner.length) out.push("");
        for (const l of inner) out.push(prefix(n++) + l);
      }
    } else {
      buf += inlineMd(child);
    }
  }
  flush();
}

export function htmlToRich(root: HTMLElement): string {
  const out: string[] = [];
  blockLines(root, () => "", out);
  return out
    .join("\n")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
