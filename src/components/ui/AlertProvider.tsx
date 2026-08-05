import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X, CheckCircle2, AlertCircle, Info, AlertTriangle } from "lucide-react";
import { cn } from "@/lib/utils";

type AlertType = "success" | "error" | "info" | "warning";

interface AlertOptions {
  title: string;
  description?: string;
  type?: AlertType;
  duration?: number;
}

interface AlertContextType {
  showAlert: (options: AlertOptions) => void;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const useAlert = () => {
  const context = useContext(AlertContext);
  if (!context) {
    throw new Error("useAlert must be used within an AlertProvider");
  }
  return context;
};

export const AlertProvider = ({ children }: { children: React.ReactNode }) => {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<AlertOptions | null>(null);

  const showAlert = useCallback((opts: AlertOptions) => {
    setOptions(opts);
    setOpen(true);
  }, []);

  useEffect(() => {
    if (open && options?.duration && options.duration > 0) {
      const timer = setTimeout(() => {
        setOpen(false);
      }, options.duration);
      return () => clearTimeout(timer);
    }
  }, [open, options]);

  const icons = {
    success: <CheckCircle2 className="h-10 w-10 text-emerald-500" />,
    error: <AlertCircle className="h-10 w-10 text-rose-500" />,
    info: <Info className="h-10 w-10 text-sky-500" />,
    warning: <AlertTriangle className="h-10 w-10 text-amber-500" />,
  };

  const typeStyles = {
    success: "before:bg-emerald-500",
    error: "before:bg-rose-500",
    info: "before:bg-sky-500",
    warning: "before:bg-amber-500",
  };

  return (
    <AlertContext.Provider value={{ showAlert }}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-[400px] overflow-hidden rounded-[2rem] border-white/10 bg-[#0b1220]/95 p-0 shadow-[0_32px_80px_-20px_rgba(2,6,23,0.8)] backdrop-blur-2xl transition-all duration-300 sm:rounded-[2.5rem]">
          <div className={cn(
            "relative flex flex-col items-center px-8 py-10 text-center",
            "before:absolute before:inset-x-0 before:top-0 before:h-1 before:w-full",
            options?.type ? typeStyles[options.type] : "before:bg-brand"
          )}>
            <button
              onClick={() => setOpen(false)}
              className="absolute top-4 right-4 flex h-8 w-8 items-center justify-center rounded-full bg-white/5 text-white/40 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-3xl bg-white/5 shadow-inner">
              {options?.type ? icons[options.type] : icons.info}
            </div>
            
            <DialogHeader className="w-full">
              <DialogTitle className="font-display text-2xl font-bold tracking-tight text-white">
                {options?.title}
              </DialogTitle>
              {options?.description && (
                <DialogDescription className="mt-3 text-[15px] leading-relaxed text-white/60">
                  {options.description}
                </DialogDescription>
              )}
            </DialogHeader>

            <div className="mt-8 w-full">
              <Button 
                onClick={() => setOpen(false)}
                className="h-12 w-full rounded-2xl bg-white text-[15px] font-semibold text-[#0b1220] transition hover:bg-white/90 active:scale-[0.98]"
              >
                Entendi
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AlertContext.Provider>
  );
};
