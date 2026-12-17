import { Fragment, type ReactNode } from "react";
import { parseRich, type Inline } from "@/lib/rich-text";
import { cn } from "@/lib/utils";

function renderInline(xs: Inline[]): ReactNode {
  return xs.map((x, i) => {
    if (x.t === "text") return <Fragment key={i}>{x.v}</Fragment>;
    if (x.t === "code")
      return (
        <code
          key={i}
          className="rounded-md bg-secondary px-1.5 py-0.5 font-mono text-[0.88em] text-foreground"
        >
          {x.v}
        </code>
      );
    if (x.t === "b")
      return (
        <strong key={i} className="font-bold text-foreground">
          {renderInline(x.c)}
        </strong>
      );
    if (x.t === "i") return <em key={i}>{renderInline(x.c)}</em>;
    return <s key={i}>{renderInline(x.c)}</s>;
  });
}

const lines = (ls: Inline[][]) =>
  ls.map((l, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      {renderInline(l)}
    </Fragment>
  ));

/** Mostra a descrição com a formatação do cadastro (negrito, listas, citação...). */
export function RichText({ text, className }: { text: string; className?: string }) {
  const blocks = parseRich(text);
  return (
    <div className={cn("space-y-2.5", className)}>
      {blocks.map((b, i) => {
        if (b.t === "gap") return null;
        if (b.t === "p") return <p key={i}>{lines(b.lines)}</p>;
        if (b.t === "quote")
          return (
            <blockquote key={i} className="border-l-[3px] border-border pl-3.5 italic">
              {lines(b.lines)}
            </blockquote>
          );
        const List = b.t === "ul" ? "ul" : "ol";
        return (
          <List
            key={i}
            className={cn("space-y-1 pl-5", b.t === "ul" ? "list-disc" : "list-decimal")}
          >
            {b.items.map((it, k) => (
              <li key={k}>{renderInline(it)}</li>
            ))}
          </List>
        );
      })}
    </div>
  );
}
