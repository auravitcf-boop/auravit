# Contatos do Google na lista de Clientes

Adicionar em **Clientes** um ícone clicável que mostra se aquele contato já existe no Google Contatos e permite abri-lo/criá-lo em uma nova aba.

## Como vai funcionar

Cada linha da lista de clientes ganha um ícone de contato ao lado dos botões de ação:

- **Cinza (não sincronizado)**: cliente ainda não está no Google Contatos. Ao clicar, abre o Google Contatos em nova aba já com nome, telefone, e-mail e endereço preenchidos; ao voltar, o cliente é marcado como sincronizado.
- **Azul/verde com selo (sincronizado)**: já foi criado. Ao clicar, abre o contato correspondente no Google Contatos. Um toque longo/menu permite desmarcar caso tenha sido excluído lá.

Tooltip explica o estado ("Salvo no Google Contatos em 20/08/2026" ou "Salvar no Google Contatos").

## Sobre a integração automática

Você escolheu integração real com o Google. Importante: a plataforma não oferece um conector pronto para o **Google Contatos (People API)**. Para criar o contato de forma 100% automática, seria necessário cadastrar um app próprio no Google Cloud (OAuth Client ID + Secret) e passar pela verificação do Google para o escopo de contatos — processo que depende de aprovação externa.

Por isso o plano é entregue em duas fases:

**Fase 1 (agora, funciona imediatamente)**
Ícone clicável + abertura do Google Contatos com os dados pré-preenchidos + registro no banco de quem já foi sincronizado. Um clique salva o contato.

**Fase 2 (opcional, depois)**
Criação automática via People API, com botão "Conectar Google" no admin e sincronização em lote. Só faz sentido depois que você tiver as credenciais do Google Cloud. Se quiser seguir, é só pedir e eu detalho os passos.

## Detalhes técnicos

- Migração: colunas `google_contact_synced_at` (timestamptz, nullable) e `google_contact_id` (text, nullable) em `public.clients`, com os GRANTs já usados na tabela.
- `src/types/index.ts`: campos opcionais `googleContactSyncedAt` e `googleContactId` no tipo `Client`.
- `src/services/db.ts`: mapear os novos campos no read/upsert e adicionar `setClientGoogleSync(clientId, syncedAt | null)`.
- Novo `src/components/admin/GoogleContactButton.tsx`: monta a URL do Google Contatos (`https://contacts.google.com/new?...` com nome, telefone, e-mail e endereço; ou `https://contacts.google.com/person/<id>` quando houver id), abre em nova aba e alterna o estado de sincronização.
- `src/components/admin/ClientsTab.tsx`: renderizar o botão na linha do cliente e no cabeçalho do diálogo de edição, no padrão Charcoal Dark já usado nas outras ações.

Nenhuma lógica existente de clientes ou pedidos é alterada.
