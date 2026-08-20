# Checkout: remover seguro e refazer a tela

## O que muda

1. **Remover o seguro de envio (+10%)**
   - Tira o checkbox "Adicionar seguro de envio (+10%)" e todo o texto de cobertura/responsabilidade.
   - Remove a linha "Seguro de envio (10%)" do resumo, o valor do total, do cálculo do frete enviado ao pedido e da mensagem de WhatsApp.

2. **Remover a legenda do CEP**
   - Sai o texto "Digite o CEP e preenchemos o endereço automaticamente." (o preenchimento automático continua funcionando normalmente).

3. **Redesign da tela de checkout**
   - Mantém glassmorphism, tema claro premium e todos os campos/lógica atuais.
   - Cabeçalho mais enxuto: título, selo "Ambiente seguro" e indicador de progresso das 3 etapas (Dados, Endereço, Entrega e pagamento).
   - Cards de seção com hierarquia mais limpa: numeração discreta, títulos menores, espaçamento consistente, inputs com altura e raio padronizados.
   - Opções de frete e formas de pagamento como cartões selecionáveis uniformes (mesma altura, ícone, rótulo, preço à direita, estado selecionado claro).
   - Parcelamento continua recolhível, com estilo alinhado ao restante.
   - Resumo do pedido lateral (sticky) refinado: itens com quantidade, subtotal, frete, total em destaque e selos de confiança; no mobile, barra fixa inferior com total e botão "Finalizar via WhatsApp".

## Detalhes técnicos

- Arquivo principal: `src/routes/checkout.tsx`.
- Estado `insurance`, `insuranceFee` e uso de `INSURANCE_RATE` removidos; `total = subtotal + shipping`.
- `INSURANCE_RATE` em `src/config/store.ts` fica sem uso — será removida se nenhum outro módulo a importar.
- Nenhuma mudança em banco, RLS ou fluxo de criação de pedido além do valor de `deliveryFee` (agora só o frete).
- Estilos via tokens semânticos e utilitários `glass-surface`/`glass-strong` já existentes.
