import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";

const STORAGE_KEY = "auravit:lgpd-consent:v1";

export function LgpdBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined" && !localStorage.getItem(STORAGE_KEY)) {
      setVisible(true);
    }
  }, []);

  const accept = () => {
    localStorage.setItem(STORAGE_KEY, "true");
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-6 left-1/2 -translate-x-1/2 w-[calc(100%-2rem)] max-w-4xl z-50 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="bg-white border border-border shadow-2xl rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-6">
        <div className="flex-1 text-center sm:text-left">
          <h3 className="text-sm font-bold text-foreground mb-1">Privacidade e Cookies</h3>
          <p className="text-xs text-muted-foreground leading-relaxed">
            Utilizamos tecnologias para melhorar sua experiência em nosso catálogo premium. Ao continuar navegando, você concorda com nossa{" "}
            <Link to="/privacidade" className="text-primary hover:underline font-medium">Política de Privacidade</Link>.
          </p>
        </div>
        <button 
          onClick={accept} 
          className="whitespace-nowrap bg-foreground text-background hover:opacity-90 transition-opacity px-6 py-2.5 rounded-md text-sm font-bold shadow-sm"
        >
          Aceitar e continuar
        </button>
      </div>
    </div>
  );
}
