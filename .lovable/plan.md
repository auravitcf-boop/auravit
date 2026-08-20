# Google Contatos: remover sincronização automática e usar ícone manual

Hoje o projeto tem uma sincronização automática com o Google Contatos (via OAuth/webhook), disparada ao salvar clientes, no checkout e no cadastro. Vamos remover tudo isso e deixar apenas um **ícone clicável na lista de Clientes**.

## Como vai ficar

Na lista de **Clientes**, cada linha ganha um ícone de contato ao lado das ações:

- **Ícone cinza**: cliente ainda não está no Google Contatos. Ao clicar, abre o Google Contatos em nova aba com nome, telefone, e-mail e endereço pré-preenchidos, e marca o cliente como salvo.
- **Ícone azul com selo**: já registrado. Ao clicar, abre o Google Contatos. Clicando no ícone com o menu de ações é possível desmarcar, caso o contato tenha sido excluído lá.

Tooltip mostra o estado ("Salvar no Google Contatos" / "Salvo no Google Contatos em <data>").

Nenhum envio automático acontece: o contato só vai para o Google quando você clicar.

## O que será removido

- Tela de configuração da integração do Google Contatos em **Configurações**.
- Chamadas automáticas de sincronização ao salvar cliente, finalizar checkout e criar conta.
- Fluxo de OAuth/webhook do servidor e a rota pública de callback.
- Tabelas de configuração e de log de sincronização, junto com credenciais armazenadas.

## Detalhes técnicos

Remoções:
- `src/lib/google-contacts.functions.ts`, `src/lib/google-contacts.server.ts` e `src/routes/api/public/google-contacts-callback.ts`.
- Imports/uso de `syncToGoogleContacts` em `src/services/db.ts`, `src/routes/checkout.tsx` e `src/routes/auth.tsx`.
- Bloco da integração em `src/components/admin/SettingsTab.tsx` (incluindo a query `ln-status`).
- Migração para dropar `public.google_contacts_settings` e `public.google_contacts_sync_log` e as colunas `google_sync_status` e `google_sync_error` de `public.clients`.

Manutenções/adições:
- Manter em `public.clients` as colunas `google_contact_id` e `last_google_sync_at`, reaproveitadas como marcação manual.
- `src/types/index.ts`: campos opcionais `googleContactId` e `googleSyncedAt` no tipo `Client`; mapear em `src/services/db.ts` (leitura/gravação) e adicionar `setClientGoogleContact(clientId, syncedAt | null)`.
- Novo `src/components/admin/GoogleContactButton.tsx`: monta a URL (`https://contacts.google.com/new?...` com os dados do cliente, ou `https://contacts.google.com/person/<id>` quando houver id), abre em nova aba e alterna a marcação.
- `src/components/admin/ClientsTab.tsx`: renderizar o botão na linha do cliente, no padrão visual Charcoal Dark das demais ações.

Nenhuma outra lógica de clientes, pedidos ou checkout é alterada.
