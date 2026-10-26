# Cupons: Seções + resumo

Opção escolhida: **3 · Seções + resumo**.

## O que muda
- **Formulário à esquerda, em 3 blocos numerados:**
  1. **Código e tipo:** código do cupom, com escolha Desconto % · Desconto R$ · Frete grátis, cada opção com ícone.
  2. **Valor e limite:** valor do desconto (some quando é frete grátis) e o botão de uso ilimitado, que mostra a quantidade quando está desligado.
  3. **Regras:** compra mínima e "vale para" (Qualquer entrega · Motoboy · Transportadora, com ícones).
- **Resumo à direita, que fica parado enquanto rola:** uma frase pronta, por exemplo "10% de desconto em compras a partir de R$ 500,00, só transportadora, uso ilimitado". Abaixo, a lista dos itens (tipo, valor, mínimo, entrega, limite) e o botão azul "Criar cupom".
- **Cupons já criados:** aparecem embaixo em cartões, com as mesmas ações de hoje (ativar/desativar e excluir).
- **No celular:** os blocos e o resumo ficam empilhados.
- Nenhuma regra de cupom muda.

## Detalhes técnicos
- Reescrever só o visual de `CouponsSection.tsx`, mantendo o mesmo estado, a validação e as mesmas chamadas de criar, ativar e excluir. Usar só as cores do tema.
- Ampliar a largura da janela onde ela é aberta, se precisar (`lg:max-w-5xl`).
- Conferir com Playwright em 1280 e 360 px.
