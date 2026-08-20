# Checkout com o mesmo estilo das telas de conta

Aplicar no `/checkout` a mesma linguagem visual das telas "Criar conta", "Acessar conta" e "Área exclusiva": fundo claro `#f5f8fc` com brilhos suaves (azul e teal), cartões de vidro branco translúcido com cantos bem arredondados e sombra difusa, campos arredondados e botões em pílula.

Somente visual — nenhuma regra de cálculo, validação, etapas ou envio pelo WhatsApp muda.

## O que muda

1. **Fundo da página**: troca do cinza atual pelo fundo claro das telas de conta, com os dois brilhos radiais (azul no topo à esquerda, teal embaixo à direita).
2. **Cabeçalho**: barra de vidro translúcida com desfoque, mantendo logo, "Checkout seguro" e "Continuar comprando".
3. **Barra de etapas**: passa a ficar dentro de um cartão de vidro; indicadores ativos/concluídos com o azul da marca e a barra de progresso do mobile no mesmo tom.
4. **Cartões das etapas**: bordas brancas translúcidas, fundo branco a 85%, `backdrop-blur`, cantos de 26px, sombra suave e o fio de luz no topo (igual ao cartão de login).
5. **Campos**: altura confortável, cantos arredondados grandes, fundo branco translúcido e anel de foco azul suave; rótulos em maiúsculas espaçadas como nas telas de conta.
6. **Botões**: primários em pílula com gradiente azul→teal; "Voltar" em estilo discreto de vidro.
7. **Blocos de opção (entrega/pagamento/parcelas) e resumo do pedido**: mesmos cantos, bordas e vidro; estado selecionado com destaque azul suave. Resumo lateral sticky vira cartão de vidro; a barra de resumo mobile acompanha o mesmo tratamento.
8. **Estado de carrinho vazio**: cartão de vidro no mesmo padrão.

## Detalhes técnicos

- Arquivo único: `src/routes/checkout.tsx` (helpers internos `Card`, `Field`, `StepActions`, `OptionCard`, `ReviewBlock`, `inputClass`).
- Reaproveitar as classes do padrão em `src/components/auth/AuthCard.tsx` (fundo `#f5f8fc`, glows `blur-[130px]`, cartão `rounded-[26px] border-white/70 bg-white/85 backdrop-blur-xl` + sombra).
- Cores via tokens (`primary`, `foreground`, `muted-foreground`); nada de cores fixas além do fundo já usado nas telas de conta.
- Nenhuma alteração em estado, schema Zod, cálculo de frete/parcelas ou geração da mensagem do WhatsApp.
