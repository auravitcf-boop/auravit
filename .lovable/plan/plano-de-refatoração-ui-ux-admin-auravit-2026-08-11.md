# Plano de Refatoração UI/UX Admin Auravit

Este plano descreve a reestruturação completa dos formulários de Pedidos e Produtos, além de ajustes no Dashboard, migrando de uma arquitetura baseada em etapas (stepper) para uma tela única, organizada e intuitiva, mantendo a estética Premium Dark Charcoal.

## 1. Dashboard
- **Remoção**: Eliminar completamente o bloco "Guia Rápido" ou "Próximos passos".
- **Ajuste de Layout**: Reorganizar o espaço para que a seção "Últimos pedidos" ocupe a largura total disponível abaixo dos KPIs, melhorando a visibilidade da atividade recente.

## 2. Novo Pedido (Arquitetura de Tela Única)
- **Fim do Stepper**: Remover as 3 abas atuais (Cliente, Itens, Envio).
- **Seção Cliente**:
    - Busca inteligente de cliente existente.
    - Atalho para "Novo Cliente" que abre o formulário completo (alinhado ao Checkout).
    - Resumo visual do cliente selecionado (Nome, Tel, E-mail).
- **Seção Itens**:
    - Tabela administrativa limpa: Produto, Qtd (controles +/-), Preço Unitário, Total, Ação.
    - Seletor de produtos elegante (Popover de busca) com informações de apresentação e estoque.
- **Seção Financeira & Desconto**:
    - Implementação de campo de Desconto (alternável entre R$ e %).
    - Cálculo em tempo real: Subtotal - Desconto + Frete = Total.
    - Resumo financeiro em destaque em área "glass" com o total bem destacado.
- **Seção Informações Adicionais**:
    - Forma de pagamento, observações, endereço de entrega e datas organizadas verticalmente.

## 3. Novo Produto (Arquitetura de Tela Única)
- **Fim do Stepper**: Unificar as seções de Informações, Preço e Estoque.
- **Organização**: Seções verticais claras (Informações Básicas, Preço/Custo, Estoque, Status).
- **Correção Visual**: Garantir que textos de apresentação (Ampola, Caixa) usem cores neutras (#A1A7AE), reservando o verde apenas para status positivos e sucesso.

## 4. Cadastro de Clientes
- **Consistência**: Reutilizar todos os campos do Checkout (Endereço completo, CEP com busca ViaCEP, CPF/CNPJ, WhatsApp).

## Detalhes Técnicos
- **Design System**: Aplicação rigorosa dos tokens de cor Charcoal (#15171A, #1B1E22) e Glassmorphism.
- **Componentização**: Criação de `FormSection` e `AdminTable` reutilizáveis para manter o espaçamento (16px/24px/32px) e hierarquia visual.
- **Funcionalidade**: Integração da lógica de desconto no `computeOrderTotals` e persistência no banco de dados.

## Validação
- Testar fluxo completo de criação de pedido com desconto e novos itens.
- Verificar responsividade (coluna única no mobile).
- Validar persistência de novos produtos e clientes.
