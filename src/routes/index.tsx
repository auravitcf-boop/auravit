/**
 * Execute esta instrucao no projeto: Apaga toda a interface
 */
import { createFileRoute } from "@tanstack/react-router";
import { Logo } from "@/components/brand/Logo";
import { useEffect, useState } from "react";
import { LgpdBanner } from "@/components/lgpd/LgpdBanner";
import { CartDrawer } from "@/components/catalog/CartDrawer";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    title: "Auravit | Em Manutenção",
    meta: [
      {
        name: "description",
        content: "Nossa interface está sendo reconstruída.",
      },
    ],
  }),
});

function Index() {
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    const handler = () => setIsCartOpen(true);
    window.addEventListener("auravit:open-cart", handler);
    return () => window.removeEventListener("auravit:open-cart", handler);
  }, []);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 text-center">
      <div className="space-y-6 max-w-md">
        <Logo size={64} />
        <h1 className="text-4xl font-display font-bold text-foreground tracking-tight">Em Manutenção</h1>
        <p className="text-muted-foreground leading-relaxed">
          Nossa interface está sendo reconstruída do zero para garantir a melhor experiência.
        </p>
      </div>
      <CartDrawer open={isCartOpen} onClose={() => setIsCartOpen(false)} />
      <LgpdBanner />
    </div>
  );
}
