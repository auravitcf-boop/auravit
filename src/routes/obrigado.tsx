import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CheckCircle2, ShoppingBag, User, MessageCircle } from "lucide-react";
import { useEffect } from "react";
import { z } from "zod";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";

const searchSchema = z.object({
  order: z.string().optional(),
  total: z.coerce.number().optional(),
});

export const Route = createFileRoute("/obrigado")({
  validateSearch: (search) => searchSchema.parse(search),
  head: () => ({
    meta: [
      { title: "Pedido confirmado — Obrigado pela compra | Auravit" },
      {
        name: "description",
        content:
          "Recebemos o seu pedido na Auravit. Em breve entraremos em contato via WhatsApp para confirmar entrega e pagamento.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Pedido confirmado — Auravit" },
      { property: "og:description", content: "Obrigado pela sua compra na Auravit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Pedido confirmado — Auravit" },
      { name: "twitter:description", content: "Obrigado pela sua compra na Auravit." },
    ],
  }),
  component: ObrigadoPage,
});

function ObrigadoPage() {
  const { order, total } = Route.useSearch();
  const navigate = useNavigate();

  // Dispara evento de conversão (para futuros pixels/analytics)
  useEffect(() => {
    try {
      window.dispatchEvent(
        new CustomEvent("auravit:purchase", { detail: { order, total } }),
      );
    } catch {
      /* noop */
    }
  }, [order, total]);

  const formattedTotal =
    typeof total === "number" && Number.isFinite(total)
      ? total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })
      : null;

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F9FA] selection:bg-[#1683F7]/10">
      <header className="sticky top-0 z-30 border-b border-[#1683F7]/5 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Link to="/">
            <Logo />
          </Link>
          <div className="flex items-center gap-3">
            <Link
              to="/minha-conta"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1683F7]/5 text-[#1683F7]/60 hover:text-[#1683F7] transition-colors"
              title="Minha Conta"
            >
              <User className="h-5 w-5" />
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="relative overflow-hidden pt-12 pb-20 sm:pt-20 sm:pb-32">
          <div className="container mx-auto px-4">
            <div className="relative mx-auto max-w-2xl overflow-hidden rounded-[2.5rem] bg-white p-8 sm:p-16 border border-[#1683F7]/10 text-center shadow-[0_32px_64px_-16px_rgba(22,131,247,0.15)]">
              {/* Decorative subtle glows with brand color */}
              <div className="absolute -right-20 -top-20 h-96 w-96 rounded-full bg-[#1683F7]/[0.03] blur-[100px]" />
              <div className="absolute -bottom-20 -left-20 h-64 w-64 rounded-full bg-[#1683F7]/[0.02] blur-[80px]" />

              <div className="relative z-10">
                <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-[#1683F7]/5 border border-[#1683F7]/10 mb-8 shadow-inner animate-in zoom-in duration-500">
                  <CheckCircle2 className="h-10 w-10 text-[#1683F7]" strokeWidth={2} />
                </div>

                <span className="inline-block rounded-full bg-[#1683F7]/10 px-4 py-1.5 text-[10px] font-bold tracking-widest text-[#1683F7] uppercase mb-6">
                  Pedido Recebido
                </span>

                <h1 className="font-display text-4xl font-bold tracking-tight text-[#0D0D0F] sm:text-5xl mb-6">
                  Obrigado pela confiança.
                </h1>
                
                <p className="text-lg text-muted-foreground mb-10 max-w-lg mx-auto leading-relaxed">
                  Recebemos seu pedido com sucesso. Nossa equipe entrará em contato via WhatsApp para os próximos passos.
                </p>

                {(order || formattedTotal) && (
                  <div className="mb-10 inline-flex flex-col items-center gap-1 rounded-3xl border border-[#1683F7]/10 bg-[#1683F7]/[0.02] px-8 py-5">
                    {order && (
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[#1683F7]/40 mb-1">
                        Identificador
                      </span>
                    )}
                    {order && (
                      <span className="font-display text-xl font-bold tracking-tight text-[#0D0D0F] mb-2">
                        #{order.slice(0, 8).toUpperCase()}
                      </span>
                    )}
                    {formattedTotal && (
                      <div className="h-px w-8 bg-[#1683F7]/10 my-1" />
                    )}
                    {formattedTotal && (
                      <span className="font-display text-3xl font-bold text-[#1683F7] mt-1">
                        {formattedTotal}
                      </span>
                    )}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <Button
                    onClick={() => navigate({ to: "/minha-conta" })}
                    className="h-12 rounded-full bg-[#1683F7] text-white font-bold hover:bg-[#1683F7]/90 transition-all hover:scale-105 active:scale-95 border-none shadow-[0_8px_20px_-6px_rgba(22,131,247,0.5)]"
                  >
                    <User className="mr-2 h-4 w-4" />
                    Ver Pedidos
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => navigate({ to: "/" })}
                    className="h-12 rounded-full border-[#1683F7]/20 bg-transparent text-[#1683F7] font-bold hover:bg-[#1683F7]/5 transition-all hover:scale-105 active:scale-95"
                  >
                    <ShoppingBag className="mr-2 h-4 w-4" />
                    Voltar à Loja
                  </Button>
                </div>

                <div className="mt-12 flex items-center justify-center gap-2 text-[#1683F7]/40 text-[11px] font-medium tracking-wide uppercase">
                  <MessageCircle className="h-3.5 w-3.5" />
                  Suporte humanizado disponível
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#1683F7]/5 bg-white/50 py-8">
        <div className="container mx-auto px-4 text-center">
          <p className="text-[10px] font-bold tracking-widest text-muted-foreground uppercase">
            © {new Date().getFullYear()} Auravit. Qualidade e Tecnologia.
          </p>
        </div>
      </footer>
    </div>
  );
}
