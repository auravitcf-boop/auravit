# Modelo de Mensagens — Editor + prévia

Visual escolhido: opção 1.

## O que muda
- À esquerda: campo "Mensagem" maior, com contador de caracteres e, abaixo, os botões de variáveis. Clicar num botão coloca a variável onde está o cursor.
- À direita: "Prévia" no estilo WhatsApp, com a mensagem já preenchida por valores de exemplo (pedido, itens, subtotal, frete, total, pagamento, parcelas). Os trechos entre asteriscos aparecem em negrito, como no WhatsApp.
- A prévia muda enquanto você digita.
- Rodapé com "Cancelar" e "Salvar modelo".
- A janela fica mais larga no computador. No celular, a prévia fica abaixo do campo.

## O que não muda
- O texto salvo, as variáveis e a mensagem que o cliente envia no checkout.

## Detalhes técnicos
- Reescrever só o visual de `MessageTemplateSection.tsx`, mantendo o estado e o salvamento.
- Aumentar a largura do diálogo em `SettingsTab.tsx` quando for "messages".
- Prévia com substituição local usando dados de exemplo e cores do tema.
