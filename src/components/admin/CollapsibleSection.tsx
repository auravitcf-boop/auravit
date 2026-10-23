import { createContext, useContext, useState } from "react";

/** When true, sections render only their content (used inside settings dialogs). */
export const BareSectionContext = createContext(false);
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface CollapsibleProps {
  title: React.ReactNode;
  children: React.ReactNode;
  icon?: React.ReactNode;
  description?: string;
  defaultOpen?: boolean;
  className?: string;
}

export function CollapsibleSection({
  title,
  children,
  icon,
  description,
  defaultOpen = false,
  className,
}: CollapsibleProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const bare = useContext(BareSectionContext);
  if (bare) return <>{children}</>;

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border border-border bg-card transition-all shadow-sm hover:shadow-md",
        className
      )}
    >
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center justify-between gap-4 p-6 text-left transition-all hover:bg-accent/20"
      >
        <div className="flex items-center gap-3">
          {icon && (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-muted/20 text-muted-foreground border border-border/50">
              {icon}
            </div>
          )}
          <div>
            <h3 className="font-display text-base font-bold text-foreground">{title}</h3>
            {description && (
              <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
            )}
          </div>
        </div>
        <div
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border/50 bg-muted/10 text-muted-foreground transition-all duration-300 shadow-sm",
            isOpen && "rotate-180"
          )}
        >
          <X className={cn("h-4 w-4 transition-transform", !isOpen && "rotate-45")} />
        </div>
      </button>

      <div
        className={cn(
          "grid transition-[grid-template-rows] duration-300 ease-out",
          isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        )}
      >
        <div className="overflow-hidden">
          <div className="border-t border-border/20 p-6 bg-card/30">{children}</div>
        </div>
      </div>
    </div>
  );
}
