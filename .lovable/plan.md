# Minhas rotas — um único bloco azul por rota

## O que muda
- Remover o resumo do topo (cartão azul "Rota 23/10/2026 · Atualizar" e os cartões "Hoje" e "A receber").
- O bloco de cada rota (imagem 3) passa a usar o visual do cartão removido:
  - fundo azul em degradê com pontinhos à direita;
  - ícone do caminhão acima do nome da rota;
  - botão branco "Atualizar" no bloco;
  - continuam: data, "0/1 concluídas", total a cobrar e barra de progresso.
- Entregas abaixo continuam minimizadas como hoje.
- Quando não houver rota, aparece um bloco azul simples com "Nenhuma rota hoje" e o botão Atualizar.

## Detalhes técnicos
- `src/routes/rotas.tsx`: remover o componente do resumo (hero + KPIs), passar `onRefresh`/`refreshing` para `RouteList` e aplicar ao cabeçalho da seção as classes de degradê e a camada de pontos já usadas no resumo. Sem mudanças de dados.
