import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";

/** Quanto tempo o botão fica esperando o segundo toque antes de voltar ao normal. */
const ARM_MS = 4000;

/**
 * Exclusão em dois toques, sem caixa do navegador: o primeiro toque arma o botão
 * ("Toque de novo"), o segundo exclui. Volta sozinho depois de 4 segundos.
 * `armed(key)` diz se aquele item está armado; `tap(key, action)` faz o resto.
 */
export function useConfirmTap() {
  const [armedKey, setArmedKey] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const tap = useCallback(
    (key: string, action: () => void) => {
      window.clearTimeout(timer.current);
      if (armedKey === key) {
        setArmedKey(null);
        action();
        return;
      }
      setArmedKey(key);
      timer.current = window.setTimeout(() => setArmedKey(null), ARM_MS);
    },
    [armedKey],
  );
  return { armed: (key: string) => armedKey === key, tap };
}

/**
 * Botão de lixeira com confirmação no próprio botão. Desarmado, mostra só o ícone
 * (com a classe recebida); armado, vira um botão vermelho "Toque de novo".
 */
export function ConfirmDeleteButton({
  onConfirm,
  label,
  className = "",
  armedText = "Toque de novo",
  children,
  disabled,
}: {
  onConfirm: () => void;
  /** Texto para leitores de tela, ex.: "Excluir cupom BEMVINDO10". */
  label: string;
  className?: string;
  armedText?: string;
  children?: ReactNode;
  disabled?: boolean;
}) {
  const { armed, tap } = useConfirmTap();
  const on = armed("x");
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={on ? `${label}: toque de novo para confirmar` : label}
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        tap("x", onConfirm);
      }}
      className={
        on
          ? "inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-destructive px-2.5 text-[12.5px] font-extrabold text-destructive-foreground transition"
          : className
      }
    >
      {children ?? <Trash2 className="h-4 w-4" />}
      {on && <span>{armedText}</span>}
    </button>
  );
}
