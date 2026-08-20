# Adaptar todo o painel (SaaS) para mobile e tablet

Objetivo: deixar `/admin` e `/rotas` totalmente usáveis em telas de 360–430px (celular) e 768–1024px (tablet), sem alterar nenhuma funcionalidade ou regra de negócio. Apenas layout/CSS.

## 1. Casca do admin (`src/routes/admin.tsx`)

- Header: reduzir padding no mobile (`px-4`), manter apenas o botão do menu, o título curto e os ícones essenciais; agrupar "Loja", Configurações e Sair de forma compacta (ícones no mobile, texto a partir de `sm:`).
- Área de conteúdo: `px-4 py-6` no mobile, mantendo `sm:px-8 py-8` no desktop.
- Cabeçalho de página: transformar a linha "título + badge Sistema Online" em grid de duas colunas com truncamento; no mobile o badge "Sistema Online" fica abaixo ou é escondido para não espremer o título.
- Sidebar: em mobile continua em modo drawer (off-canvas); garantir que ao tocar num item o drawer feche.

## 2. Listas e tabelas densas

Aplicar o mesmo padrão em cada aba:

- Toda linha com texto + botões passa a `grid-cols-[minmax(0,1fr)_auto]` no mobile e `flex` a partir de `sm:`; textos ganham `min-w-0 truncate`, ícones `shrink-0`.
- Barras de filtro/busca: empilhar em coluna no mobile, campos com largura total; selects com `w-full sm:w-[120px]`.
- Grupos de botões de ação: quebrar em linha própria com `flex-wrap` e botões de altura uniforme; onde houver muitos botões (Rotas), usar ícones no mobile.

Abas envolvidas: Pedidos, Operação do Dia, Clientes, Produtos, Categorias, Despesas, Comparador, Follow-ups, Rotas de Entrega, Dashboard, Configurações.

## 3. Formulários e diálogos

- Diálogos (Novo Pedido, Novo Produto, Pedido por Link, Mensagem, Histórico do Cliente): no mobile ocupam quase a tela inteira (`w-[calc(100vw-1.5rem)] max-h-[92svh]`) com corpo rolável e rodapé de ações fixo e empilhado.
- Grids internos `sm:grid-cols-2/3` mantidos, mas com 1 coluna garantida no mobile e campos de altura confortável para toque (min. 44px).

## 4. Página `/rotas` (entregador)

- Cards de parada: reorganizar cabeçalho (nome/endereço/valor) em grid com truncamento; botões de ação (Maps, WhatsApp, Marcar como entregue) em largura total no mobile.
- Blocos de pagamento/parcelas: listas em coluna única, valores alinhados à esquerda, seções colapsadas por padrão como já é hoje.
- Tela de acesso por telefone: paddings e tamanho de campo ajustados ao mobile.

## 5. Verificação

Checar com navegador headless em 390px, 768px e 1024px as principais telas (Dashboard, Operação, Pedidos, Produtos, Rotas admin, /rotas) confirmando: nenhum scroll horizontal, nenhum texto cortado, botões clicáveis.

## Detalhes técnicos

- Somente classes Tailwind e estrutura JSX de apresentação; nenhuma alteração em serviços, hooks, RPCs ou tipos.
- Manter integralmente os tokens Charcoal Dark do admin e o tema claro das páginas públicas.
- Padrão obrigatório em linhas mistas: contêiner grid `grid-cols-[minmax(0,1fr)_auto]`, `min-w-0` nos textos, `shrink-0` nos ícones.
