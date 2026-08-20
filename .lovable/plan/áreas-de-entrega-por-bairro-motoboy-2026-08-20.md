# Áreas de entrega por bairro (Motoboy)

Hoje a taxa de motoboy é cadastrada por cidade, em uma lista plana. Vamos passar a cadastrar por bairro, agrupado dentro de cada cidade e com os bairros ocultos por padrão.

## Como fica na tela (Configurações → Áreas de entrega — Motoboy)

- Lista de cidades: cada cidade é uma linha compacta (nome, nº de bairros, ativa/inativa) que expande ao clicar, mostrando os bairros. Todas começam recolhidas.
- Dentro da cidade expandida: lista de bairros com taxa editável, switch ativo/inativo e excluir — no mesmo estilo atual.
- Campo "Adicionar bairro" dentro de cada cidade (nome + taxa) e formulário no topo apenas para criar cidade nova.
- Taxa 0 continua significando "Valor a consultar".
- Busca no topo filtra por cidade e por bairro; ao buscar, as cidades com resultado abrem automaticamente.

## Regra de cálculo

Ordem de prioridade ao calcular o frete motoboy:
1. Bairro cadastrado na cidade do cliente → usa a taxa do bairro.
2. Sem bairro correspondente, mas cidade cadastrada → usa a taxa da cidade (registro sem bairro), se existir.
3. Cidade não cadastrada → motoboy indisponível e envio padrão R$ 50,00 (comportamento atual mantido).

## Detalhes técnicos

- Reaproveita a coluna `region` de `delivery_rules` como bairro; nenhuma migração necessária.
- `DeliveryAreasSection.tsx`: agrupar as regras por `city` (normalizado), estado local de expansão por cidade, formulários de cidade e de bairro.
- Cidade nova cria uma regra sem `region` (fallback da cidade); bairro cria regra com `region` preenchido.
- `checkout.tsx`: `motoboyRule` passa a casar cidade + bairro (com normalização de acentos), com fallback para a regra da cidade.
- `OrdersTab.tsx` já prioriza `region`; ajustar apenas a normalização para casar exatamente o bairro informado.
