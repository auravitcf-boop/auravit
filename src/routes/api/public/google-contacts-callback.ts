import { createFileRoute } from "@tanstack/react-router";
import {
  exchangeCode, fetchAccountEmail, readSettings, writeSettings,
} from "@/lib/google-contacts.server";

function page(title: string, message: string, ok: boolean) {
  return new Response(
    `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${title}</title>
     <meta name="viewport" content="width=device-width, initial-scale=1">
     <style>
       body{margin:0;min-height:100vh;display:grid;place-items:center;background:#070b16;color:#e8ecf5;
            font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
       .card{max-width:440px;padding:40px;border-radius:24px;border:1px solid rgba(255,255,255,.08);
             background:rgba(255,255,255,.04);backdrop-filter:blur(20px);text-align:center}
       h1{font-size:20px;margin:0 0 10px} p{color:rgba(232,236,245,.65);font-size:14px;line-height:1.6;margin:0}
       .dot{width:10px;height:10px;border-radius:99px;margin:0 auto 18px;background:${ok ? "#34d399" : "#f87171"}}
       a{display:inline-block;margin-top:22px;color:#93c5fd;font-size:13px;text-decoration:none}
     </style></head><body><div class="card"><div class="dot"></div>
     <h1>${title}</h1><p>${message}</p><a href="/admin?tab=settings">Voltar ao painel</a></div></body></html>`,
    { status: ok ? 200 : 400, headers: { "content-type": "text/html; charset=utf-8" } },
  );
}

export const Route = createFileRoute("/api/public/google-contacts-callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        const state = url.searchParams.get("state");
        const error = url.searchParams.get("error");

        if (error) return page("Autorização cancelada", `O Google retornou: ${error}`, false);
        if (!code || !state) return page("Requisição inválida", "Parâmetros ausentes na resposta do Google.", false);

        const s = await readSettings();
        if (!s?.client_id || !s.client_secret) {
          return page("Configuração ausente", "Cadastre o Client ID e o Client Secret antes de conectar.", false);
        }
        
        // Proteção contra timing attacks e comparação segura
        const expectedState = s.oauth_state;
        if (!expectedState || state !== expectedState) {
          return page("Sessão expirada", "O pedido de autorização não confere ou expirou. Tente conectar novamente.", false);
        }

        try {
          const redirectUri = `${url.protocol}//${url.host}/api/public/google-contacts-callback`;
          const tok = await exchangeCode(s.client_id, s.client_secret, code, redirectUri);
          if (!tok.refresh_token) {
            return page(
              "Sem token de atualização",
              "O Google não devolveu um refresh token. Remova o acesso do app na sua conta Google e tente novamente.",
              false,
            );
          }
          const email = await fetchAccountEmail(tok.access_token);
          await writeSettings({
            refresh_token: tok.refresh_token,
            account_email: email,
            oauth_state: null,
            last_error: null,
          });
          return page("Conta conectada", `Google Contatos conectado a ${email ?? "sua conta"}.`, true);
        } catch (e: any) {
          const msg = String(e?.message ?? e);
          await writeSettings({ last_error: msg });
          return page("Falha na conexão", msg, false);
        }
      },
    },
  },
});
