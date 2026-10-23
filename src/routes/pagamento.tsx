import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { CheckCircle2, Loader2, Clock } from "lucide-react";
import { checkPayment } from "@/lib/infinitepay.functions";
import { Logo } from "@/components/brand/Logo";
import { Button } from "@/components/ui/button";

type Search = { order_nsu?: string; transaction_nsu?: string; slug?: string; receipt_url?: string };

export const Route = createFileRoute("/pagamento")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    order_nsu: typeof s.order_nsu === "string" ? s.order_nsu : undefined,
    transaction_nsu: typeof s.transaction_nsu === "string" ? s.transaction_nsu : undefined,
    slug: typeof s.slug === "string" ? s.slug : undefined,
    receipt_url: typeof s.receipt_url === "string" ? s.receipt_url : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Pagamento | Auravit" },
      { name: "description", content: "Confirmação do pagamento do seu pedido Auravit." },
      { property: "og:title", content: "Pagamento | Auravit" },
      { property: "og:description", content: "Confirmação do pagamento do seu pedido Auravit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PaymentReturn,
});

function PaymentReturn() {
  const s = Route.useSearch();
  const [state, setState] = useState<"checking" | "paid" | "pending">("checking");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!s.order_nsu) { setState("pending"); return; }
    let active = true;
    setState("checking");
    checkPayment({ data: { order_nsu: s.order_nsu, transaction_nsu: s.transaction_nsu, slug: s.slug, receipt_url: s.receipt_url } })
      .then((r) => active && setState(r.paid ? "paid" : "pending"))
      .catch(() => active && setState("pending"));
    return () => { active = false; };
  }, [s.order_nsu, s.transaction_nsu, s.slug, s.receipt_url, attempt]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm rounded-2xl border border-border bg-card p-8 text-center">
        <Logo size={32} className="mx-auto" />
        {state === "checking" && (<><Loader2 className="mx-auto mt-6 h-8 w-8 animate-spin text-primary" /><p className="mt-4 text-sm text-muted-foreground">Confirmando pagamento…</p></>)}
        {state === "paid" && (
          <>
            <CheckCircle2 className="mx-auto mt-6 h-10 w-10 text-primary" />
            <h1 className="mt-4 font-display text-xl font-bold text-foreground">Pagamento confirmado!</h1>
            {s.order_nsu && <p className="mt-2 text-sm text-muted-foreground">Pedido #{s.order_nsu.slice(0, 8).toUpperCase()}</p>}
            {s.receipt_url && <a href={s.receipt_url} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm font-semibold text-primary underline">Ver comprovante</a>}
          </>
        )}
        {state === "pending" && (
          <>
            <Clock className="mx-auto mt-6 h-10 w-10 text-muted-foreground" />
            <h1 className="mt-4 font-display text-xl font-bold text-foreground">Aguardando confirmação</h1>
            <p className="mt-2 text-sm text-muted-foreground">Se você já pagou, a confirmação pode levar alguns instantes.</p>
            <Button className="mt-5 w-full" onClick={() => setAttempt((a) => a + 1)}>Verificar novamente</Button>
          </>
        )}
        <Button asChild variant="outline" className="mt-3 w-full"><Link to="/">Voltar ao início</Link></Button>
      </div>
    </div>
  );
}
