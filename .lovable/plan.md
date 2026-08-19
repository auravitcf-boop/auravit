# Plano de Implementação: Pedido por Link

Este plano detalha a implementação da funcionalidade "Pedido por Link", permitindo que vendedores criem pedidos e enviem um link para confirmação do cliente.

## Alterações de Banco de Dados

- **Novos Status e Colunas**: Já implementados via migração:
  - Adicionado `waiting_client` ao enum `order_status`.
  - Adicionadas colunas `secure_token` (UUID) e `origin` ('site' | 'link') à tabela `orders`.
- **Políticas de Segurança**: Políticas RLS ajustadas para permitir leitura anônima de pedidos que possuam o `secure_token`.

## Frontend - Área Administrativa

- **OrderForm**: 
  - Adicionado toggle "Pedido por Link".
  - Permite criação com apenas Nome e WhatsApp quando o modo link está ativo.
  - Define status como `waiting_client` e origem como `link`.
- **OrdersTab**:
  - Exibe ícone de link para pedidos aguardando o cliente.
  - Exibe `OrderLinkDialog` após a criação de um pedido por link.
  - Adicionada ação no menu para reabrir o diálogo do link.

## Frontend - Área Pública (Cliente)

- **Nova Rota `/pedido/$token`**:
  - Criada página de confirmação de pedido para o cliente.
  - **Fluxo do Cliente**:
    1. **Resumo**: Visualiza itens e valores.
    2. **Dados**: Preenche Nome, WhatsApp, CPF, E-mail e Endereço completo.
    3. **Pagamento**: Escolhe entre Pix ou Cartão de Crédito (com simulador de parcelas).
    4. **Sucesso**: Confirma o pedido, alterando o status para `confirmed` no banco de dados.
- **AuthGate**:
  - Atualizado para permitir acesso público à rota `/pedido/*`.

## Verificação Técnica

- [x] Migração de banco de dados aplicada.
- [x] Tipos TypeScript atualizados.
- [x] Serviço de busca por token e confirmação implementado.
- [x] Componentes administrativos ajustados.
- [x] Rota pública `/pedido/$token` funcional.
- [x] Bypass de autenticação configurado para links de pedido.
