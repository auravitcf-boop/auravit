# Ajustes na tela de login

## 1. Boneca mexendo a mão
- Separar o braço que acena do resto da boneca, em duas imagens: o corpo sem esse braço e o braço sozinho.
- Na tela, o braço fica por cima do corpo e balança a partir do ombro, num aceno contínuo e natural (vai e volta, com uma pausa curta).
- A flutuação que já existe continua, com o corpo e o braço juntos.
- Vale no celular e no computador. Quem desliga as animações vê a boneca parada.
- Se o recorte ficar com emenda visível, gero de novo até o ombro ficar sem marca.

## 2. Remover o logo do login
- Sai o bloco "Auravit · Saúde & Performance" do topo do formulário (no computador) e da tela de boas-vindas (no celular).

## 3. Espaçamentos
- Mais espaço entre o título e o subtítulo, entre o subtítulo e o primeiro campo e entre um campo e outro.
- Mais espaço entre cada nome de campo e a caixa dele.
- Mais respiro dentro do cartão do formulário e em volta do botão "Entrar".
- Ícones dos campos um pouco mais afastados da borda e do texto.

## 4. Pontinhos no fundo do site
- Aplicar o mesmo padrão de pontinhos do painel azul no fundo de todas as páginas claras (loja, produto, checkout, login, Minha conta, link do pedido).
- O fundo continua branco, com pontinhos azul-acinzentados bem suaves, para não atrapalhar a leitura.
- O painel administrativo e as rotas do entregador não mudam.

## Detalhes técnicos
- Recorte com imagegen (edit/inpaint): `login-hero-girl-body.png` (sem o braço) e `login-hero-girl-arm.png` (só o braço, mesmo tamanho, fundo transparente), sobrepostos por posição absoluta; keyframe `auth-hand-wave` com `transform-origin` no ombro.
- Remover `BrandMark` em `src/routes/auth.tsx`; ajustar `space-y`, `gap`, `mt` e padding dos campos.
- Utilidade de pontinhos reaproveitada de `promo-grain` com cor baseada em token, aplicada ao fundo claro em `src/styles.css`.
- Conferir com Playwright no celular (390x844) e no computador (1280x800).
