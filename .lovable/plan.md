# Evitar clientes duplicados por telefone

Hoje o cadastro de cliente insere um novo registro mesmo quando já existe outro cliente com o mesmo WhatsApp (não há checagem de duplicidade no salvamento).

## Comportamento proposto

Ao salvar um **novo** cliente cujo telefone (apenas dígitos) já pertence a um cliente existente:

1. O sistema não cria um registro duplicado.
2. Exibe um aviso claro no formulário: "Já existe um cliente cadastrado com este WhatsApp: <nome>."
3. Atualiza/usa o cliente existente: o formulário passa a editar esse cliente, preenchendo os campos vazios com os dados informados agora (nome, e-mail, endereço etc.) sem apagar dados já salvos.

Na edição de um cliente existente, a mesma checagem vale caso o telefone seja alterado para o de outro cliente — nesse caso apenas o aviso é exibido e o salvamento é bloqueado (para evitar fundir cadastros sem intenção).

O mesmo comportamento se aplica quando um cliente é criado automaticamente ao registrar um pedido: o pedido é vinculado ao cliente já existente com aquele telefone.

## Detalhes técnicos

- `src/services/db.ts`
  - Normalizar o telefone (somente dígitos) antes de gravar/consultar.
  - Em `upsertClient`, quando não houver `id`, buscar por telefone (via `findClientByPhone`); se encontrar, fazer `update` mesclando campos (novo valor só sobrescreve quando não vazio) e retornar o cliente existente junto de uma flag `existed: true`.
  - Quando houver `id` e o telefone colidir com outro `id`, lançar erro específico de duplicidade.
- `src/components/admin/ClientsTab.tsx`
  - Tratar o retorno/erro: exibir a mensagem de aviso no diálogo e, no caso de reuso, manter o formulário aberto já em modo edição do cliente existente.
- `src/components/admin/OrdersTab.tsx`
  - Nenhuma mudança de lógica necessária além de aproveitar o cliente retornado (já usa `savedClient`), garantindo vínculo ao cliente existente.
