import logoAsset from "@/assets/auravit-mark.png.asset.json";

export function Logo({
  size = 40,
  tagline = true,
  priority = true,
}: {
  size?: number;
  tagline?: boolean;
  priority?: boolean;
}) {
  return (
    <div className="flex min-w-0 items-center gap-2 sm:gap-3">
      <img
        src={logoAsset.url}
        alt="Auravit"
        width={size}
        height={size}
        loading={priority ? "eager" : "lazy"}
        decoding="async"
        fetchPriority={priority ? "high" : "auto"}
        style={{ width: size, height: size }}
        className="shrink-0 rounded-full bg-foreground object-cover shadow-[0_6px_18px_-6px_color-mix(in_oklab,var(--brand)_55%,transparent)] ring-1 ring-white/60"
      />
      <div className="min-w-0 leading-tight">
        <div className="truncate font-display text-lg font-semibold tracking-tight sm:text-xl">
          <span className="text-primary">Aura</span>
          <span className="text-leaf">vit</span>
        </div>
        {tagline && (
          <div className="hidden truncate text-[10px] uppercase tracking-[0.24em] text-muted-foreground sm:block">
            Importação Paraguai para Brasil
          </div>
        )}
      </div>
    </div>
  );
}
        {tagline && (
          <div className="hidden truncate text-[10px] uppercase tracking-[0.24em] text-muted-foreground sm:block">
            Saúde &amp; Performance
          </div>
        )}
      </div>
    </div>
  );
}
