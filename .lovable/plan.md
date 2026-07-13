## Objetivo

Facilitar a entrada de custos no cadastro de produtos (`/admin` → Produtos), permitindo lançar rapidamente o custo unitário e o frete rateado — mesmo quando o frete é fixo por encomenda ou cobrado por caixa, como acontece com fornecedores diferentes. Também dá a opção de puxar valores de fornecedores/freteiros já cadastrados no Comparador.

## O que muda na tela

No diálogo "Novo produto / Editar produto", acima dos campos "Custo" e "Frete" da Ampola e da Caixa, adiciono um bloco recolhível chamado **"Assistente de custo"**. Ele calcula e preenche automaticamente os campos existentes (Custo por ampola, Frete por ampola, Custo por caixa, Frete por caixa) — nada muda na estrutura do produto salvo.

### Bloco "Assistente de custo"

1. **Origem (opcional)** — dois botões no topo:
   - "Preencher manualmente" (padrão)
   - "Puxar do Comparador" → abre dois selects: **Fornecedor** (lista `comp_stores`) e **Freteiro** (lista `comp_freighters` da mesma cidade do fornecedor). Ao escolher, preenche automaticamente:
     - Custo unitário do produto ← último preço em `comp_prices` do produto atual naquele fornecedor (se existir).
     - Valor do frete e tipo de frete ← do freteiro escolhido (`freight_value`, `freight_type`).
   - O usuário pode ajustar qualquer campo depois de puxar.

2. **Compra desta encomenda** (sempre visível):
   - **Quantidade de ampolas compradas** (número).
   - **Quantidade de caixas compradas** (número; opcional — só aparece se o produto tem variante caixa marcada).
   - **Custo total das ampolas** (R$) — total pago pelas ampolas nessa compra.
   - **Custo total das caixas** (R$) — só aparece se tiver caixa.

3. **Frete desta encomenda**:
   - **Tipo de frete**: `Fixo por encomenda` · `Por caixa` · `Por ampola/unidade`.
   - **Valor do frete** (R$).
   - Regra de rateio (sem regra fixa — perguntamos toda vez, conforme escolhido):
     - **Fixo por encomenda**: divide o valor pelo total de ampolas informadas → frete por ampola. Se houver caixas, também rateia proporcionalmente para o frete por caixa (frete total × unidades da caixa ÷ ampolas totais equivalentes).
     - **Por caixa**: valor ÷ unidades por caixa → frete por ampola. Frete por caixa = valor cheio.
     - **Por ampola**: valor é o próprio frete por ampola. Frete por caixa = valor × unidades por caixa.

4. **Prévia calculada** (somente leitura, ao lado dos inputs):
   - `Custo por ampola`, `Frete por ampola`, `Custo por caixa`, `Frete por caixa`.
   - Botão **"Aplicar aos campos do produto"** — grava os valores nos campos existentes do formulário (`costPrice`, `shippingCost`, `boxCostPrice`, `boxShippingCost`). Também permite auto-aplicar em tempo real (toggle "Aplicar automaticamente", ligado por padrão).

Nada no schema do banco muda — o assistente só ajuda a preencher os campos que já existem no produto.

## Detalhes técnicos

- Novo componente `src/components/admin/products/CostAssistant.tsx` que recebe `form`, `setForm` e o `unitsPerBox` atual e opera sobre eles.
- Reutiliza hooks já existentes: `useCompStores`, `useCompFreighters`, `useCompCities`, `useCompPrices` (de `src/hooks/useComparator.ts`) e `listCompPrices` para o fallback do preço.
- Rateios em util pura `computeCostBreakdown({ freightType, freightValue, ampoulesQty, boxesQty, unitsPerBox, totalAmpouleCost, totalBoxCost })` retornando `{ costPerAmpoule, shipPerAmpoule, costPerBox, shipPerBox }`. Testável isoladamente.
- Integração no `ProductsTab.tsx`: importar `CostAssistant` e inseri-lo no `FormSection` de preços, antes dos campos de custo/frete. Sem tocar em `save()` — o assistente escreve no `form` via `setForm`.
- Preservar comportamento atual: quando o usuário edita direto `boxCostPrice`/`unitsPerBox`, `updateBoxField` continua recalculando `costPrice`/`shippingCost` por unidade. O assistente respeita isso porque escreve nos mesmos campos.

## Fora do escopo

- Não altera tabelas do banco, RLS ou tipos de `Product`.
- Não cria histórico de compras (poderia ser um próximo passo).
- Não muda a UI do Comparador nem regras dos freteiros lá cadastrados.
