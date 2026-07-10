import { useEffect, useState } from "react";

export type CustomFollowUp = {
  id: string;
  clientId?: string | null;
  clientName: string;
  clientPhone: string;
  dueAt: number;
  note?: string;
  templateId?: string;
  done?: boolean;
  createdAt: number;
};

const KEY = "auravit.followup.custom.v1";

function read(): CustomFollowUp[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as CustomFollowUp[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(list: CustomFollowUp[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(list));
  window.dispatchEvent(new CustomEvent("auravit:custom-followups"));
}

export function useCustomFollowUps() {
  const [list, setList] = useState<CustomFollowUp[]>(() => read());

  useEffect(() => {
    const sync = () => setList(read());
    window.addEventListener("auravit:custom-followups", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("auravit:custom-followups", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const save = (f: CustomFollowUp) => {
    const next = list.some((x) => x.id === f.id)
      ? list.map((x) => (x.id === f.id ? f : x))
      : [...list, f];
    write(next);
    setList(next);
  };

  const remove = (id: string) => {
    const next = list.filter((x) => x.id !== id);
    write(next);
    setList(next);
  };

  const setDone = (id: string, done: boolean) => {
    const next = list.map((x) => (x.id === id ? { ...x, done } : x));
    write(next);
    setList(next);
  };

  return { customFollowUps: list, save, remove, setDone };
}

export function newCustomFollowUpId() {
  return `cf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
