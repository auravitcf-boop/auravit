import logoAsset from "@/assets/auravit-logo.jpg.asset.json";

export function Logo({ size = 40, tagline = true }: { size?: number; tagline?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <img
        src={logoAsset.url}
        alt="Auravit"
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="rounded-full object-cover shadow-[0_6px_18px_-6px_rgba(0,96,192,0.55)] ring-1 ring-white/60"
      />
      <div className="leading-tight">
        <div className="font-display text-xl font-semibold tracking-tight text-foreground">
          Auravit
        </div>
        {tagline && (
          <div className="text-[10px] uppercase tracking-[0.24em] text-muted-foreground">
            Saúde &amp; Performance
          </div>
        )}
      </div>
    </div>
  );
}
