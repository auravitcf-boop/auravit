# Configuração de Taxas — visual simples e bem acabado

Sem gráficos nem simuladores. Só uma tela mais limpa e organizada.

## O que muda
- Cabeçalho com um ícone de cartão pequeno ao lado do título e da descrição.
- As 12 taxas ficam em uma lista de duas colunas (1x–6x à esquerda, 7x–12x à direita). Cada linha mostra o nome da parcela ("3x") à esquerda e o campo da taxa com "%" à direita, com a mesma altura e alinhamento.
- Os campos ficam um pouco maiores, com números alinhados à direita e destaque azul quando você clica.
- Rodapé separado por uma linha fina, com "Cancelar" e "Salvar taxas" alinhados à direita.
- No celular as linhas ficam em uma coluna só, sem cortes.

## O que não muda
- Os valores das taxas, como são salvos e onde são usados (checkout, rotas, calculadora).

## Detalhes técnicos
- Só o visual do diálogo de taxas em `SettingsTab.tsx` (e `FeeCalculatorTab.tsx` se ele reutilizar o mesmo bloco); estado e salvamento continuam iguais.
- Usar só as cores do tema.
