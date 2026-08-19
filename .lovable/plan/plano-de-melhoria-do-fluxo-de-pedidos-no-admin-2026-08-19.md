# Plano de Melhoria do Fluxo de Pedidos no Admin

Ajustar o modal de "Novo Pedido" para corrigir a seleção de clientes, adicionar opções detalhadas de entrega (Motoboy/Transportadora) e implementar suporte a descontos (fixo ou percentual) no resumo, mantendo o tema visual **Charcoal Dark**.

## Alterações

### 1. Correção da Seleção de Cliente
- Corrigir a lógica de busca e seleção de clientes existentes.
- Garantir que a seleção preencha corretamente todos os campos do endereço e contato.
- Permitir que o administrador escolha um cliente da lista sugerida durante a digitação.

### 2. Opções de Entrega (Passo 3: Entrega)
- Substituir o campo simples de CEP/Endereço por uma seleção de **Tipo de Entrega**:
  - **Motoboy**: Campo para inserir taxa de entrega.
  - **Transportadora**: Campo para inserir taxa de envio.
- Manter o preenchimento automático de endereço via CEP (ViaCEP).

### 3. Descontos e Resumo (Passo 4: Resumo)
- Adicionar controles de **Desconto** no resumo final:
  - Seleção de tipo: Nenhum, Valor Fixo (R$) ou Porcentagem (%).
  - Campo numérico para o valor do desconto.
- Atualizar o cálculo do total em tempo real para refletir o desconto aplicado.

### 4. Interface (UI)
- Manter a estética **Charcoal Dark** (#15171A) com acentos azuis (#1683F7).
- Utilizar componentes `glass-strong` e superfícies glass para consistência.
- Garantir que o formulário seja rolável e responsivo.

## Detalhes Técnicos

### Arquivos afetados
- `src/components/admin/OrdersTab.tsx`: Principal local de mudanças no componente `OrderFormDialog`.

### Lógica de Negócio
- Utilizar a função `computeOrderTotals` já existente em `src/types/index.ts` para garantir consistência nos cálculos de subtotal, desconto e taxa de entrega.
- Persistir o tipo de entrega nas notas do pedido ou futuramente em um campo específico se necessário (por ora, concentrar na interface e persistência existente).
