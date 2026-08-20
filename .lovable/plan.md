# Novo checkout — UI premium com vida

Reconstrução visual completa de `/checkout`, mantendo 100% das informações, campos, regras de frete/parcelamento e a finalização via WhatsApp.

## Decisões (assumidas)

- Fluxo mantido em 4 etapas: Dados → Entrega → Pagamento → Resumo (nada de campos novos ou removidos).
- Identidade das áreas públicas: fundo claro `#f5f8fc`, cartões de vidro, marca Auravit, azul da marca com apoio em teal — porém com muito mais profundidade, cor e movimento que hoje.
- Resumo do pedido: coluna sticky no desktop e barra inferior expansível no mobile.

## O que muda visualmente

- **Cabeçalho com vida**: faixa de marca com logo, pílula "Compra segura", título grande e selos de confiança (entrega, atendimento humano, pagamento na entrega) em linha.
- **Barra de progresso premium**: trilha em gradiente azul→teal, marcador ativo com halo, etapas concluídas com check e clique para voltar; no mobile, barra fina animada + rótulo da etapa.
- **Cartões**: vidro branco translúcido, cantos 26px, fio de luz no topo, sombra difusa e leve glow colorido por etapa (azul para dados, teal para entrega, violeta-azulado para pagamento).
- **Campos**: labels flutuantes visuais, ícone à esquerda, foco com anel azul suave, erro com cor e microtremor.
- **Escolhas de entrega e pagamento**: viram cartões selecionáveis (radio-cards) com ícone, descrição e preço à direita, em vez de listas planas; parcelas do crédito em chips roláveis com o valor da parcela em destaque.
- **Resumo**: miniaturas dos produtos, linhas de subtotal/frete, total em tipografia grande com destaque, e CTA pill em gradiente azul→teal com ícone do WhatsApp e estado de carregamento.
- **Movimento**: transições suaves entre etapas (fade + slide), hover/press nos cartões, contagem animada do total quando muda, tudo discreto e sem exagero.
- **Estado vazio** do carrinho redesenhado no mesmo padrão.

## O que não muda

- Validações (nome, e-mail, telefone, CPF, CEP, endereço), cálculo de frete por cidade/bairro, regras de parcelamento com juros, persistência dos dados no localStorage e no cadastro do cliente, criação do pedido e mensagem enviada ao WhatsApp.

## Técnico

- Arquivo alvo: `src/routes/checkout.tsx` (reescrita da camada de apresentação; a lógica de estado, hooks e submissão é preservada).
- Reuso de `BrandMark` / `BrandBadge` de `src/components/auth/AuthCard.tsx`; se necessário, extração de pequenos subcomponentes de UI (`StepCard`, `ChoiceCard`, `Field`) no próprio arquivo de rota.
- Tokens/gradientes novos, se preciso, entram em `src/styles.css` (sem cores fixas soltas nos componentes).
- Responsivo: verificação em 390px, 768px e desktop com Playwright, sem overflow horizontal.
