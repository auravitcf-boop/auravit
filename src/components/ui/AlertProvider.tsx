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
import { toast as sonnerToast } from "sonner";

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

/**
 * Hook logic to intercept and override Sonner globally.
 * This ensures that even third-party or legacy toast calls use the central alert.
 */
const useSonnerInterceptor = (showAlert: (opts: AlertOptions) => void) => {
  useEffect(() => {
    // Intercept Sonner's toast methods
    const originalToast = sonnerToast;
    
    // We only intercept the main ones used in the app
    const wrapper = (message: string | React.ReactNode, data?: any) => {
      showAlert({
        title: typeof message === 'string' ? message : "Notificação",
        description: data?.description,
        type: "info",
        duration: data?.duration || 4000
      });
      return "alert-id";
    };

    wrapper.success = (message: string | React.ReactNode, data?: any) => {
      showAlert({
        title: typeof message === 'string' ? message : "Sucesso",
        description: data?.description,
        type: "success",
        duration: data?.duration || 3000
      });
      return "alert-id";
    };

    wrapper.error = (message: string | React.ReactNode, data?: any) => {
      showAlert({
        title: typeof message === 'string' ? message : "Erro",
        description: data?.description,
        type: "error",
        duration: data?.duration || 6000
      });
      return "alert-id";
    };

    wrapper.info = (message: string | React.ReactNode, data?: any) => {
      showAlert({
        title: typeof message === 'string' ? message : "Informação",
        description: data?.description,
        type: "info",
        duration: data?.duration || 4000
      });
      return "alert-id";
    };

    wrapper.warning = (message: string | React.ReactNode, data?: any) => {
      showAlert({
        title: typeof message === 'string' ? message : "Aviso",
        description: data?.description,
        type: "warning",
        duration: data?.duration || 5000
      });
      return "alert-id";
    };

    // Note: This is a shallow mock for the singleton. 
    // In a real app we might use a more robust proxy or a custom bus.
    Object.assign(sonnerToast, wrapper);

    return () => {
      Object.assign(sonnerToast, originalToast);
    };
  }, [showAlert]);
};

export const AlertProvider = ({ children }: { children: React.ReactNode }) => {
  const [open, setOpen] = useState(false);
  const [options, setOptions] = useState<AlertOptions | null>(null);

  const showAlert = useCallback((opts: AlertOptions) => {
    setOptions(opts);
    setOpen(true);
  }, []);

  // Sync Sonner calls to our Alert UI
  useSonnerInterceptor(showAlert);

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
    success: {
      bar: "before:bg-emerald-500",
      glow: "shadow-[0_0_100px_-20px_rgba(16,185,129,0.3)]",
      button: "hover:bg-emerald-50 text-emerald-950",
    },
    error: {
      bar: "before:bg-rose-500",
      glow: "shadow-[0_0_100px_-20px_rgba(244,63,94,0.3)]",
      button: "hover:bg-rose-50 text-rose-950",
    },
    info: {
      bar: "before:bg-sky-500",
      glow: "shadow-[0_0_100px_-20px_rgba(14,165,233,0.3)]",
      button: "hover:bg-sky-50 text-sky-950",
    },
    warning: {
      bar: "before:bg-amber-500",
      glow: "shadow-[0_0_100px_-20px_rgba(245,158,11,0.3)]",
      button: "hover:bg-amber-50 text-amber-950",
    },
  };

  const currentStyle = options?.type ? typeStyles[options.type] : typeStyles.info;

  return (
    <AlertContext.Provider value={{ showAlert }}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className={cn(
          "max-w-[400px] overflow-hidden rounded-[2.5rem] border-white/10 bg-[#0b1220]/90 p-0 backdrop-blur-[32px] transition-all duration-300",
          currentStyle.glow
        )}>
          <div className={cn(
            "relative flex flex-col items-center px-8 py-10 text-center",
            "before:absolute before:inset-x-0 before:top-0 before:h-1 before:w-full",
            currentStyle.bar
          )}>
            <button
              onClick={() => setOpen(false)}
              className="absolute top-5 right-5 flex h-9 w-9 items-center justify-center rounded-full bg-white/5 text-white/40 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            
            <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-[2rem] bg-white/5 shadow-inner">
              {options?.type ? icons[options.type] : icons.info}
            </div>
            
            <DialogHeader className="w-full">
              <DialogTitle className="font-display text-2xl font-bold tracking-tight text-white">
                {options?.title}
              </DialogTitle>
              {options?.description && (
                <DialogDescription className="mt-3 text-[15px] leading-relaxed text-white/60 text-balance">
                  {options.description}
                </DialogDescription>
              )}
            </DialogHeader>

            <div className="mt-8 w-full">
              <Button 
                onClick={() => setOpen(false)}
                className={cn(
                  "h-13 w-full rounded-2xl bg-white text-[15px] font-semibold transition active:scale-[0.98] shadow-lg shadow-white/10",
                  currentStyle.button
                )}
              >
                Continuar
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </AlertContext.Provider>
  );
};
