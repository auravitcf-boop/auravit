# Detalhe do pedido: opções para Produtos, Pagamento e Entrega

## O que muda (em todas as opções)
- **Produtos:** só a foto, o nome, o tipo (Caixa ou Ampola) e a quantidade. Sem o valor do item.
- **Pagamento:** tocar no cartão do pagamento já marca como pago. Tocar de novo desmarca. A chavinha sai.
- **Entrega:** mais limpa, com o tipo (Motoboy ou Transportadora) e o endereço organizados.
- **Copiar endereço:** só um ícone pequeno de copiar, sem o texto "Copiar endereço completo".
- O restante da tela (topo, código, valor, setinha dos detalhes, etapas, botão de baixo) continua igual.

## Opções que vou criar (imagens, com dados reais do pedido #AV6E519E)
1. **Linhas compactas:** um único cartão com duas linhas: "Pix · Pago" (toque para marcar) e "Motoboy" com o endereço logo abaixo, ícone de copiar à direita.
2. **Dois cartões + endereço:** Pagamento e Entrega lado a lado (o de pagamento fica com borda verde quando pago). Endereço em linha fina embaixo, com ícone de copiar.
3. **Seções abertas:** sem caixas, apenas seções separadas por linhas finas: Pagamento (botão em pílula "Marcar pago" / "Pago ✓"), Entrega e Endereço com ícone de copiar.

Os produtos aparecem do mesmo jeito em todas: em uma lista com a foto e o selo "Caixa · 1x".

## Depois da sua escolha
Aplico só a opção escolhida no detalhe do pedido e confiro no computador e no celular (360 px).

## Detalhes técnicos
- Maquetes em HTML + Playwright (tema escuro do admin, Manrope, foto real do produto), salvas como imagens em Files.
- Na implementação: `OrderDetailView.tsx` remove o preço do item, troca o `PaidToggle` pelo cartão clicável (mesma mutação, `role="button"` + `aria-pressed`, só admin) e reduz o botão de copiar a um ícone com o aviso "Endereço copiado".
