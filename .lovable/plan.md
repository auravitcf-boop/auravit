# Avisos de campos obrigatórios dentro do formulário (link do pedido)

## O que muda
- O aviso flutuante "Preencha: Nome completo, WhatsApp com DDD, Número" deixa de aparecer.
- Ao tocar em Continuar ou Confirmar com algo faltando, a tela fica como na prévia:
  - uma faixa vermelha clara no topo do formulário: "Preencha os campos destacados";
  - cada campo que falta com borda vermelha e uma mensagem curta embaixo, por exemplo "Informe seu nome completo", "Informe o WhatsApp com DDD" ou "Informe o número";
  - a página rola até o primeiro campo que falta.
- O vermelho de cada campo some assim que ele é preenchido corretamente.

## Detalhes técnicos
- Em `src/routes/pedido.$token.tsx`, `checkRequired()` passa a guardar um mapa de erros por campo no estado, no lugar do `toast.error`.
- Os inputs recebem `aria-invalid`, a classe `border-destructive` e um `<p className="text-xs text-destructive">` embaixo.
- O erro de cada campo é limpo no `onChange` quando o campo fica válido.
- `missingOrderLinkFields()` passa a devolver as chaves dos campos, e não só os rótulos.
- A busca de cliente no servidor continua igual.
- A rolagem usa `scrollIntoView` no primeiro campo inválido.
- Rodar os testes de `order-link-validation` e conferir com Playwright em 390px.
