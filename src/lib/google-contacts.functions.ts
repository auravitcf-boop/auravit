import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  assertAdmin, buildAuthUrl, upsertContact, fetchAccountEmail,
  getAccessToken, logSync, readSettings, writeSettings,
} from "@/lib/google-contacts.server";

const contactSchema = z.object({
  name: z.string().min(1),
  phone: z.string().optional(),
  email: z.string().email().optional(),
  notes: z.string().optional(),
});


const credentialsSchema = z.object({
  clientId: z.string().min(10),
  clientSecret: z.string().min(10),
});

function originFromRequest() {
  const url = new URL(getRequest().url);
  return `${url.protocol}//${url.host}`;
}

/** Status da integração (nunca devolve segredos). */
export const getGoogleContactsStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const s = await readSettings();
    return {
      integrationType: s?.integration_type ?? "google_contacts",
      webhookUrl: s?.webhook_url ?? null,
      hasCredentials: !!(s?.client_id && s?.client_secret),
      connected: !!s?.refresh_token,
      accountEmail: s?.account_email ?? null,
      syncEnabled: s?.sync_enabled ?? true,
      lastSyncAt: s?.last_sync_at ?? null,
      lastError: s?.last_error ?? null,
      clientIdMasked: s?.client_id ? `${s.client_id.slice(0, 12)}…` : null,
      redirectUri: `${originFromRequest()}/api/public/google-contacts-callback`,
    };
  });

/** Atualiza o tipo de integração e configurações de Webhook. */
export const updateIntegrationSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({
    type: z.enum(["google_contacts", "webhook"]),
    webhookUrl: z.union([z.string().trim().url(), z.literal("")]).optional().nullable(),
  }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    await writeSettings({
      integration_type: data.type,
      webhook_url: data.webhookUrl || null,
    });
    return { ok: true };
  });

/** Salva o Client ID/Secret do app Google do cliente. */
export const saveGoogleCredentials = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => credentialsSchema.parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    await writeSettings({
      client_id: data.clientId.trim(),
      client_secret: data.clientSecret.trim(),
      last_error: null,
    });
    return { ok: true };
  });

/** Gera a URL de consentimento do Google. */
export const startGoogleAuthorization = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const s = await readSettings();
    if (!s?.client_id) throw new Error("Cadastre o Client ID e o Client Secret antes de conectar.");
    const state = crypto.randomUUID();
    await writeSettings({ oauth_state: state });
    const redirectUri = `${originFromRequest()}/api/public/google-contacts-callback`;
    return { url: buildAuthUrl(s.client_id, redirectUri, state), redirectUri };
  });

/** Liga/desliga a sincronização automática. */
export const setGoogleSyncEnabled = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ enabled: z.boolean() }).parse(d))
  .handler(async ({ data, context }) => {
    await assertAdmin(context.supabase, context.userId);
    await writeSettings({ sync_enabled: data.enabled });
    return { ok: true };
  });

/** Desconecta a conta Google (mantém as credenciais do app). */
export const disconnectGoogleContacts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    await writeSettings({ refresh_token: null, account_email: null, oauth_state: null, last_error: null });
    return { ok: true };
  });

/** Cria um contato de teste para validar a conexão. */
export const testGoogleContacts = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertAdmin(context.supabase, context.userId);
    const s = await readSettings();
    if (!s) throw new Error("Configuração não encontrada.");
    
    const testData = { name: "Auravit • Teste de conexão", phone: "+55 11 90000-0000" };

    if (s.integration_type === "webhook" && s.webhook_url) {
      try {
        const res = await fetch(s.webhook_url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "test_sync",
            timestamp: new Date().toISOString(),
            data: testData,
          }),
        });
        if (!res.ok) throw new Error(`Webhook [${res.status}]: ${await res.text()}`);
        await writeSettings({ last_sync_at: new Date().toISOString(), last_error: null });
        await logSync(testData, "success", "Teste de Webhook manual");
        return { ok: true };
      } catch (e: any) {
        const msg = String(e?.message ?? e);
        await writeSettings({ last_error: msg });
        await logSync(testData, "error", msg);
        throw new Error(msg);
      }
    }

    try {
      const token = await getAccessToken(s);
      const email = await fetchAccountEmail(token);
      await upsertContact(token, testData);
      await writeSettings({
        account_email: email ?? s.account_email,
        last_sync_at: new Date().toISOString(),
        last_error: null,
      });
      await logSync(testData, "success", "Teste manual");
      return { ok: true, accountEmail: email ?? s.account_email };
    } catch (e: any) {
      const msg = String(e?.message ?? e);
      await writeSettings({ last_error: msg });
      await logSync({ name: "Teste de conexão" }, "error", msg);
      throw new Error(msg);
    }
  });

/** Sincroniza um contato. Chamada em background ao criar cliente/conta. */
export const syncToGoogleContacts = createServerFn({ method: "POST" })
  .inputValidator((d) => contactSchema.parse(d))
  .handler(async ({ data }) => {
    const s = await readSettings();
    if (!s || !s.sync_enabled) {
      return { success: false, message: "Sincronização desativada" };
    }

    if (s.integration_type === "webhook" && s.webhook_url) {
      try {
        const res = await fetch(s.webhook_url, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            event: "contact_sync",
            timestamp: new Date().toISOString(),
            data,
          }),
        });
        if (!res.ok) throw new Error(`Webhook [${res.status}]: ${await res.text()}`);
        await writeSettings({ last_sync_at: new Date().toISOString(), last_error: null });
        await logSync(data, "success", "Sincronizado via Webhook");
        return { success: true, message: "Webhook disparado" };
      } catch (e: any) {
        const msg = String(e?.message ?? e);
        await writeSettings({ last_error: msg });
        await logSync(data, "error", `Falha no Webhook: ${msg}`);
        return { success: false, message: msg };
      }
    }

    if (!s?.refresh_token) {
      return { success: false, message: "Google Contatos não conectado" };
    }

    try {
      const token = await getAccessToken(s);
      await upsertContact(token, data);
      await writeSettings({ last_sync_at: new Date().toISOString(), last_error: null });
      await logSync(data, "success");
      return { success: true, message: "Contato sincronizado" };
    } catch (e: any) {
      const msg = String(e?.message ?? e);
      console.error("Falha ao sincronizar com Google Contatos:", msg);
      await writeSettings({ last_error: msg });
      await logSync(data, "error", msg);
      return { success: false, message: msg };
    }
  });
