import { useEffect, useState } from "react";

export type FollowUpTemplate = {
  id: string;
  name: string;
  message: string;
};

const KEY = "auravit.followup.templates.v1";

export const TEMPLATE_VARS: { key: string; label: string }[] = [
  { key: "nome", label: "Nome completo" },
  { key: "primeiro_nome", label: "Primeiro nome" },
  { key: "itens", label: "Itens do pedido" },
  { key: "total", label: "Total do pedido" },
  { key: "data_pedido", label: "Data do pedido" },
  { key: "fim_tratamento", label: "Fim do tratamento" },
  { key: "dias_restantes", label: "Dias restantes" },
  { key: "nota", label: "Nota do follow-up" },
];

const DEFAULTS: FollowUpTemplate[] = [
  {
    id: "default-reposicao",
    name: "Reposição de tratamento",
    message:
      "Olá {primeiro_nome}, aqui é da Auravit! Seu tratamento ({itens}) está próximo do fim. Podemos preparar sua próxima remessa?",
  },
  {
    id: "default-lembrete",
    name: "Lembrete amigável",
    message:
      "Oi {primeiro_nome}! Passando para lembrar do seu tratamento. Como está se sentindo? Qualquer dúvida estamos aqui. 💚",
  },
  {
    id: "default-oferta",
    name: "Oferta personalizada",
    message:
      "Olá {primeiro_nome}! Temos uma condição especial para você renovar seu tratamento ({itens}). Posso te enviar os detalhes?",
  },
];

function read(): FollowUpTemplate[] {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as FollowUpTemplate[];
    return Array.isArray(parsed) && parsed.length ? parsed : DEFAULTS;
  } catch {
    return DEFAULTS;
  }
}

function write(list: FollowUpTemplate[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new CustomEvent("auravit:templates"));
}

export function useFollowUpTemplates() {
  const [list, setList] = useState<FollowUpTemplate[]>(() => read());

  useEffect(() => {
    const sync = () => setList(read());
    window.addEventListener("auravit:templates", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("auravit:templates", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const save = (t: FollowUpTemplate) => {
    const next = list.some((x) => x.id === t.id)
      ? list.map((x) => (x.id === t.id ? t : x))
      : [...list, t];
    write(next);
    setList(next);
  };

  const remove = (id: string) => {
    const next = list.filter((x) => x.id !== id);
    write(next.length ? next : DEFAULTS);
    setList(next.length ? next : DEFAULTS);
  };

  const reset = () => {
    write(DEFAULTS);
    setList(DEFAULTS);
  };

  return { templates: list, save, remove, reset };
}

export function renderTemplate(
  message: string,
  vars: Partial<Record<string, string>>,
) {
  return message.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
}

export function newTemplateId() {
  return `tpl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
