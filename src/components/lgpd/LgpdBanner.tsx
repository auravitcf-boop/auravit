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
    <div className="fixed bottom-0 left-0 right-0 p-4 bg-background border-t">
      <div className="container mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <p className="text-sm">
          Usamos cookies para melhorar sua experiência.{" "}
          <Link to="/privacidade" className="underline">Política de Privacidade</Link>.
        </p>
        <button onClick={accept} className="bg-primary text-primary-foreground px-4 py-2 rounded text-sm">
          Entendi
        </button>
      </div>
    </div>
  );
}
