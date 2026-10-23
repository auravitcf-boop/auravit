## Minhas rotas (entregador) — modelo Cartão azul

Página `/rotas`, seguindo a opção 3, sem o cartão "Esta semana". Continua em tema claro, com o botão de tema escuro.

### O que muda
- Cabeçalho centralizado com "LOGÍSTICA & ENTREGAS" e o título grande "Minhas rotas".
- Cartão azul grande com pontinhos à direita e sem sombra: ícone de caminhão, "Nenhuma rota ativa", "Aguarde o despacho" e botão branco "Atualizar", que recarrega as rotas.
- Logo abaixo, dois cartões brancos de resumo:
  - **Hoje**: entregas do dia.
  - **A receber**: valor das entregas ainda não concluídas.
- Quando houver rota liberada, o cartão azul mostra o nome e o andamento da rota. As rotas aparecem abaixo, como hoje.
- Começar a rota, marcar entregas, cobrar e usar o QR Pix continuam funcionando igual.

### Detalhes técnicos
- `src/routes/rotas.tsx`: trocar o cabeçalho e o `EmptyState` vazio por um cartão `brand-gradient` com `shadow-none` e pontos. "Atualizar" usa o refetch da consulta atual.
- Os resumos são calculados a partir das paradas das rotas já carregadas, sem novas consultas.
- Usar só tokens do tema. Conferir em desktop e no celular (390px).
