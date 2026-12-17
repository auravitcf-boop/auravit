import { useRef, useState } from "react";

function moveTo(list: string[], id: string, to: number): string[] | null {
  const from = list.indexOf(id);
  if (from < 0 || to < 0 || to >= list.length || from === to) return null;
  const next = [...list];
  next.splice(from, 1);
  next.splice(to, 0, id);
  return next;
}

/**
 * Arrastar para ordenar uma lista, pela alça (mouse e dedo) ou pelas setas ↑ ↓ com a alça focada.
 * Enquanto arrasta, a ordem fica num rascunho local; ao soltar, `onCommit` recebe a nova ordem.
 * Quem chama atualiza os dados na hora (otimista), para a lista não piscar de volta.
 */
export function useDragOrder(ids: string[], onCommit: (next: string[]) => void) {
  const [draft, setDraft] = useState<string[] | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const rows = useRef(new Map<string, HTMLElement>());

  const finish = () => {
    if (draft && draft.join() !== ids.join()) onCommit(draft);
    setDraft(null);
    setDragId(null);
  };

  const rowRef = (id: string) => (el: HTMLElement | null) => {
    if (el) rows.current.set(id, el);
    else rows.current.delete(id);
  };

  const gripProps = (id: string) => ({
    onPointerDown: (e: React.PointerEvent<HTMLElement>) => {
      if (e.button !== 0) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      setDragId(id);
      setDraft(ids);
    },
    onPointerMove: (e: React.PointerEvent<HTMLElement>) => {
      if (dragId !== id || !draft) return;
      // destino: quantas linhas (sem contar a arrastada) têm o meio acima do ponteiro
      let to = 0;
      for (const other of draft) {
        if (other === id) continue;
        const r = rows.current.get(other)?.getBoundingClientRect();
        if (r && e.clientY > r.top + r.height / 2) to++;
      }
      const next = moveTo(draft, id, to);
      if (next) setDraft(next);
    },
    onPointerUp: finish,
    onPointerCancel: finish,
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
      e.preventDefault();
      const next = moveTo(ids, id, ids.indexOf(id) + (e.key === "ArrowUp" ? -1 : 1));
      if (next) onCommit(next);
    },
  });

  return { order: draft ?? ids, dragId, rowRef, gripProps };
}
