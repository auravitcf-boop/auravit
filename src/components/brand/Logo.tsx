import { Activity } from "lucide-react";
import { useState } from "react";
import logoAsset from "@/assets/logo_auravit.jpeg.asset.json";

export function Logo({
  size = 40,
  tagline = true,
  priority = true,
  className,
}: {
  size?: number;
  tagline?: boolean;
  priority?: boolean;
  className?: string;
}) {
  const [error, setError] = useState(false);

  return (
    <div className={`flex min-w-0 items-center gap-2 sm:gap-3 ${className || ""}`}>
      {error ? (
        <div 
          style={{ width: size, height: size }}
          className="flex shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary shadow-sm ring-1 ring-primary/20"
        >
          <Activity size={size * 0.6} />
        </div>
      ) : (
        <img
          src={logoAsset.url}
          alt="Auravit"
          width={size}
          height={size}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          style={{ width: size, height: size }}
          onError={() => setError(true)}
          className="shrink-0 rounded-full object-cover shadow-[0_6px_18px_-6px_rgba(0,96,192,0.55)] ring-1 ring-white/60"
        />
      )}
      <div className="min-w-0 leading-tight">
        <div className="truncate font-display text-lg font-semibold tracking-tight text-foreground sm:text-xl">
          Auravit
        </div>
        {tagline && (
          <div className="hidden truncate text-[10px] uppercase tracking-[0.24em] text-muted-foreground sm:block">
            Saúde &amp; Performance
          </div>
        )}
      </div>
    </div>
  );
}
