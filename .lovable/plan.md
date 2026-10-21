# Remover Despesas e Comparador + copiar parcelas na Calculadora

## 1. Remover Despesas e Comparador
- Sai do menu do admin: **Despesas** e **Comparador**, com suas páginas.
- Apagar todo o código das duas áreas (telas, seções do comparador, consultas e funções ligadas a elas).
- **Painel**: deixa de descontar despesas no resumo do mês (lucro passa a considerar só pedidos).
- **Editar produto → Assistente de custo**: fica apenas o modo manual (sai a opção "usar comparador").
- Os dados já salvos no banco ficam guardados sem uso. Nada é apagado de forma irreversível.

## 2. Calculadora: botão "Copiar para o cliente"
Depois de digitar o valor, um botão **Copiar** copia uma mensagem pronta para o WhatsApp, usando as mesmas taxas de Configuração de Taxas:

```text
Opções de parcelamento:

1x de R$ 1.030,00
2x de R$ 525,00
3x de R$ 356,67
...
12x de R$ 95,00

Qual opção de parcelamento fica melhor?
```

- A lista vai de 1x a 12x (somente as parcelas com taxa válida), cada uma com o valor da parcela.
- Aviso "Mensagem copiada!" após copiar; o botão fica desativado sem valor digitado.

## Detalhes técnicos
- Excluir `admin.despesas.tsx`, `admin.comparador.tsx`, `ExpensesTab.tsx`, `ComparatorTab.tsx`, `components/admin/comparator/*`, `useComparator.ts`, `services/comparator.ts`; remover funções/hooks de despesas em `db.ts`/`useDb.ts` e as entradas em `admin.tsx`.
- `DashboardTab.tsx` sem `useExpenses`; `CostAssistant.tsx` sem a fonte "comparador".
- `FeeCalculatorTab.tsx`: gerar o texto com `calculateCreditCharge` para n = 1..12 e copiar com `navigator.clipboard`.
- Observação: a imagem do item espremido ("TG 15mg - Caix.") é do carrinho do card expandido, que já foi removido na última alteração; deve sumir após recarregar a página (e publicar, no site oficial).
