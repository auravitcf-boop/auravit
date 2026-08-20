# Corrigir duplicação de "Caixa"/"Ampola" na mensagem do pedido

## O problema (confirmado)

Quando o item é adicionado ao pedido (tanto no admin quanto no checkout), o nome salvo já inclui o sufixo da variante — por exemplo `TG 15mg · Caixa`. Depois, ao montar a mensagem de WhatsApp, o gerador adiciona o sufixo de novo, produzindo:

```text
* 1x TG 15mg · Caixa · Caixa — R$ 990,00
```

O mesmo acontece com `· Ampola`.

## A correção

No gerador da mensagem (`renderOrderMessage`), normalizar o nome do item antes de montar a linha:

- remover qualquer sufixo `· Caixa` / `· Ampola` já presente no nome;
- acrescentar uma única vez o rótulo correto conforme a variante do item (`box` → Caixa, `unit` → Ampola).

Assim a linha fica sempre:

```text
* 1x TG 15mg · Caixa — R$ 990,00
```

Funciona tanto para pedidos antigos (nome já com sufixo) quanto para novos.

## Detalhes técnicos

- Arquivo: `src/components/admin/OrderMessageDialog.tsx`, função `renderOrderMessage`.
- Aplicar `it.name.replace(/\s*·\s*(Caixa|Ampola)\s*$/i, "")` antes de concatenar o rótulo da variante.
- Nenhuma mudança de dados, banco ou lógica de preço.
