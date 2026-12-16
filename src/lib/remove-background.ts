/**
 * Remoção de fundo das fotos de produto pela Cloudflare (Image Transformations, `segment=foreground`).
 *
 * Precisa, no painel da Cloudflare (zona auravit.site › Images › Transformations): transformações
 * ligadas e o Supabase liberado como origem só no caminho /storage/v1/object/public/product-images.
 * Plano grátis: 5.000 transformações por mês; passando disso a remoção falha e a foto fica como está.
 *
 * Um modelo rodando no navegador foi testado antes e apagava partes das caixas brancas, por isso a
 * remoção é feita na Cloudflare.
 */

const SITE = "https://auravit.site";

/** Endereço do site que tem as transformações ligadas (o próprio site quando já está nele). */
function transformBase() {
  if (typeof window !== "undefined" && /(^|\.)auravit\.site$/.test(window.location.hostname)) {
    return window.location.origin;
  }
  return SITE;
}

/** A foto já tem transparência na borda (ex.: PNG já recortado)? Então não precisa remover. */
export function hasTransparentEdge(canvas: HTMLCanvasElement) {
  const { width: w, height: h } = canvas;
  const data = canvas.getContext("2d")!.getImageData(0, 0, w, h).data;
  const step = Math.max(1, Math.floor(Math.min(w, h) / 40));
  const alphaAt = (x: number, y: number) => data[(y * w + x) * 4 + 3];
  for (let x = 0; x < w; x += step) if (alphaAt(x, 0) < 250 || alphaAt(x, h - 1) < 250) return true;
  for (let y = 0; y < h; y += step) if (alphaAt(0, y) < 250 || alphaAt(w - 1, y) < 250) return true;
  return false;
}

/** Corta as sobras transparentes em volta do produto, deixando uma pequena margem. */
function cropToContent(src: HTMLCanvasElement): HTMLCanvasElement {
  const { width: w, height: h } = src;
  const data = src.getContext("2d")!.getImageData(0, 0, w, h).data;
  let minX = w,
    minY = h,
    maxX = -1,
    maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 16) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) throw new Error("A remoção apagou a foto inteira");
  const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.04);
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(w - 1, maxX + pad);
  maxY = Math.min(h - 1, maxY + pad);
  const out = document.createElement("canvas");
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext("2d")!.drawImage(src, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

/**
 * Recebe a URL pública de uma foto já enviada ao Storage e devolve a imagem com o fundo transparente,
 * já cortada em volta do produto. Sai em WebP com transparência (fica igual a um PNG sem fundo, mas
 * ~10x mais leve para o catálogo); navegador que não gera WebP devolve PNG.
 */
export async function removeBackgroundFromUrl(publicUrl: string): Promise<Blob> {
  const res = await fetch(`${transformBase()}/cdn-cgi/image/segment=foreground,format=png/${publicUrl}`);
  if (!res.ok || !(res.headers.get("content-type") ?? "").startsWith("image/png")) {
    throw new Error(`Remoção de fundo falhou (${res.status})`);
  }
  const bitmap = await createImageBitmap(await res.blob());
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
  bitmap.close();
  const cropped = cropToContent(canvas);
  const out = await new Promise<Blob | null>((resolve) => cropped.toBlob(resolve, "image/webp", 0.9));
  if (!out) throw new Error("Não foi possível gerar a imagem sem fundo");
  return out;
}
