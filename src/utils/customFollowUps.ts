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

export function newCustomFollowUpId() {
  return `cf_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}
