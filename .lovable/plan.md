# Receita diária: calendário de calor

Opção escolhida: **3 · Calendário de calor**.

## O que muda
- O gráfico de linha do painel vira um calendário do mês escolhido, organizado de Dom a Sáb.
- Cada dia é um quadrado com o número do dia. Quanto maior a receita, mais forte o azul. Dias sem venda ficam cinza.
- Ao passar o mouse ou tocar num dia, aparece a receita daquele dia.
- No topo fica a legenda "menos → mais".
- Os quatro blocos de baixo (Ticket médio, Clientes únicos, Produtos vendidos e Novos clientes) continuam iguais.
- No celular, os quadrados ficam menores e o calendário cabe sem cortes.

## Detalhes técnicos
- `DashboardTab.tsx`: novo componente `HeatCalendar` com os mesmos dados diários de receita (`revDaily`). Os dias começam no dia da semana do dia 1 do mês e vão em 5 níveis de cor pelas cores do tema (`bg-primary/…`). A troca é feita no lugar de `AreaChart`.
- Conferir com Playwright em 1280 e 360 px.
