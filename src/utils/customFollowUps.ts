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

// A coluna id de custom_follow_ups é uuid: um id fora desse formato faz o banco recusar o follow-up.
export function newCustomFollowUpId() {
  return crypto.randomUUID();
}

// -------- Anotações internas (aba "Anotações" em Follow-ups) --------

export type InternalNote = {
  id: string;
  body: string;
  clientId?: string | null;
  clientName?: string | null;
  clientPhone?: string | null;
  /** Dia do lembrete (AAAA-MM-DD). Sem valor, a anotação fica em "Sem data". */
  dueDate?: string | null;
  done: boolean;
  createdAt: number;
};

export type NoteStatus = "overdue" | "today" | "upcoming" | "nodate" | "done";

const DAY = 24 * 60 * 60 * 1000;

/** Hoje no fuso de quem está usando (AAAA-MM-DD). */
export function todayISO(now = new Date()) {
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${m}-${d}`;
}

export function noteStatus(note: InternalNote, today = todayISO()): NoteStatus {
  if (note.done) return "done";
  if (!note.dueDate) return "nodate";
  if (note.dueDate < today) return "overdue";
  return note.dueDate === today ? "today" : "upcoming";
}

const dayNumber = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d) / DAY;
};

/** Ex.: "Há 2 dias · 02/11", "Hoje · 04/11", "Amanhã · 05/11", "Em 3 dias · 07/11". */
export function noteDueLabel(dueDate: string | null | undefined, today = todayISO()) {
  if (!dueDate) return "Sem data";
  const diff = dayNumber(dueDate) - dayNumber(today);
  const [, m, d] = dueDate.split("-");
  const when =
    diff === 0
      ? "Hoje"
      : diff === 1
        ? "Amanhã"
        : diff === -1
          ? "Ontem"
          : diff < 0
            ? `Há ${Math.abs(diff)} dias`
            : `Em ${diff} dias`;
  return `${when} · ${d}/${m}`;
}
