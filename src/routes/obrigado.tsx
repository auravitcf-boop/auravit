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
    <div className="page-aurora min-h-screen text-foreground">
      <header className="glass-surface sticky top-0 z-30 !rounded-none !border-x-0 !border-t-0">
        <div className="container mx-auto flex items-center justify-between px-4 py-4">
          <Link to="/" aria-label="Voltar ao início">
            <Logo />
          </Link>
          <Link
            to="/minha-conta"
            className="rounded-full px-3 py-1.5 text-sm text-muted-foreground transition hover:bg-white/70 hover:text-foreground"
          >
            Minha conta
          </Link>
        </div>
      </header>

      <main className="container mx-auto px-4 py-16">
        <div className="mx-auto max-w-2xl">
          <div className="glass-strong rounded-[32px] p-8 text-center animate-fade-in md:p-12">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-primary shadow-[0_20px_40px_-18px_rgba(8,112,201,0.9)]">
              <CheckCircle2 className="h-10 w-10 text-primary-foreground" strokeWidth={2.5} />
            </div>


            <h1 className="mt-6 font-display text-3xl font-bold tracking-tight text-foreground md:text-4xl">
              Pedido confirmado!
            </h1>
            <p className="mt-3 text-base text-muted-foreground md:text-lg">
              Obrigado pela sua compra na <strong className="text-foreground">Auravit</strong>.
              Recebemos o seu pedido com sucesso.
            </p>

            {(order || formattedTotal) && (
              <div className="glass-surface mt-6 inline-flex flex-col items-center gap-1 rounded-2xl px-6 py-4">
                {order && (
                  <span className="text-xs uppercase tracking-wider text-muted-foreground">
                    Nº do pedido
                  </span>
                )}
                {order && (
                  <span className="font-display text-lg font-semibold tabular-nums text-foreground">
                    #{order.slice(0, 8).toUpperCase()}
                  </span>
                )}
                {formattedTotal && (
                  <span className="mt-1 font-display text-2xl font-bold tabular-nums text-primary">
                    {formattedTotal}
                  </span>
                )}
              </div>
            )}

            <div className="mt-8 rounded-2xl border border-primary/15 bg-primary/5 p-5 text-left">
              <h2 className="flex items-center gap-2 font-display text-base font-semibold text-foreground">
                <MessageCircle className="h-5 w-5 text-primary" />
                Próximos passos
              </h2>
              <ol className="mt-3 space-y-2 text-sm text-muted-foreground">
                <li className="flex gap-2">
                  <span className="font-semibold text-primary">1.</span>
                  Nossa equipe entrará em contato pelo <strong>WhatsApp</strong> para confirmar entrega e forma de pagamento.
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-primary">2.</span>
                  Você pode acompanhar o status em <strong>Minha conta</strong>.
                </li>
                <li className="flex gap-2">
                  <span className="font-semibold text-primary">3.</span>
                  Após a confirmação, seu pedido será preparado e enviado com rastreamento.
                </li>
              </ol>
            </div>

            <div className="mt-8 grid gap-3 sm:grid-cols-2">
              <Button
                onClick={() => navigate({ to: "/minha-conta" })}
                className="h-12 rounded-full bg-primary text-primary-foreground shadow-[0_16px_34px_-18px_rgba(8,112,201,0.95)] hover:bg-primary/90"
              >
                <User className="mr-1.5 h-4 w-4" />
                Ver meu pedido
              </Button>
              <Button variant="outline" className="h-12 rounded-full border-white/70 bg-white/60 backdrop-blur" onClick={() => navigate({ to: "/" })}>
                <ShoppingBag className="mr-1.5 h-4 w-4" />
                Continuar comprando
              </Button>
            </div>
          </div>

          <p className="mt-6 text-center text-xs text-muted-foreground">
            Dúvidas? Fale conosco pelo WhatsApp — respondemos em horário comercial.
          </p>
        </div>
      </main>
    </div>
  );
}
