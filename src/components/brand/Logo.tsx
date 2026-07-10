export function Logo({ size = 40, tagline = true }: { size?: number; tagline?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden
      >
        <defs>
          <linearGradient id="auravit-emerald" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#0f6b52" />
            <stop offset="100%" stopColor="#0a4a39" />
          </linearGradient>
          <linearGradient id="auravit-gold" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#e6c46a" />
            <stop offset="100%" stopColor="#b78d2e" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="22" fill="url(#auravit-emerald)" />
        <circle cx="24" cy="24" r="22" fill="none" stroke="url(#auravit-gold)" strokeWidth="0.8" opacity="0.7" />
        <path
          d="M15 33 L23 15 L25 15 L33 33 L29.3 33 L27.5 28.6 L20.5 28.6 L18.7 33 Z M21.5 25.6 L26.5 25.6 L24 19.4 Z"
          fill="#f7f3e8"
        />
        <circle cx="34.5" cy="14" r="2.2" fill="url(#auravit-gold)" />
      </svg>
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
