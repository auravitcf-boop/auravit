# Calculadora de Taxas: visual premium e mensagem minimizada

## O que muda
- O bloco "Mensagem copiada para o WhatsApp" sai da página e vira um ícone (lápis de mensagem) ao lado do botão "Copiar". Ao tocar, abre uma janela pequena com Cabeçalho, Rodapé, "Restaurar padrão" e "Salvar mensagem". Funciona igual a hoje.
- A página é refeita com visual premium, no tema escuro de vidro com azul do painel:
  - Cartão de destaque no topo: campo grande "Valor líquido" com R$ e o valor à vista/Pix em evidência.
  - Lista 1x–12x em grade de cartões de vidro: número de parcelas grande, valor da parcela, total a cobrar e taxa em texto menor. Mais legível e fácil de comparar.
  - Barra de ações discreta: "Copiar" + ícone da mensagem.
- Nenhuma conta, taxa ou texto copiado muda; só a aparência e onde fica a edição da mensagem.

## Detalhes técnicos
- Editar apenas `src/components/admin/FeeCalculatorTab.tsx`: mover os Textareas para um `Dialog` (ou `Popover`) aberto por botão de ícone com tooltip "Editar mensagem".
- Manter `calculateCreditCharge`, `buildInstallmentMessage` e o salvamento em app_settings.
- Usar só tokens do tema (glass-surface, primary, muted); ver no navegador desktop e celular.
