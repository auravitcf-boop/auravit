import { useEffect } from "react";

const isTyping = (t: EventTarget | null) =>
  t instanceof Element && !!t.closest("input, textarea, [contenteditable=true]");

/**
 * Dificulta copiar fotos e abrir o inspetor na loja: sem botão direito, sem arrastar imagem e sem os
 * atalhos do inspetor. É um obstáculo para o visitante comum; nenhum site consegue impedir de verdade.
 * Campos de texto ficam livres, senão o cliente não consegue colar CPF ou endereço no celular.
 */
export function useContentShield(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    const onMenu = (e: Event) => {
      if (!isTyping(e.target)) e.preventDefault();
    };
    const onDrag = (e: Event) => {
      if (e.target instanceof Element && e.target.closest("img, svg, a")) e.preventDefault();
    };
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const cmd = e.ctrlKey || e.metaKey;
      const inspect =
        k === "f12" || (cmd && (e.shiftKey || e.altKey) && ["i", "j", "c"].includes(k));
      if (inspect || (cmd && !e.shiftKey && !e.altKey && ["u", "s"].includes(k)))
        e.preventDefault();
    };
    document.addEventListener("contextmenu", onMenu);
    document.addEventListener("dragstart", onDrag);
    document.addEventListener("keydown", onKey);
    document.documentElement.classList.add("content-shield");
    return () => {
      document.removeEventListener("contextmenu", onMenu);
      document.removeEventListener("dragstart", onDrag);
      document.removeEventListener("keydown", onKey);
      document.documentElement.classList.remove("content-shield");
    };
  }, [enabled]);
}
