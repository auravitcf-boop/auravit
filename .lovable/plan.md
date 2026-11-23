# Pedidos: novas opções próximas do layout antigo (cartões em 2 colunas)

## Objetivo
Gerar 3 imagens de opções bem próximas da tela antiga (cartões em 2 colunas, agrupados por mês, com código #AV, data, nome, selo de WhatsApp, cidade, produtos, valor e ícones de ação). Se nenhuma agradar, voltar exatamente ao layout antigo.

## Opções em imagem
1. **Antiga refinada** — mesmos cartões, com status mais visível (faixa colorida fina à esquerda do cartão) e valor maior.
2. **Antiga + resumo do dia** — mesmos cartões, com a barra curta de números (Hoje, Em entrega, Aguardando) acima do mês.
3. **Antiga compacta** — mesmos cartões, mais baixos (produtos e cidade na mesma linha), cabendo mais pedidos por tela.
4. **Igual à imagem** — restaurar o layout antigo sem mudanças.

## Depois da escolha
- Aplicar a opção escolhida na lista de Pedidos, mantendo status editável, menu de mensagens, link, ver resumo, editar e excluir.
- Em celular: 1 coluna, sem rolagem horizontal (testar 320/360/390 px).

## Detalhes técnicos
- Para restaurar, recuperar a versão anterior da lista em `OrdersTab.tsx` pelo histórico do git (antes do commit `f5433baf`), preservando correções posteriores.
- `DaySummary` só permanece na opção 2.
