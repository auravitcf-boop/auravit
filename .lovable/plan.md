# Checkout realmente igual às telas de conta

O que foi feito na etapa anterior mexeu só em cores e bordas. Falta o que dá a identidade das telas "Criar conta", "Acessar conta" e "Área exclusiva": o cabeçalho de marca centralizado, o cartão de vidro forte e o mesmo ritmo de espaçamento. Este plano completa isso.

## O que muda

1. **Cabeçalho de marca no topo do checkout**
   - Logo Auravit em círculo com brilho azul + "Auravit / SAÚDE & PERFORMANCE", centralizado, exatamente como nas telas de conta.
   - Abaixo, a pílula azul clara com ícone de escudo: "Checkout seguro".
   - Título "Finalize seu pedido" e subtítulo curto, centralizados, na mesma tipografia (`font-display`, tamanho e cor).
   - A barra fixa atual (logo à esquerda + "Continuar comprando") vira um link discreto, sem competir com esse cabeçalho.

2. **Cartões de vidro de verdade**
   - Todos os blocos (etapas, resumo lateral, resumo mobile, blocos de revisão) passam a usar a mesma receita do `AuthCard`: `rounded-[26px]`, borda branca 70%, fundo branco 85%, `backdrop-blur-xl`, sombra difusa e o fio de luz no topo.
   - Blocos internos (opções de entrega/pagamento, parcelas, revisão) ficam em vidro mais leve para criar camadas, sem borda cinza.
   - Miniaturas de produto e áreas cinza (`bg-muted`) trocam por vidro claro.

3. **Barra de etapas no mesmo padrão**
   - Cartão de vidro compacto, números ativos em azul sólido, concluídos com anel azul, conectores suaves; no mobile, barra de progresso com gradiente azul→teal.

4. **Campos e botões idênticos aos da conta**
   - Inputs: altura 48px, cantos 2xl, fundo branco translúcido, foco com anel azul suave e borda azul.
   - Rótulos em maiúsculas espaçadas.
   - Botões primários em pílula com gradiente azul→teal e sombra; secundários em vidro branco com borda clara.

5. **Espaçamento e composição**
   - Largura de conteúdo e respiros alinhados às telas de conta (cartões com padding maior, seções mais arejadas), com rodapé de confiança ("Finalização segura pelo WhatsApp") no mesmo estilo do texto legal do login.

Nada de lógica muda: etapas, validações, cálculo de frete/parcelas, salvamento do cliente e envio pelo WhatsApp permanecem iguais.

## Detalhes técnicos

- Extrair do `src/components/auth/AuthCard.tsx` os blocos reutilizáveis (shell com glows, cartão de vidro, header de marca) para uso também no checkout, mantendo as telas de conta inalteradas visualmente.
- Editar apenas `src/routes/checkout.tsx` (helpers `Card`, `Field`, `StepActions`, `OptionCard`, `ReviewBlock`, `Row`, `inputCls`) + o arquivo compartilhado do cartão.
- Usar tokens (`primary`, `foreground`, `muted-foreground`) e as classes de vidro já existentes; sem `-webkit-backdrop-filter` manual.
