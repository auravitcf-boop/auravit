import { Toaster as Sonner } from "sonner";
import { Check, X, Info, AlertTriangle, Loader2 } from "lucide-react";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Dot = ({ cls, children }: { cls: string; children: React.ReactNode }) => (
  <span className={`toast-dot ${cls}`}>{children}</span>
);

/** Avisos no modelo "Vidro com barra": ícone em círculo, título, descrição, X e barra de tempo. */
const Toaster = (props: ToasterProps) => (
  <Sonner
    position="top-center"
    duration={4000}
    closeButton
    className="toaster auravit-toaster"
    icons={{
      success: <Dot cls="bg-success"><Check className="h-4 w-4" strokeWidth={3} /></Dot>,
      error: <Dot cls="bg-destructive"><X className="h-4 w-4" strokeWidth={3} /></Dot>,
      info: <Dot cls="bg-primary"><Info className="h-4 w-4" strokeWidth={3} /></Dot>,
      warning: <Dot cls="bg-warning"><AlertTriangle className="h-4 w-4" strokeWidth={3} /></Dot>,
      loading: <Dot cls="bg-primary"><Loader2 className="h-4 w-4 animate-spin" /></Dot>,
    }}
    toastOptions={{
      unstyled: true,
      classNames: {
        toast: "auravit-toast",
        title: "text-[15px] font-bold leading-snug text-foreground",
        description: "mt-0.5 text-[13px] text-muted-foreground",
        closeButton: "auravit-toast-close",
        actionButton: "rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground",
        cancelButton: "rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground",
      },
    }}
    {...props}
  />
);

export { Toaster };
