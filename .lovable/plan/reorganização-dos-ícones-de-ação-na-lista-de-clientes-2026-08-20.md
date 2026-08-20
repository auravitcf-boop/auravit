# Reorganização dos ícones de ação na lista de clientes

## Objetivo
Reduzir a poluição visual na linha de cada cliente na tela `/admin/clientes`, mantendo as ações principais à mostra e agrupando as secundárias em um menu compacto.

## Estado atual
Cada linha exibe cinco ícones de ação lado a lado: WhatsApp, Google Contatos, Histórico, Editar e Excluir. Isso gera uma barra de ícones densa e dificulta a leitura rápida da lista.

## Proposta
1. Manter sempre visíveis apenas os dois ícones de maior uso:
   - WhatsApp (iniciar conversa)
   - Editar (abrir cadastro do cliente)
2. Agrupar as demais ações em um menu dropdown "Mais ações" (três pontos verticais) ao final da linha:
   - Google Contatos (com status salvo/não salvo)
   - Histórico de pedidos
   - Excluir cliente (com confirmação, como já existe hoje)
3. Preservar todos os comportamentos atuais:
   - WhatsApp abre o chat
   - Google Contatos abre o link e marca/desmarca com clique direito
   - Histórico abre o modal de pedidos
   - Editar e Excluir mantêm seus fluxos
4. Ajustar espaçamentos e tamanhos para manter alinhamento limpo e responsivo.

## Arquivos envolvidos
- `src/components/admin/ClientsTab.tsx`
- `src/components/admin/GoogleContactButton.tsx` (manter comportamento, apenas mover para dentro do menu)
- Componente de menu dropdown do shadcn/ui já disponível no projeto (`DropdownMenu`)

## Critério de aceitação
A lista de clientes deve apresentar no máximo três elementos na barra de ações de cada linha: WhatsApp, Editar e o menu "Mais ações". Todas as funções atuais continuam acessíveis.
