# Novo pedido: tela única, profissional e premium

## O que muda
- Sai o passo a passo (Cliente → Produtos → Logística → Resumo). Fica uma tela única com rolagem, em blocos de vidro numerados, como na nova tela de rotas.
- Abre em tela larga: no computador, formulário à esquerda e um **resumo fixo à direita** (itens, subtotal, desconto, frete, total, pagamento e parcelas), sempre visível. No celular, o resumo vira uma barra no rodapé com o total.
- Corrige o "X" duplicado no topo (fica só um).

## Blocos
1. **Cliente**: interruptor "Pedido por link" em cartão destacado; busca de cliente com iniciais e telefone; "Novo cadastro" com campos maiores. Cliente encontrado aparece como cartão com opção de trocar.
2. **Produtos**: busca e lista com botões Caixa/Ampola, quantidades com + e −, valor por linha.
3. **Entrega**: Motoboy ou Transportadora em cartões selecionáveis, endereço preenchido com o cadastro do cliente, data de entrega.
4. **Pagamento**: Pix, Cartão ou Dinheiro em cartões; parcelas 1x–12x com valor a cobrar; desconto e status.
- Rodapé fixo: "Cancelar" e o botão azul "Criar pedido" (ou "Salvar alterações" ao editar).

Nada muda nas regras: mesmos campos obrigatórios, taxas, cliente reaproveitado pelo telefone, pedido por link, edição de pedido.

## Detalhes técnicos
- Editar `OrderFormDialog` em `src/components/admin/OrdersTab.tsx`: remover `StepIndicator`/navegação por etapas, renderizar todas as seções juntas, validar tudo no envio (rolando até o primeiro erro).
- Mesmo estado, mutações e cálculos (`calculateCreditCharge`, `upsertClient`). Apenas tokens do tema do painel.
- Conferir criação e edição de pedido no computador e celular.
