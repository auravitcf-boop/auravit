import { useCallback, useEffect, useState } from "react";

/**
 * Índice que avança sozinho. Escolher um item manualmente (`go`) ou chamar
 * `stop` encerra o avanço automático; quem prefere menos movimento nunca o vê.
 */
export function useAutoAdvance(count: number, ms: number) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    setPlaying(!window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }, []);

  useEffect(() => {
    if (!playing || count < 2) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % count), ms);
    return () => clearInterval(id);
  }, [playing, count, ms]);

  const stop = useCallback(() => setPlaying(false), []);
  const go = useCallback((i: number) => {
    setPlaying(false);
    setIndex(i);
  }, []);

  return { index, go, stop, setIndex };
}
