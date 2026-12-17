import { cn } from "@/lib/utils";

/** "1 produto" / "3 produtos". */
export function plural(n: number, one: string, many: string) {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
}

/** Mensagem legível de um erro desconhecido (inclui os erros do Supabase, que não são `Error`). */
export function errorMessage(e: unknown, fallback: string) {
  const msg = typeof e === "object" && e !== null && "message" in e ? (e as { message: unknown }).message : null;
  return typeof msg === "string" && msg ? msg : fallback;
}

/** Busca sem acento e sem diferença de maiúsculas. */
export function normalizeSearch(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Botão de ícone das linhas: 44px no celular, 32px no computador. */
export function RowButton({
  label,
  onClick,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className={cn(
        "grid h-11 w-11 place-items-center rounded-lg text-muted-foreground transition md:h-8 md:w-8",
        danger ? "hover:bg-destructive/10 hover:text-destructive" : "hover:bg-accent hover:text-foreground",
      )}
    >
      {children}
    </button>
  );
}
