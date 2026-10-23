## "Seus dados" no modelo Seções com ícones

A etapa 2 do checkout e a da página do pedido por link ganham o visual da opção 1.

### O que muda
- **Faixa azul no topo:** "Etapa 2 de 3" e as etapas com nome embaixo de cada número: Itens · Dados · Pagamento.
- **Cartão branco com duas seções**, cada uma com um ícone azul redondo e uma frase curta:
  - **Contato:** Nome completo, WhatsApp, CPF e E-mail.
  - **Endereço de entrega:** CEP com ícone de lupa, Número, Rua, Complemento (opcional), Bairro, Ponto de referência (opcional), Cidade e Estado.
- **Campos com fundo cinza claro**, o rótulo pequeno dentro do campo e cantos arredondados.
- **Rodapé:** "Voltar" à esquerda e o botão azul "Continuar →" à direita.
- Sem sombras ou brilhos.
- As regras dos campos obrigatórios, a busca pelo CEP e o restante do fluxo continuam iguais.

### Detalhes técnicos
- Arquivos: `src/routes/checkout.tsx` e `src/routes/pedido.$token.tsx`. Só a etapa "dados" e o cabeçalho de etapas mudam.
- Criar um componente de campo compartilhado (`FilledField`, com rótulo dentro e fundo `bg-muted`) e um cabeçalho de seção (`SectionHeader`, com ícone, título e descrição), usados nas duas páginas.
- Usar apenas as cores do tema.
- Conferir no celular (390px) e no desktop.
