# Checkout no estilo InfinitePay (tema claro)

Refazer só a camada visual de `/checkout`, mantendo 100% da lógica atual (4 etapas, frete por bairro, parcelas no crédito, finalização via WhatsApp). Nenhum dado novo é pedido — nada de cartão, CPF ou campos extras.

## Layout (referência InfinitePay, invertida para tema claro)

Tela dividida em duas colunas em desktop, com uma linha divisória fina:

```text
+---------------------------+-------------------------------+
|  PAINEL RESUMO (fixo)     |  PAINEL DE AÇÃO (etapas)      |
|                           |                               |
|  logo Auravit             |  --- Etapa 3 de 4 ---         |
|                           |                               |
|  R$ 990,00   <- destaque  |  [ cartões de escolha ]       |
|  ─────────────            |  [ campos da etapa ]          |
|  Subtotal    R$ 990,00    |                               |
|  Frete       grátis       |  [ botão principal ]          |
|  Taxa        R$ 0,00      |                               |
|  Total       R$ 990,00    |  Pagamento e envio seguros    |
|                           |                               |
|  NOME DO CLIENTE          |                               |
|  itens do pedido          |                               |
+---------------------------+-------------------------------+
```

- Esquerda: fundo branco levemente frio, valor total em tipografia grande (~44px), linhas de resumo discretas, nome do comprador em caixa alta pequena e lista compacta dos itens. Fica sticky no desktop.
- Direita: fundo branco puro, conteúdo centralizado com largura máxima confortável; é onde vivem as 4 etapas.
- Mobile: painel de resumo vira um cabeçalho compacto colapsável no topo (total sempre visível), e as etapas ocupam a tela inteira; barra inferior com total + botão da etapa.

## Estilo visual

- Paleta clara: fundo `#F6F8FA`/branco, texto grafite, azul da marca como único acento, verde/teal apenas em confirmações.
- Nada de gradientes chamativos nem sombras pesadas: bordas de 1px muito suaves, cantos `rounded-2xl`, muito espaço em branco — sóbrio como a referência.
- Botões: pílula sólida em azul da marca (largura total no painel de ação), botão secundário só texto.
- Campos: altura confortável, fundo cinza-claro, borda que vira azul no foco, rótulo acima em peso semibold pequeno.
- Opções (entrega, pagamento, parcelas): linhas clicáveis com ícone à esquerda e chevron/check à direita — o mesmo padrão de lista da referência, em vez de cards grandes.
- Indicador de etapas: barra fina de progresso + "Etapa X de 4" com o nome da etapa, sem os círculos grandes atuais.
- Rodapé de confiança discreto com selo "Pedido seguro · Auravit".

## Escopo técnico

- Único arquivo alterado: `src/routes/checkout.tsx` (reescrita do JSX e das subcomponentes visuais `StepTitle`/`StepActions`; podem virar `SectionHeader`, `OptionRow`, `Field`, `SummaryPanel`).
- Estado, validações, cálculo de frete/parcelas, persistência em localStorage e geração da mensagem do WhatsApp permanecem exatamente iguais.
- Tokens semânticos do tema claro público; sem cores fixas fora do design system.
- Verificação: build limpo e passagem pelas 4 etapas em desktop (1280px) e mobile (390px) via Playwright.
