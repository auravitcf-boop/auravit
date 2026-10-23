# Calculadora (Painel duplo) e Configurações (Grade de blocos)

## Calculadora de Taxas: modelo Painel duplo
- À esquerda: um cartão azul com pontinhos e o campo "Valor que você quer receber". Embaixo ficam o botão "Copiar mensagem" e o ícone da mensagem, que abre a edição do cabeçalho e do rodapé.
- À direita: uma tabela de 1x a 12x com Parcelas, Valor da parcela, Total a cobrar e Taxa %. As taxas vêm de Configuração de Taxas.
- Sem valor digitado, a tabela mostra um aviso para digitar o valor.
- No celular, o cartão azul fica em cima e a tabela embaixo.
- O menu lateral continua o mesmo de hoje.

## Configurações: modelo Grade de blocos
- Quatro blocos em duas colunas: Configuração de Taxas, Chave Pix, Áreas de entrega — Motoboy e Modelo de Mensagens.
- Cada bloco tem um ícone azul redondo, o título, uma descrição curta, uma linha de situação com bolinha e o botão "Abrir".
- A linha de situação usa seus dados reais, por exemplo "Chave cadastrada" ou "Sem chave".
- O botão "Abrir" mostra os campos daquele bloco numa janela, com Salvar.
- No celular, os blocos ficam em uma coluna só.

## Detalhes técnicos
- `FeeCalculatorTab.tsx`: grid `lg:grid-cols-[minmax(0,420px)_1fr]`. Manter `calculateCreditCharge`, `buildInstallmentMessage` e o diálogo de cabeçalho/rodapé. Usar apenas tokens, sem sombra com brilho.
- `SettingsTab.tsx`: trocar os `CollapsibleSection` por cartões numa grade `md:grid-cols-2`. Cada cartão abre um `Dialog` com o conteúdo atual da seção: taxas, `PixSettingsSection`, áreas/transportadoras e mensagens. A situação de cada cartão vem de `useAppSettings`, sem buscas novas.
- Conferir no computador e no celular com Playwright.
