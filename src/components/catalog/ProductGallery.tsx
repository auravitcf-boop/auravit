import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Foto do produto na página do produto. Com uma foto só, fica igual a antes.
 * Com fotos extras (details.gallery), mostra setas e miniaturas embaixo (prévia "A").
 */
export function ProductGallery({
  images,
  name,
  available,
}: {
  /** Foto principal primeiro, depois as extras. */
  images: string[];
  name: string;
  available: boolean;
}) {
  const list = images.filter(Boolean);
  const [cur, setCur] = useState(0);
  const many = list.length > 1;
  const at = Math.min(cur, Math.max(0, list.length - 1));
  const go = (k: number) => setCur((k + list.length) % list.length);
  const soldOut = available ? "" : "opacity-60 grayscale";

  return (
    <div className="flex flex-col p-6 card-float sm:p-10 md:sticky md:top-6">
      <div
        className={`relative flex items-center justify-center ${many ? "h-[240px] sm:h-[400px]" : "h-[232px] sm:h-[400px]"}`}
        onKeyDown={(e) => {
          if (!many) return;
          if (e.key === "ArrowLeft") go(at - 1);
          if (e.key === "ArrowRight") go(at + 1);
        }}
      >
        <img
          key={list[at]}
          src={list[at]}
          alt={many ? `${name} — foto ${at + 1} de ${list.length}` : name}
          fetchPriority={at === 0 ? "high" : undefined}
          decoding="async"
          className={`max-h-full max-w-full object-contain ${soldOut}`}
        />
        {!available && (
          <span className="absolute left-0 top-0 rounded-full bg-foreground/85 px-3 py-1.5 text-xs font-extrabold leading-none text-background">
            Esgotado
          </span>
        )}
        {many && (
          <>
            <button
              type="button"
              onClick={() => go(at - 1)}
              aria-label="Foto anterior"
              className="absolute left-0 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-card text-foreground shadow-[var(--shadow-float)] transition hover:text-primary"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => go(at + 1)}
              aria-label="Próxima foto"
              className="absolute right-0 top-1/2 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-card text-foreground shadow-[var(--shadow-float)] transition hover:text-primary"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>
      {many && (
        <div className="mt-4 flex gap-2.5 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist" aria-label="Fotos do produto">
          {list.map((src, k) => (
            <button
              key={src}
              type="button"
              role="tab"
              aria-selected={k === at}
              aria-label={`Ver foto ${k + 1}`}
              onClick={() => setCur(k)}
              className={`grid h-[60px] w-[60px] shrink-0 place-items-center rounded-[14px] border-2 p-1.5 transition sm:h-[72px] sm:w-[72px] ${
                k === at ? "border-primary bg-card" : "border-transparent photo-soft hover:border-primary/40"
              }`}
            >
              <img src={src} alt="" loading="lazy" decoding="async" className="max-h-full max-w-full object-contain" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Lista de fotos do produto: principal + extras de details.gallery, sem repetidas. */
export function productImages(p: { image?: string; details?: { gallery?: string[] } }): string[] {
  const extras = Array.isArray(p.details?.gallery) ? p.details!.gallery!.filter((s) => typeof s === "string" && s) : [];
  return [...new Set([p.image ?? "", ...extras].filter(Boolean))];
}
