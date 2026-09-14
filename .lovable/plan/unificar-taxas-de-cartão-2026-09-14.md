# Unificar taxas de cartão

## Objetivo
Garantir que checkout, página do link do pedido, rotas de entrega, Novo Pedido e Calculadora de Taxas usem exatamente os percentuais salvos em **Configurações > Configuração de Taxas**.

## Alterações
- Criar uma única regra compartilhada para obter a taxa de 1x a 12x e calcular o valor bruto necessário para receber o valor líquido.
- Substituir os cálculos duplicados no checkout, página pública do pedido, rotas de entrega, Novo Pedido e calculadora.
- Tratar taxa ausente ou inválida de forma consistente, sem gerar valores infinitos ou incorretos.
- Manter Pix sem acréscimo.
- Exibir Dinheiro somente ao criar um Novo Pedido no admin; não oferecer essa opção no checkout, página do link ou rotas de entrega.
- Validar que as opções de parcelamento exibem o mesmo total e valor por parcela em todas as telas.

## Detalhes técnicos
A fórmula única será `valor a cobrar = valor líquido / (1 - taxa / 100)`, usando `feeCredit1x` até `feeCredit12x` carregadas da configuração central.
