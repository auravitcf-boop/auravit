# Atualização premium (glassmorphism) das áreas públicas

Redesign visual das rotas públicas — Homepage, `/auth`, `/checkout`, `/minha-conta`, `/obrigado`, `/privacidade` — com estética de software premium: leve, arejada, com camadas de vidro sutis. `/admin` e `/rotas` (Charcoal Dark) ficam intocados.

## Direção visual

- Base clara com fundo em degradê muito sutil (branco → azul gelo) e halos azuis desfocados de baixa opacidade ao fundo.
- Superfícies de vidro: fundo branco translúcido, `backdrop-blur`, borda de 1px clara e sombra suave e ampla. Nada de neon, nada de excesso de blur.
- Azul Auravit (#0870C9) permanece como única cor de destaque; tipografia atual mantida.
- Raio de canto maior e consistente (cards ~20-24px, botões pill), espaçamento mais generoso, hierarquia tipográfica mais clara.
- Micro-interações discretas: hover com elevação leve, transições de 200-300ms, foco visível nos inputs.

## Por rota

1. **Homepage** — header em vidro fixo; hero mantendo o degradê azul→verde com camadas de vidro sobrepostas; cartão de filtros e cards de produto em superfície de vidro com hover elevado; rodapé leve.
2. **Auth** — card central em vidro sobre fundo com halos; inputs com foco animado; botões em pill.
3. **Checkout** — seções agrupadas em painéis de vidro; resumo do pedido como painel flutuante sticky em telas grandes; seletor de pagamento e frete como cartões selecionáveis com estado claro.
4. **Minha Conta** — cabeçalho de perfil em vidro, abas em pill, estados vazios refinados, formulário de perfil em painel único.
5. **Obrigado** — cartão de confirmação em vidro com ícone de sucesso animado e bloco de próximos passos.
6. **Privacidade** — leitura focada, coluna estreita, índice de seções em cartão de vidro no desktop.
7. **CartDrawer** — painel em vidro alinhado ao novo sistema.

## Detalhes técnicos

- Tokens de vidro adicionados em `src/styles.css` sob `:root` (superfície, borda, sombra, blur) e utilitários via `@utility` — sem afetar o bloco `.dark` usado por admin/rotas.
- Nenhuma alteração em componentes de `src/components/admin/*`, `src/routes/admin.tsx`, `src/routes/rotas.tsx` ou nos tokens `.dark`.
- Apenas camada de apresentação: nenhuma mudança em lógica de carrinho, pedidos, autenticação ou banco.
- `backdrop-filter` escrito apenas na forma padrão (sem prefixos manuais).
- Revisão de contraste e responsividade (mobile/tablet) em cada rota.
