# Plano: Parcelas como menu dropdown

## Objetivo
Substituir a grade de botões de parcelamento por um menu dropdown (`Select`) em todas as telas onde o usuário escolhe parcelas no cartão de crédito, mantendo os cálculos de taxas e valores exatamente como estão.

## Telas afetadas
1. **Checkout** — `src/routes/checkout.tsx`
2. **Pedido por Link** — `src/routes/pedido.$token.tsx`
3. **Rota do entregador (StopCard)** — `src/components/routes/StopCard.tsx`

## O que será feito

### 1. Checkout (`src/routes/checkout.tsx`)
- Remover o grid de 12 botões de parcelas.
- Adicionar um `<Select>` do shadcn logo abaixo da opção "Cartão de crédito".
- Cada `<SelectItem>` deve exibir: `{n}x de {brl(perInstallment)}`.
- A opção `1x` deve ser rotulada como "À vista" quando não houver acréscimo.
- Manter o estado `installments` e a função `priceFor`/`feeRateFor` inalterados.
- Aplicar estilo consistente com o tema claro/glassmorphism do checkout.

### 2. Pedido por Link (`src/routes/pedido.$token.tsx`)
- Remover o grid de 12 botões de parcelas.
- Adicionar um `<Select>` do shadcn na seção "Escolha as Parcelas".
- Cada item deve exibir: `{n}x de {brl(parcelTotal)}` considerando `settings.feeCreditNx`.
- Manter o cálculo atual baseado em `order.total * (1 + fee / 100) / n`.
- Preservar o tema claro atual da página.

### 3. StopCard do entregador (`src/components/routes/StopCard.tsx`)
- Substituir o `<details>` com grid de botões por um `<Select>` do shadcn.
- Manter o cálculo `totalComTaxa = amount / (1 - feeRate / 100)` e a lógica de seleção.
- Preservar o tema escuro Charcoal Dark (#14171A, #171A1D, #0870C9).
- O menu deve continuar aparecendo apenas quando `paymentMethod === "cartao"`.
- Após selecionar, o menu deve refletir `Parcelas: Nx`.

## Detalhes técnicos
- Usar o componente `Select` já existente em `src/components/ui/select.tsx` (`@radix-ui/react-select`).
- Não alterar tabelas, RLS, migrations, server functions ou regras de negócio.
- Não modificar a configuração de taxas em `Configurações → Taxas`.
- Garantir responsividade: o dropdown deve funcionar bem em mobile e desktop.
- Verificar build e, se possível, validar visualmente as três telas.
