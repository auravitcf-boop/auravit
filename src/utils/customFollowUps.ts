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
