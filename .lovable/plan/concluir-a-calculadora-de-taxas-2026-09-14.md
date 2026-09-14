# Concluir a Calculadora de Taxas

## Objetivo
Finalizar e validar a nova Calculadora de Taxas em **Admin → Financeiro**, garantindo que ela use os percentuais salvos em **Configurações → Configuração de Taxas** e apresente valores confiáveis de 1x a 12x.

## Implementação
- Revisar o campo de valor para entrada monetária em reais, com tratamento de valor vazio, zero e casas decimais.
- Manter o cálculo reverso por parcela: partir do valor líquido desejado e calcular quanto cobrar para que, após a taxa configurada, reste exatamente esse valor.
- Exibir em cada opção: quantidade de parcelas, taxa aplicada, total a cobrar, valor de cada parcela e custo total da taxa.
- Adicionar estados claros enquanto as taxas carregam e caso não possam ser consultadas, evitando mostrar resultados incorretos como se fossem válidos.
- Preservar o visual Charcoal Dark do painel e ajustar a apresentação para telas menores.
- Completar os metadados próprios da página administrativa da calculadora.

## Validação
- Conferir a navegação pelo grupo **Financeiro** e o acesso direto em `/admin/calculadora`.
- Testar valores de referência com taxas diferentes entre 1x e 12x, incluindo taxa zero.
- Verificar no navegador em desktop e celular se valores e textos não quebram nem se sobrepõem.
- Confirmar que a aplicação compila sem erros e que a página não gera erros durante o uso.

## Fora do escopo
- Alterar os percentuais cadastrados ou a tela de Configuração de Taxas.
- Modificar as regras de cobrança já usadas no checkout ou nos pedidos.
