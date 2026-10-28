# Tirar a rolagem para o lado no celular

## O que vou fazer
1. Abrir todas as telas em celulares estreitos (320, 360, 375 e 390 px): loja, produto, carrinho, checkout, login, Minha conta, link do pedido, rotas do entregador e todas as abas do painel.
2. Em cada tela, medir se algo passa da largura e anotar qual elemento é (texto longo, botão, tabela, imagem, faixa decorativa).
3. Corrigir cada elemento na origem: quebrar textos longos, encolher ou empilhar linhas, conter tabelas dentro de uma caixa própria.
4. Proteção geral: a página inteira não pode deslizar para o lado, sem cortar menus ou janelas.
5. Repetir a medição em todas as telas até nenhuma passar da largura, com prints da loja no celular.

## Detalhes técnicos
- Playwright mede `document.documentElement.scrollWidth > innerWidth` e lista elementos com `getBoundingClientRect().right > innerWidth`.
- Correções com `min-w-0`, `break-words`, `flex-wrap`, `max-w-full`; tabelas em `overflow-x-auto`.
- Rede de segurança: `overflow-x: clip` em `html, body` em `src/styles.css` (clip mantém `sticky` funcionando).
