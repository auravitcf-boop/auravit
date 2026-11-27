# Catálogo aberto sem login

Hoje a loja (`/`) e a página do produto (`/produto/...`) mostram a tela de entrada para quem não está logado. O banco já permite que visitantes vejam produtos visíveis e categorias, então só a tela de entrada está bloqueando.

## O que muda
- Qualquer pessoa abre a loja e a página do produto, vê preços (incluindo "De/Por") e coloca itens no carrinho sem entrar na conta.
- O login continua sendo pedido apenas ao finalizar a compra (checkout) e em Minha conta; o admin continua protegido.
- No header da loja, quem não está logado vê um botão "Entrar" em vez do menu da conta.

## Detalhes técnicos
- `src/utils/public-access.ts`: incluir `/` e o prefixo `/produto/` em `isPublicPath`.
- `src/utils/public-access.test.ts`: casos para `/`, `/produto/abc` públicos e `/checkout`, `/minha-conta`, `/admin` protegidos.
- Conferir que a loja não depende de dados do usuário ao carregar (perfil, admin) e mostrar "Entrar" no header sem sessão.
- Testar no navegador sem sessão: catálogo carrega, adicionar ao carrinho funciona, checkout pede login.
