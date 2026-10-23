# Follow-ups: modelo "Lista + detalhe"

Troca a tabela atual pelo modelo da imagem escolhida.

## O que muda
- **Faixa azul no alto:** "N clientes precisam de contato hoje" (atrasados + hoje), com os botões Modelos e Novo follow-up.
- **Esquerda — "Clientes para contato":** busca e grupos Atrasados (vermelho), Hoje (amarelo), Próximos (azul) e Concluídos. Cada linha tem as iniciais, o nome, "Último pedido há X dias" e um selo de prazo ("32 dias", "Hoje", "3 dias"). Cada grupo mostra 5 e tem "Ver mais".
- **Direita — detalhe do cliente escolhido:**
  - cabeçalho com iniciais, nome, telefone, cidade e "Editar" (para follow-ups manuais);
  - cartão **Último pedido**, com foto do produto, nome, Caixa/Ampola, valor e data de fim;
  - cartão com **Total em compras**, quantidade de pedidos e "Cliente desde";
  - **Mensagem para WhatsApp:** escolha do modelo, texto já preenchido e editável, e a lista de variáveis;
  - botões **Enviar no WhatsApp** (verde) e **Marcar como concluído** (ou Reabrir);
  - **Histórico de compras** do cliente: data, produtos e valor.
- **No celular:** a lista aparece primeiro e, ao tocar num cliente, abre o detalhe.

As regras de prazo (caixa 6 meses, ampola 45 dias), os modelos e os follow-ups manuais continuam iguais.

## Detalhes técnicos
- `FollowUpsTab.tsx`: estado `selectedId` (começa no primeiro atrasado); lista agrupada a partir dos `buckets` atuais; painel usa `buildVars` + `renderTemplate`, com textarea editável e envio por `waLink`.
- O histórico e o total vêm de `useOrders` (pedidos não cancelados), casando cliente pelo `clientId` ou pelo telefone; foto pelo produto em `useProducts`.
- Só tokens de tema.
