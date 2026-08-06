/**
 * Helpers server-only para a integração com o Google Contatos (People API).
 * Nunca importe este arquivo em componentes — apenas em *.functions.ts / rotas de API.
 */

const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const PEOPLE_API = "https://people.googleapis.com/v1";

export const GOOGLE_SCOPES = [
  "https://www.googleapis.com/auth/contacts",
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ");

export type GoogleSettingsRow = {
  id: number;
  client_id: string | null;
  client_secret: string | null;
  refresh_token: string | null;
  account_email: string | null;
  sync_enabled: boolean;
  oauth_state: string | null;
  last_sync_at: string | null;
  last_error: string | null;
};

async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin as any;
}

export async function readSettings(): Promise<GoogleSettingsRow | null> {
  const db = await admin();
  const { data, error } = await db
    .from("google_contacts_settings")
    .select("*")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as GoogleSettingsRow) ?? null;
}

export async function writeSettings(patch: Partial<GoogleSettingsRow>) {
  const db = await admin();
  const { error } = await db
    .from("google_contacts_settings")
    .upsert({ id: 1, ...patch }, { onConflict: "id" });
  if (error) throw new Error(error.message);
}

export function buildAuthUrl(clientId: string, redirectUri: string, state: string) {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GOOGLE_SCOPES,
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

async function postForm(body: Record<string, string>) {
  const res = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body).toString(),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Google OAuth [${res.status}]: ${text}`);
  return JSON.parse(text) as { access_token: string; refresh_token?: string; expires_in: number };
}

export async function exchangeCode(
  clientId: string,
  clientSecret: string,
  code: string,
  redirectUri: string,
) {
  return postForm({
    client_id: clientId,
    client_secret: clientSecret,
    code,
    grant_type: "authorization_code",
    redirect_uri: redirectUri,
  });
}

export async function getAccessToken(s: GoogleSettingsRow): Promise<string> {
  if (!s.client_id || !s.client_secret || !s.refresh_token) {
    throw new Error("Conta Google não conectada.");
  }
  const tok = await postForm({
    client_id: s.client_id,
    client_secret: s.client_secret,
    refresh_token: s.refresh_token,
    grant_type: "refresh_token",
  });
  return tok.access_token;
}

export async function fetchAccountEmail(accessToken: string): Promise<string | null> {
  const res = await fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { email?: string };
  return json.email ?? null;
}

/** Cria (ou atualiza) um contato na conta conectada. */
export async function createContact(
  accessToken: string,
  contact: { name: string; phone?: string; email?: string },
) {
  const res = await fetch(`${PEOPLE_API}/people:createContact`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      names: [{ givenName: contact.name }],
      phoneNumbers: contact.phone ? [{ value: contact.phone }] : [],
      emailAddresses: contact.email ? [{ value: contact.email }] : [],
    }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`People API [${res.status}]: ${text}`);
  return JSON.parse(text) as { resourceName: string };
}

export async function logSync(
  contact: { name: string; phone?: string },
  status: "success" | "error",
  message?: string,
) {
  try {
    const db = await admin();
    await db.from("google_contacts_sync_log").insert({
      contact_name: contact.name,
      contact_phone: contact.phone ?? null,
      status,
      message: message ?? null,
    });
  } catch (e) {
    console.error("Falha ao registrar log de sincronização", e);
  }
}

/** Verifica se o usuário autenticado é admin usando o client com RLS. */
export async function assertAdmin(supabase: any, userId: string) {
  const { data, error } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", userId)
    .eq("role", "admin")
    .maybeSingle();
  if (error || !data) throw new Error("Acesso restrito a administradores.");
}
