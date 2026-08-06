import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2, Copy, ExternalLink, KeyRound, Link2, Loader2,
  PlugZap, RefreshCw, ShieldCheck, Unplug, AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  disconnectGoogleContacts, getGoogleContactsStatus, saveGoogleCredentials,
  setGoogleSyncEnabled, startGoogleAuthorization, testGoogleContacts,
  updateIntegrationSettings,
} from "@/lib/google-contacts.functions";

const CARD =
  "relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-white/[0.06] to-white/[0.02] p-6 shadow-[0_24px_60px_-24px_rgba(0,0,0,0.6)] backdrop-blur-xl sm:p-7";

export function SettingsTab() {
  const qc = useQueryClient();
  const fetchStatus = useServerFn(getGoogleContactsStatus);
  const saveCreds = useServerFn(saveGoogleCredentials);
  const startAuth = useServerFn(startGoogleAuthorization);
  const toggleSync = useServerFn(setGoogleSyncEnabled);
  const disconnect = useServerFn(disconnectGoogleContacts);
  const testConn = useServerFn(testGoogleContacts);
  const updateSettings = useServerFn(updateIntegrationSettings);

  const [webhookUrl, setWebhookUrl] = useState("");

  const { data: status, isLoading, error } = useQuery({
    queryKey: ["google-contacts-status"],
    queryFn: async () => {
      const res = await fetchStatus();
      if (res.webhookUrl) setWebhookUrl(res.webhookUrl);
      return res;
    },
    retry: false,
  });

  const [clientId, setClientId] = useState("");
  const [clientSecret, setClientSecret] = useState("");

  const invalidate = () => qc.invalidateQueries({ queryKey: ["google-contacts-status"] });

  const mSave = useMutation({
    mutationFn: () => saveCreds({ data: { clientId, clientSecret } }),
    onSuccess: () => { setClientSecret(""); invalidate(); toast.success("Credenciais salvas"); },
    onError: (e: any) => toast.error(e?.message ?? "Não foi possível salvar"),
  });

  const mConnect = useMutation({
    mutationFn: () => startAuth(),
    onSuccess: (r: any) => { window.location.href = r.url; },
    onError: (e: any) => toast.error(e?.message ?? "Falha ao iniciar a conexão"),
  });

  const mTest = useMutation({
    mutationFn: () => testConn(),
    onSuccess: () => { invalidate(); toast.success("Conexão validada — contato de teste criado"); },
    onError: (e: any) => toast.error(e?.message ?? "Falha no teste"),
  });

  const mDisconnect = useMutation({
    mutationFn: () => disconnect(),
    onSuccess: () => { invalidate(); toast.success("Conta desconectada"); },
    onError: (e: any) => toast.error(e?.message ?? "Falha ao desconectar"),
  });

  const mToggle = useMutation({
    mutationFn: (enabled: boolean) => toggleSync({ data: { enabled } }),
    onSuccess: () => invalidate(),
    onError: (e: any) => toast.error(e?.message ?? "Falha ao atualizar"),
  });

  const mUpdateType = useMutation({
    mutationFn: (type: "google_contacts" | "webhook") => updateSettings({ data: { type, webhookUrl: type === "webhook" ? webhookUrl : status?.webhookUrl } }),
    onSuccess: () => { invalidate(); toast.success("Tipo de integração atualizado"); },
    onError: (e: any) => toast.error(e?.message ?? "Falha ao atualizar"),
  });

  const mSaveWebhook = useMutation({
    mutationFn: () => updateSettings({ data: { type: "webhook", webhookUrl } }),
    onSuccess: () => { invalidate(); toast.success("Webhook salvo"); },
    onError: (e: any) => toast.error(e?.message ?? "URL inválida ou falha ao salvar"),
  });

  const mTriggerTest = useMutation({
    mutationFn: () => testConn(),
    onSuccess: () => { invalidate(); toast.success("Webhook de teste disparado!"); },
    onError: (e: any) => toast.error(e?.message ?? "Falha ao disparar webhook"),
  });

  if (isLoading) {
    return (
      <div className="grid min-h-[40vh] place-items-center text-sm text-white/50">
        <span className="inline-flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" /> Carregando integrações…</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className={CARD}>
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 text-amber-300" />
          <div>
            <h2 className="font-display text-lg text-white">Não foi possível carregar</h2>
            <p className="mt-1 text-sm text-white/60">{(error as any)?.message ?? "Erro desconhecido."}</p>
          </div>
        </div>
      </div>
    );
  }

  const connected = !!status?.connected;

  return (
    <div className="flex flex-col gap-6">
      {/* Seletor de Tipo */}
      <section className={CARD}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="icon-tile grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.05]">
              <RefreshCw className="h-5 w-5 text-white/80" />
            </span>
            <div>
              <h2 className="font-display text-lg leading-tight text-white">Método de Sincronização</h2>
              <p className="text-[13px] text-white/55">Escolha como deseja receber os dados de novos clientes.</p>
            </div>
          </div>
          <div className="flex gap-1 rounded-2xl bg-black/20 p-1">
            <button
              onClick={() => mUpdateType.mutate("google_contacts")}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                status?.integrationType === "google_contacts"
                  ? "bg-brand text-white shadow-lg"
                  : "text-white/40 hover:text-white/70"
              }`}
            >
              Google Contatos
            </button>
            <button
              onClick={() => mUpdateType.mutate("webhook")}
              className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
                status?.integrationType === "webhook"
                  ? "bg-brand text-white shadow-lg"
                  : "text-white/40 hover:text-white/70"
              }`}
            >
              Webhook
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[1.15fr_0.85fr]">
        {/* Google Contatos Section (only visible if selected) */}
        {status?.integrationType === "google_contacts" && (
          <section className={CARD}>
            <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-brand/20 blur-3xl" />
            <div className="relative">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <span className="icon-tile grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.05]">
                    <PlugZap className="h-5 w-5 text-white/80" />
                  </span>
                  <div>
                    <h2 className="font-display text-lg leading-tight text-white">Google Contatos</h2>
                    <p className="text-[13px] text-white/55">Sincronização direta com sua conta Google.</p>
                  </div>
                </div>
                <StatusPill connected={connected} />
              </div>

              <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
                {connected ? (
                  <>
                    <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/40">Conta ativa</div>
                    <div className="mt-1.5 flex items-center gap-2 text-[15px] text-white">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      {status?.accountEmail ?? "Conta Google conectada"}
                    </div>
                    {status?.lastSyncAt && (
                      <p className="mt-2 text-[12.5px] text-white/45">
                        Última sincronização: {new Date(status.lastSyncAt).toLocaleString("pt-BR")}
                      </p>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-white/60">
                    Cadastre as credenciais e conecte sua conta para habilitar a sincronização.
                  </p>
                )}

                {status?.lastError && (
                  <p className="mt-3 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3 py-2 text-[12.5px] text-rose-200">
                    {status.lastError}
                  </p>
                )}

                <div className="mt-5 flex flex-wrap gap-2">
                  <Button
                    onClick={() => mConnect.mutate()}
                    disabled={!status?.hasCredentials || mConnect.isPending}
                    className="rounded-full"
                  >
                    {mConnect.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Link2 className="mr-2 h-4 w-4" />}
                    {connected ? "Reconectar conta" : "Conectar conta Google"}
                  </Button>
                  {connected && (
                    <>
                      <Button variant="outline" className="rounded-full" onClick={() => mTest.mutate()} disabled={mTest.isPending}>
                        {mTest.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                        Testar conexão
                      </Button>
                      <Button variant="ghost" className="rounded-full text-rose-300 hover:text-rose-200" onClick={() => mDisconnect.mutate()} disabled={mDisconnect.isPending}>
                        <Unplug className="mr-2 h-4 w-4" /> Desconectar
                      </Button>
                    </>
                  )}
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] px-5 py-4">
                <div>
                  <div className="text-sm font-medium text-white">Sincronização automática</div>
                  <p className="text-[12.5px] text-white/50">Criar contato no Google ao cadastrar cliente ou nova conta.</p>
                </div>
                <Switch
                  checked={!!status?.syncEnabled}
                  onCheckedChange={(v) => mToggle.mutate(v)}
                  disabled={mToggle.isPending}
                />
              </div>
            </div>
          </section>
        )}

        {/* Webhook Section (only visible if selected) */}
        {status?.integrationType === "webhook" && (
          <section className={CARD}>
            <div className="pointer-events-none absolute -right-16 -top-20 h-52 w-52 rounded-full bg-brand/20 blur-3xl" />
            <div className="relative">
              <div className="flex items-center gap-3">
                <span className="icon-tile grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.05]">
                  <Link2 className="h-5 w-5 text-white/80" />
                </span>
                <div>
                  <h2 className="font-display text-lg leading-tight text-white">Configuração de Webhook (Zapier/Make)</h2>
                  <p className="text-[13px] text-white/55">Envie os dados dos clientes para o Zapier ou qualquer outro serviço.</p>
                </div>
              </div>

              <div className="mt-6 space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-[12.5px] text-white/70">URL do Webhook</Label>
                  <Input
                    value={webhookUrl}
                    onChange={(e) => setWebhookUrl(e.target.value)}
                    placeholder="https://hooks.zapier.com/hooks/catch/..."
                  />
                  <p className="text-[11px] text-white/40">
                    O Auravit enviará um POST JSON (compatível com Zapier Webhook) com os dados do contato.
                  </p>
                </div>
                <Button
                  className="w-full rounded-full"
                  onClick={() => mSaveWebhook.mutate()}
                  disabled={!webhookUrl || mSaveWebhook.isPending}
                >
                  {mSaveWebhook.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
                  Salvar Webhook
                </Button>
                
                <Button
                  variant="outline"
                  className="w-full rounded-full border-brand/30 text-brand hover:bg-brand/5"
                  onClick={() => mTriggerTest.mutate()}
                  disabled={!status?.syncEnabled || mTriggerTest.isPending}
                >
                  {mTriggerTest.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                  Disparar Webhook de Teste
                </Button>
              </div>

              <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/40">Sincronização Ativa</div>
                <div className="mt-1.5 flex items-center gap-2 text-[15px] text-white">
                  <CheckCircle2 className={`h-4 w-4 ${status?.syncEnabled ? "text-emerald-400" : "text-white/20"}`} />
                  {status?.syncEnabled ? "Sincronização habilitada" : "Sincronização pausada"}
                </div>
                {status?.lastSyncAt && (
                  <p className="mt-2 text-[12.5px] text-white/45">
                    Último envio: {new Date(status.lastSyncAt).toLocaleString("pt-BR")}
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Credenciais Google (only visible if Google Contacts selected) */}
        {status?.integrationType === "google_contacts" && (
          <section className={CARD}>
            <div className="relative">
              <div className="flex items-center gap-3">
                <span className="icon-tile grid h-11 w-11 place-items-center rounded-2xl border border-white/10 bg-white/[0.05]">
                  <KeyRound className="h-5 w-5 text-white/80" />
                </span>
                <div>
                  <h2 className="font-display text-lg leading-tight text-white">Credenciais do app Google</h2>
                  <p className="text-[13px] text-white/55">Cadastre as credenciais do seu projeto no Google Cloud.</p>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                <div className="space-y-1.5">
                  <Label className="text-[12.5px] text-white/70">Client ID</Label>
                  <Input
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    placeholder={status?.clientIdMasked ?? "748630413604-q91kd213plruu6u82arlalismh9i78jf.apps.googleusercontent.com"}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-[12.5px] text-white/70">Client Secret</Label>
                  <Input
                    type="password"
                    value={clientSecret}
                    onChange={(e) => setClientSecret(e.target.value)}
                    placeholder={status?.hasCredentials ? "•••••••••• (salvo)" : "GOCSPX-…"}
                  />
                </div>
                <Button
                  className="w-full rounded-full"
                  variant="outline"
                  onClick={() => mSave.mutate()}
                  disabled={!clientId || !clientSecret || mSave.isPending}
                >
                  {mSave.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
                  Salvar credenciais
                </Button>
              </div>

              <div className="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/40">
                  URI de redirecionamento autorizado
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <code className="min-w-0 flex-1 truncate rounded-lg border border-white/10 bg-black/30 px-2.5 py-1.5 text-[12px] text-white/75">
                    {status?.redirectUri}
                  </code>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8 shrink-0"
                    onClick={() => {
                      navigator.clipboard.writeText(status?.redirectUri ?? "");
                      toast.success("URI copiada");
                    }}
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </Button>
                </div>
                <p className="mt-3 text-[12.5px] leading-relaxed text-white/50">
                  Cole essa URI em <strong className="text-white/70">Credenciais → OAuth 2.0</strong> no Google Cloud e
                  habilite a <strong className="text-white/70">People API</strong> no projeto.
                </p>
                <a
                  href="https://console.cloud.google.com/apis/credentials"
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] text-sky-300 hover:text-sky-200"
                >
                  Abrir Google Cloud Console <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}

function StatusPill({ connected }: { connected: boolean }) {
  return (
    <span
      className={`status-pill inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-medium ${
        connected
          ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
          : "border-white/15 bg-white/[0.05] text-white/55"
      }`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${connected ? "bg-emerald-400" : "bg-white/40"}`} />
      {connected ? "Conectado" : "Não conectado"}
    </span>
  );
}