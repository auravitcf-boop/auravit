import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";

type QueryLike = {
  isLoading?: boolean;
  isFetching?: boolean;
  isError?: boolean;
  error?: unknown;
  refetch?: () => void;
};

type LabeledQuery = { label: string; query: QueryLike };

function errMsg(e: unknown): string {
  if (!e) return "Falha desconhecida";
  if (typeof e === "string") return e;
  if (e instanceof Error) return e.message;
  const obj = e as { message?: string; hint?: string; details?: string };
  return obj.message ?? obj.hint ?? obj.details ?? "Falha ao carregar dados";
}

/**
 * Mostra um banner com estado agregado das queries do Comparador.
 * - Loading inicial: skeleton discreto
 * - Erro: banner vermelho com botão "Tentar novamente"
 * - Refetch em background: pill sutil
 * - Sucesso silencioso: não renderiza nada
 */
export function QueryStatusBanner({ queries }: { queries: LabeledQuery[] }) {
  const errored = queries.filter((q) => q.query.isError);
  const loading = queries.filter((q) => q.query.isLoading);
  const refetching = queries.filter((q) => !q.query.isLoading && q.query.isFetching);

  if (errored.length > 0) {
    return (
      <div
        role="alert"
        className="bg-[#1B1E22] border border-white/5 rounded-lg flex items-start gap-3 rounded-lg border border-red-400/30 p-4 text-sm"
      >
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-red-500/15 text-red-400">
          <AlertCircle className="h-4 w-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-foreground">Não foi possível carregar tudo</div>
          <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
            {errored.map(({ label, query }) => (
              <li key={label}>
                <span className="font-medium text-foreground">{label}:</span> {errMsg(query.error)}
              </li>
            ))}
          </ul>
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => errored.forEach(({ query }) => query.refetch?.())}
          className="shrink-0"
        >
          <RefreshCw className="mr-1.5 h-3.5 w-3.5" /> Tentar novamente
        </Button>
      </div>
    );
  }

  if (loading.length > 0) {
    return (
      <div className="bg-[#1B1E22] border border-white/5 rounded-lg flex items-center gap-3 rounded-lg p-4 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-primary" />
        <span>Carregando {loading.map((q) => q.label.toLowerCase()).join(", ")}…</span>
      </div>
    );
  }

  if (refetching.length > 0) {
    return (
      <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
        <Loader2 className="h-3 w-3 animate-spin" /> Atualizando…
      </div>
    );
  }

  return null;
}

/** Empty-state uniforme para uso dentro do Comparador. */
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="bg-[#1B1E22] border border-white/5 rounded-lg flex flex-col items-center rounded-lg p-10 text-center">
      {icon ? <div className="mb-3 text-muted-foreground opacity-60">{icon}</div> : null}
      <div className="font-display text-base text-foreground">{title}</div>
      {description ? (
        <p className="mt-1.5 max-w-md text-sm text-muted-foreground">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
