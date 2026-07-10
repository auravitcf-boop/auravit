export function Logo({ size = 40 }: { size?: number }) {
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
          <linearGradient id="auravit-grad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1E88F0" />
            <stop offset="100%" stopColor="#0B6ACF" />
          </linearGradient>
        </defs>
        <circle cx="24" cy="24" r="22" fill="url(#auravit-grad)" />
        <path
          d="M15 33 L23 15 L25 15 L33 33 L29.5 33 L27.7 28.6 L20.3 28.6 L18.5 33 Z M21.5 25.6 L26.5 25.6 L24 19.4 Z"
          fill="white"
        />
        <path
          d="M34 12c-3 .8-5.4 2.6-6.3 5.1.7.1 1.4.1 2 .1 3 0 5.4-1.8 6.3-5.2z"
          fill="#7CB93D"
        />
      </svg>
      <div className="leading-tight">
        <div className="font-display text-xl font-semibold tracking-tight text-foreground">
          Auravit
        </div>
        <div className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
          Premium catalog
        </div>
      </div>
    </div>
  );
}
