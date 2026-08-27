# Ajustes: Google Contatos, visualização de pedidos e endereço

## 1. Google Contatos sempre com nome e telefone corretos

Hoje o botão monta `contacts.google.com/new?name=...&phone=...` usando os campos brutos do cliente. Problemas: telefone sem formatação/DDI, nome vazio quando o cadastro veio incompleto, e o Google às vezes ignora parâmetros mal formados.

Ajustes:
- Normalizar o telefone antes de enviar (somente dígitos, com DDI `+55` quando tiver 10-11 dígitos).
- Usar o nome do cliente; se estiver vazio, cair para o nome do último pedido ou para o próprio telefone, nunca enviar campo vazio.
- Enviar também e-mail e endereço quando existirem.
- Se nome ou telefone não puderem ser resolvidos, avisar por toast em vez de abrir uma ficha em branco.
- Copiar automaticamente "Nome + telefone" para a área de transferência ao abrir, para colar caso o Google não preencha algum campo.

## 2. Ícone de "olho" em Pedidos

Adicionar na lista de pedidos (`OrdersTab`) um botão de olho que abre um diálogo de resumo completo, somente leitura:
- Cabeçalho: cliente, WhatsApp, status, data do pedido e data de entrega.
- Itens: produto, variante, quantidade, valor unitário e total da linha.
- Valores: subtotal, desconto, frete, total, forma de pagamento/parcelas e se o pagamento foi recebido.
- Endereço de entrega completo e observações.
- Ações rápidas no rodapé: copiar resumo e fechar.

## 3. Endereço do link do pedido indo para observações

O que acontece hoje: quando o cliente preenche o endereço no link público, os campos são gravados corretamente no cadastro do cliente e, além disso, um resumo do endereço é anexado às observações do pedido. Ao abrir o pedido no admin, o formulário só carrega endereço quando um cliente é escolhido manualmente (`pickClient`); no modo edição os campos de endereço ficam vazios, então o endereço "aparece" apenas na observação.

Correção:
- No modo edição, carregar CEP, rua, número, complemento, referência, bairro, cidade e estado a partir do cliente vinculado ao pedido, preenchendo a etapa "Endereço de Entrega".
- Ao salvar, não duplicar o bloco de endereço dentro das observações — manter em observações apenas o texto livre e a marcação de confirmação.
- Na próxima migração da função de confirmação, deixar de anexar "Endereço:" e "Referência:" às observações, já que esses dados passam a ser exibidos na aba de endereço.

## Detalhes técnicos

- `src/components/admin/GoogleContactButton.tsx`: normalização de nome/telefone e montagem da URL.
- `src/components/admin/OrdersTab.tsx`: botão de olho, novo diálogo de resumo, preenchimento dos campos de endereço no `useEffect` de edição e limpeza da composição de `notes`.
- Migração SQL ajustando `public.confirm_order_by_token` para não escrever endereço/referência em `notes`.
