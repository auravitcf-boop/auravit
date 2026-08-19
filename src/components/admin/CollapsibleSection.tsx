import { useEffect, useState } from "react";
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

  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border border-white/5 bg-[#1B1E22] transition-all",
        className
      )}
    >
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex w-full items-center justify-between gap-4 p-6 text-left transition-colors hover:bg-white/[0.02]"
      >
        <div className="flex items-center gap-3">
          {icon && (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/5 text-white/40 border border-white/5">
              {icon}
            </div>
          )}
          <div>
            <h3 className="font-display text-base font-bold text-white">{title}</h3>
            {description && (
              <p className="mt-0.5 text-xs text-white/40">{description}</p>
            )}
          </div>
        </div>
        <div
          className={cn(
            "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-white/40 transition-transform duration-300",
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
          <div className="border-t border-white/5 p-6">{children}</div>
        </div>
      </div>
    </div>
  );
}
