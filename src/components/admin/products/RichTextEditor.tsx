import { useEffect, useRef, useState } from "react";
import { Bold, Code, Italic, List, ListOrdered, Quote, Strikethrough } from "lucide-react";
import { htmlToRich, richToHtml } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

type Cmd =
  | "bold"
  | "italic"
  | "strikeThrough"
  | "code"
  | "insertOrderedList"
  | "insertUnorderedList"
  | "quote";

const TOOLS: ({ cmd: Cmd; label: string; Icon: typeof Bold } | "|")[] = [
  { cmd: "bold", label: "Negrito (Ctrl+B)", Icon: Bold },
  { cmd: "italic", label: "Itálico (Ctrl+I)", Icon: Italic },
  { cmd: "strikeThrough", label: "Tachado", Icon: Strikethrough },
  { cmd: "code", label: "Código", Icon: Code },
  "|",
  { cmd: "insertOrderedList", label: "Lista numerada", Icon: ListOrdered },
  { cmd: "insertUnorderedList", label: "Lista com marcadores", Icon: List },
  { cmd: "quote", label: "Citar", Icon: Quote },
];

/**
 * Descrição com barra de formatação. Guarda texto com marcação simples (ver lib/rich-text),
 * então o que foi escrito antes continua funcionando.
 */
export function RichTextEditor({
  value,
  onChange,
  maxLength = 5000,
  placeholder,
}: {
  value: string;
  onChange: (v: string) => void;
  maxLength?: number;
  placeholder?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const last = useRef<string | null>(null);
  const [active, setActive] = useState<Partial<Record<Cmd, boolean>>>({});

  // Só redesenha quando o valor vem de fora (abrir outro produto), não a cada tecla.
  useEffect(() => {
    if (!ref.current || value === last.current) return;
    ref.current.innerHTML = richToHtml(value);
    last.current = value;
  }, [value]);

  const inTag = (tag: string) => {
    let n: Node | null = window.getSelection()?.anchorNode ?? null;
    while (n && n !== ref.current) {
      if (n.nodeName === tag) return n as HTMLElement;
      n = n.parentNode;
    }
    return null;
  };

  const refreshActive = () => {
    const sel = window.getSelection();
    if (!ref.current || !sel?.anchorNode || !ref.current.contains(sel.anchorNode)) return;
    setActive({
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      strikeThrough: document.queryCommandState("strikeThrough"),
      insertOrderedList: document.queryCommandState("insertOrderedList"),
      insertUnorderedList: document.queryCommandState("insertUnorderedList"),
      code: !!inTag("CODE"),
      quote: !!inTag("BLOCKQUOTE"),
    });
  };

  useEffect(() => {
    document.addEventListener("selectionchange", refreshActive);
    return () => document.removeEventListener("selectionchange", refreshActive);
  });

  const emit = () => {
    if (!ref.current) return;
    let md = htmlToRich(ref.current);
    if (md.length > maxLength) md = md.slice(0, maxLength);
    last.current = md;
    onChange(md);
  };

  const run = (cmd: Cmd) => {
    ref.current?.focus();
    if (cmd === "code") {
      const cur = inTag("CODE");
      if (cur) cur.replaceWith(...Array.from(cur.childNodes));
      else {
        const sel = window.getSelection();
        if (!sel?.rangeCount) return;
        const r = sel.getRangeAt(0);
        const code = document.createElement("code");
        code.textContent = r.toString() || "código";
        r.deleteContents();
        r.insertNode(code);
        sel.removeAllRanges();
        const nr = document.createRange();
        nr.selectNodeContents(code);
        sel.addRange(nr);
      }
    } else if (cmd === "quote") {
      document.execCommand("formatBlock", false, inTag("BLOCKQUOTE") ? "div" : "blockquote");
    } else {
      document.execCommand(cmd, false);
    }
    emit();
    refreshActive();
  };

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-muted/30 focus-within:border-primary focus-within:ring-[3px] focus-within:ring-primary/20">
      <div
        role="toolbar"
        aria-label="Formatação"
        onMouseDown={(e) => e.preventDefault()}
        className="flex flex-wrap items-center gap-0.5 border-b border-border bg-[#182027] p-1.5"
      >
        {TOOLS.map((t, i) =>
          t === "|" ? (
            <span key={i} className="mx-1.5 h-5 w-px bg-border" />
          ) : (
            <button
              key={t.cmd}
              type="button"
              title={t.label}
              aria-label={t.label}
              aria-pressed={!!active[t.cmd]}
              onClick={() => run(t.cmd)}
              className={cn(
                "tap grid h-9 w-9 place-items-center rounded-lg text-muted-foreground transition hover:bg-accent hover:text-foreground",
                active[t.cmd] &&
                  "bg-primary/15 text-primary hover:bg-primary/15 hover:text-primary",
              )}
            >
              <t.Icon className="h-4 w-4" strokeWidth={2.2} />
            </button>
          ),
        )}
      </div>
      <div className="relative">
        {!value.trim() && (
          <span className="pointer-events-none absolute left-3.5 top-3 text-sm text-muted-foreground/70">
            {placeholder}
          </span>
        )}
        <div
          ref={ref}
          role="textbox"
          aria-multiline="true"
          aria-label="Descrição"
          contentEditable
          suppressContentEditableWarning
          onInput={emit}
          onPaste={(e) => {
            // cola só o texto, sem trazer cores e fontes de outro site
            e.preventDefault();
            document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
          }}
          className={cn(
            "min-h-[180px] max-h-[440px] overflow-y-auto px-3.5 py-3 text-[14.5px] leading-relaxed text-foreground outline-none",
            "[&_ul]:my-1.5 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-1.5 [&_ol]:list-decimal [&_ol]:pl-6",
            "[&_blockquote]:my-2 [&_blockquote]:rounded-r-lg [&_blockquote]:border-l-[3px] [&_blockquote]:border-border [&_blockquote]:bg-[#182027] [&_blockquote]:px-3.5 [&_blockquote]:py-1.5",
            "[&_code]:rounded-md [&_code]:border [&_code]:border-border [&_code]:bg-secondary [&_code]:px-1.5 [&_code]:font-mono [&_code]:text-[13px]",
          )}
        />
      </div>
      <p className="border-t border-border px-3.5 py-1.5 text-right text-xs tabular-nums text-muted-foreground">
        {value.length.toLocaleString("pt-BR")} / {maxLength.toLocaleString("pt-BR")}
      </p>
    </div>
  );
}
