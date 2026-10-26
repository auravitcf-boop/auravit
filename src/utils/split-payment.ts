/** Divide o total entre cartão e Pix. A parte do Pix é limitada ao total. */
export function splitCardPix(total: number, pixPart: number): { card: number; pix: number } {
  const pix = Math.min(Math.max(0, Number.isFinite(pixPart) ? pixPart : 0), total);
  return { card: Math.round((total - pix) * 100) / 100, pix: Math.round(pix * 100) / 100 };
}
