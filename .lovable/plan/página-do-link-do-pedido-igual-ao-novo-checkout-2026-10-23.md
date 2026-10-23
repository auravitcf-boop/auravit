# Página do link do pedido igual ao novo checkout

A página que o cliente abre pelo link passa a seguir o visual do checkout novo, no modelo "Cartão azul". Ela continua no fundo claro.

## O que muda
**Lado esquerdo (resumo):**
- O fundo cinza-azulado chapado dá lugar ao mesmo fundo de vidro claro do checkout.
- O logo Auravit fica no topo.
- Um **cartão azul com pontinhos** mostra "Total do pedido" em destaque. Quando a forma de pagamento for cartão, aparece logo abaixo o selo "Nx de R$ ...".
- Embaixo vem um **cartão branco** com os produtos (foto, nome, Caixa/Ampola, quantidade e valor), seguido de Subtotal, Frete, taxa do cartão e Total.
- No rodapé fica o selo "Pedido seguro · Auravit".

**Celular:** a mesma barra compacta do checkout, com o total e um botão para abrir os detalhes.

**Lado direito (etapas):**
- O indicador "Etapa X de 3", os títulos, os campos, as opções Pix/Cartão e os botões ganham os mesmos tamanhos, espaços e cantos do checkout.
- As etapas continuam as mesmas: Itens, Seus dados (com nome e WhatsApp obrigatórios) e Pagamento.
- Os campos obrigatórios ganham asterisco e o aviso de erro fica igual ao do checkout.

## O que não muda
O funcionamento continua igual: mesmos dados, mesma confirmação e mesmo envio para o WhatsApp. Também não muda a regra de abrir o pedido pelo link, com ou sem login.

## Detalhes técnicos
- `src/routes/pedido.$token.tsx`: trocar o `<aside>` por `glass-surface` e usar o cartão `brand-gradient` com `promo-grain`, como em `checkout.tsx`, mais o cartão branco de itens e resumo.
- Alinhar `SectionHeader`, `Field` (com `required`/`error`), `OptionRow`, `StepActions` e `ErrorBanner` às versões do checkout. Copiar os componentes é mais simples do que extrair, por isso a mudança é só visual.
- Usar apenas tokens do tema, sem cores fixas.
- Conferir com Playwright um link real em desktop (1280) e celular (390).
