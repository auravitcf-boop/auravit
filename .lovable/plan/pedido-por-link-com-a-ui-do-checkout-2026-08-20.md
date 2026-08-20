# Pedido por Link com a UI do Checkout

Aplicar na página do link do pedido (`/pedido/<token>`) exatamente o mesmo design da tela de checkout, sem acrescentar nem remover informações.

## Situação atual

A página do link usa um visual antigo: fundo cinza `#F8F9FA`, cores azuis fixas (`#3B82F6`), cabeçalho simples com logo centralizada, indicador de etapas em bolinhas numeradas e blocos empilhados numa coluna única. O checkout usa outro sistema visual: layout dividido em duas colunas (resumo fixo à esquerda com total em destaque, itens e valores; painel de etapas à direita), fundo `#f6f8fa`/branco, tipografia display, cantos arredondados, linhas de seleção para entrega e pagamento e menu suspenso de parcelas.

## O que será feito

- Reconstruir a apresentação da página do link com a mesma estrutura do checkout:
  - Painel lateral esquerdo (empilhado no topo em celular, com resumo recolhível) mostrando logo, total do pedido, valor da parcela quando for crédito, subtotal/frete/taxas e a lista de itens do pedido.
  - Painel direito com as mesmas etapas que a página já tem hoje (Resumo, Dados, Pagamento) usando o mesmo estilo de indicador de etapa, campos, linhas de seleção e botões do checkout.
  - Tela final de confirmação no mesmo estilo visual.
- Manter idênticos: os campos existentes, as opções de pagamento, o cálculo de parcelas/taxas, a confirmação do pedido pelo token e todas as mensagens.
- Nenhum campo, seção, texto informativo ou funcionalidade nova será adicionada.

## Detalhes técnicos

- Arquivo alterado: `src/routes/pedido.$token.tsx` (apenas camada de apresentação).
- Reaproveitar as classes e a composição de `src/routes/checkout.tsx`: grade `lg:grid-cols-[0.9fr_1.1fr]`, `bg-[#f6f8fa]` no aside, `bg-white` no painel principal, cabeçalho mobile com resumo recolhível, tokens semânticos (`text-foreground`, `text-muted-foreground`, `primary`) no lugar dos hex fixos `#3B82F6`/`#15171A`/`#A1A7AE`.
- Trocar o `RadioGroup` de pagamento pelas linhas de seleção do checkout, mantendo o `Select` de parcelas já existente.
- Sem mudanças em `src/services/order-links.ts`, RPCs, banco de dados ou lógica de cálculo.
