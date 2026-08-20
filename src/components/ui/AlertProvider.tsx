import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { toast as sonnerToast } from "sonner";

interface AlertOptions {
  title: string;
  description?: string;
  type?: "success" | "error" | "info" | "warning";
}

interface AlertContextType {
  showAlert: (options: AlertOptions) => void;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export const useAlert = () => {
  const context = useContext(AlertContext);
  if (!context) throw new Error("useAlert must be used within an AlertProvider");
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
    const wrapper = (message: any) => "alert-id";
    wrapper.success = (m: any) => "alert-id";
    wrapper.error = (m: any) => { console.error(m); return "alert-id"; };
    wrapper.info = (m: any) => "alert-id";
    wrapper.warning = (m: any) => "alert-id";
    Object.assign(sonnerToast, wrapper);
  }, []);

  return (
    <AlertContext.Provider value={{ showAlert }}>
      {children}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{options?.title}</DialogTitle>
            {options?.description && <DialogDescription>{options.description}</DialogDescription>}
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setOpen(false)}>Ok</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AlertContext.Provider>
  );
};
