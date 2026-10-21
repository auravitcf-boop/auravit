# Pedidos, Clientes e Áreas de entrega

## 1. Pedidos — card e resumo para separação
- **Card do pedido**: mostrar direto a lista de produtos com quantidade e tipo (ex.: "2x Produto X · caixa"), forma de entrega (Motoboy/Transportadora + cidade) e forma de pagamento (Pix / Cartão Nx / Dinheiro), além de cliente, total e status.
- **Resumo do pedido**: novo bloco "Separação" no topo, com checklist dos itens (quantidade em destaque, caixa/ampola), total de unidades, e depois cliente, entrega, pagamento e observações. Ao marcar os itens, fica visual que já foram separados (só na tela, não grava).
- "Copiar resumo" passa a gerar texto no mesmo formato de separação.

## 2. Clientes — nomes padronizados
- Todo nome salvo vira "Primeira Maiúscula" em cada palavra (ex.: "ana FREITAS" -> "Ana Freitas"), mantendo partículas como "da", "de", "dos" em minúsculo.
- Vale para cadastro, edição, novo pedido e checkout.
- Ajuste único dos clientes já existentes para o novo padrão.

## 3. Clientes — alerta de duplicados
- Ícone de alerta no topo da página com o número de grupos duplicados (mesmo WhatsApp ou mesmo nome após padronização). Some quando não houver duplicados.
- Ao clicar, abre um painel com cada grupo e três opções:
  - **Combinar**: escolhe o cadastro principal; campos vazios são completados com os dados dos outros; pedidos e follow-ups passam para o principal; os demais são excluídos.
  - **Ignorar**: o grupo deixa de aparecer no alerta.
  - **Excluir**: remove um cadastro específico do grupo (com confirmação).

## 4. Áreas de entrega — transportadoras
- Nova seção "Transportadoras" em Áreas de entrega: cadastrar, editar valor fixo, ativar/desativar e excluir cada transportadora.
- Cada transportadora tem um único valor fixo, independente da cidade.
- No Novo Pedido, ao escolher Transportadora, seleciona-se a empresa e o frete é preenchido com o valor dela (podendo ser ajustado).

## Detalhes técnicos
- Banco: tabela `carriers` (name, fee, active) e tabela `client_duplicate_ignores` (chave do grupo), ambas com acesso só de admin; função `merge_clients(primary_id, other_ids)` admin-only que move `orders.client_id` e `custom_follow_ups.client_id` e apaga os demais; atualização dos nomes existentes com a mesma regra de capitalização.
- `formatPersonName()` em `src/utils/format.ts`, aplicada em `upsertClient` e na criação de pedidos; teste unitário da regra.
- Arquivos: `OrdersTab.tsx`, `OrderSummaryDialog.tsx`, `ClientsTab.tsx` (+ novo `DuplicateClientsDialog.tsx`), `DeliveryAreasSection.tsx`, `db.ts`, `useDb.ts`.
