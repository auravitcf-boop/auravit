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
  integration_type: 'google_contacts' | 'webhook';
  webhook_url: string | null;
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

/** Busca um contato existente pelo telefone ou e-mail para evitar duplicidade. */
export async function findContact(
  accessToken: string,
  query: { phone?: string; email?: string }
): Promise<string | null> {
  if (!query.phone && !query.email) return null;

  const searchTerms = [query.phone, query.email].filter(Boolean).join(" ");
  const params = new URLSearchParams({
    readMask: "names,phoneNumbers,emailAddresses",
    query: searchTerms,
  });

  const res = await fetch(`${PEOPLE_API}/people:searchContacts?${params.toString()}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (!res.ok) return null;
  const json = await res.json() as { results?: Array<{ person: { resourceName: string } }> };
  
  // Retorna o resourceName do primeiro resultado encontrado, se houver
  return json.results?.[0]?.person?.resourceName ?? null;
}

/** Cria (ou atualiza se já existir) um contato na conta conectada. */
export async function upsertContact(
  accessToken: string,
  contact: { name: string; phone?: string; email?: string; notes?: string }
) {
  // Limpar telefone para identificar últimos 4 dígitos: Victor # 4851
  const cleanPhone = (contact.phone || "").replace(/[^\d]/g, "");
  const last4 = cleanPhone.slice(-4);
  const patternName = last4 ? `${contact.name} # ${last4}` : contact.name;

  const existingResourceName = await findContact(accessToken, { phone: contact.phone, email: contact.email });

  const body = {
    names: [{ givenName: patternName }],
    phoneNumbers: contact.phone ? [{ value: contact.phone }] : [],
    emailAddresses: contact.email ? [{ value: contact.email }] : [],
    biographies: contact.notes ? [{ value: contact.notes, contentType: "TEXT_PLAIN" }] : [],
  };


  if (existingResourceName) {
    // Atualiza contato existente
    // Para atualizar, precisamos primeiro pegar o etag
    const getRes = await fetch(`${PEOPLE_API}/${existingResourceName}?personFields=metadata`, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!getRes.ok) throw new Error(`Falha ao obter contato para atualização: ${await getRes.text()}`);
    const existingPerson = await getRes.json() as { etag: string };

    const updateRes = await fetch(`${PEOPLE_API}/${existingResourceName}:updateContact?updatePersonFields=names,phoneNumbers,emailAddresses,biographies`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        etag: existingPerson.etag,
        ...body
      }),
    });
    const text = await updateRes.text();
    if (!updateRes.ok) throw new Error(`People API Update [${updateRes.status}]: ${text}`);
    return JSON.parse(text) as { resourceName: string };
  } else {
    // Cria novo contato
    const createRes = await fetch(`${PEOPLE_API}/people:createContact`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });
    const text = await createRes.text();
    if (!createRes.ok) throw new Error(`People API Create [${createRes.status}]: ${text}`);
    return JSON.parse(text) as { resourceName: string };
  }
}

export async function logSync(
  contact: { name: string; phone?: string },
  status: "success" | "error",
  message?: string,
) {
  try {
    const db = await admin();
    // Sanitização básica antes de logar
    const safeName = (contact.name || "Sem Nome").slice(0, 80);
    const safePhone = (contact.phone || "").replace(/[^\d+]/g, "").slice(0, 20);
    const safeMsg = (message || "").slice(0, 500);

    await db.from("google_contacts_sync_log").insert({
      contact_name: safeName,
      contact_phone: safePhone || null,
      status,
      message: safeMsg || null,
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
