# Reorganizar o resumo e os dados do pedido

## Resultado esperado
- Refazer o resumo com blocos claros para cliente, itens, valores, endereço de entrega, forma de pagamento e observações.
- Em cartão de crédito, mostrar a quantidade de parcelas, o valor de cada parcela e o valor total a cobrar do cliente, usando a taxa correspondente salva em **Configuração de Taxas**.
- Manter em **Observações** somente o texto livre realmente informado, sem endereço, pagamento ou registros automáticos de confirmação.

## Implementação
1. **Corrigir a gravação de novos pedidos**
   - Atualizar a criação do pedido para persistir os campos próprios já existentes de contato, endereço, tipo de entrega, pagamento e parcelas.
   - Garantir que a confirmação pelo link grave esses dados uma única vez e nunca os acrescente às observações.
   - Remover a versão antiga duplicada da confirmação por link para impedir que o fluxo incorreto volte a ser chamado.

2. **Organizar os pedidos existentes**
   - Migrar endereço, referência, modalidade de entrega e quantidade de parcelas que hoje aparecem nas observações para seus campos correspondentes.
   - Quando houver cliente vinculado, usar o cadastro do cliente para completar o endereço do pedido sem sobrescrever dados estruturados já preenchidos.
   - Limpar das observações somente as linhas automáticas de endereço, pagamento, entrega e confirmação, preservando qualquer anotação manual.
   - Tratar os registros repetidos mostrados no exemplo para que cada informação apareça apenas uma vez.

3. **Refazer o resumo visual**
   - Separar **Valores** de **Forma de pagamento**.
   - Exibir **Endereço de entrega** em linhas legíveis: rua e número, complemento, bairro, cidade/estado, CEP e referência.
   - Para crédito, calcular e exibir `valor a cobrar`, `parcelas` e `valor por parcela` com a regra única das Configurações de Taxas.
   - Exibir Pix e Dinheiro sem parcelamento; Dinheiro continua restrito a pedidos criados no admin.
   - Ocultar o bloco Observações quando não houver anotação manual.
   - Aplicar a mesma organização ao texto gerado pelo botão **Copiar resumo**.

4. **Validar**
   - Conferir pedidos antigos com Pix e cartão, inclusive o pedido com conteúdo repetido da imagem.
   - Testar um novo pedido administrativo e uma confirmação por link.
   - Verificar compilação, abertura do resumo e cópia do texto em desktop e celular.

## Detalhes técnicos
- O banco já possui campos separados para endereço, pagamento, parcelas e entrega; a correção reutilizará essa estrutura.
- A consulta atual encontrou 31 pedidos, sendo 18 com endereço e 7 com pagamento dentro de observações, enquanto nenhum possui endereço ou parcelas estruturados.
- O cálculo de cartão reutilizará a função compartilhada ligada a `feeCredit1x` até `feeCredit12x`.
