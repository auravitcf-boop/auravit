import { Activity } from "lucide-react";
import { useState } from "react";
import logoAsset from "@/assets/auravit-logo-transparent.png.asset.json";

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
    <div className={`flex items-center gap-2 ${className || ""}`}>
      {error ? (
        <Activity size={size} />
      ) : (
        <img
          src={logoAsset.url}
          alt="Auravit"
          width={size}
          height={size}
          style={{ width: size, height: size }}
          className="rounded-md"
          onError={() => setError(true)}
        />
      )}
      <div className="font-display font-bold text-foreground tracking-tight transition-colors">
        Auravit
      </div>
    </div>
  );
}
