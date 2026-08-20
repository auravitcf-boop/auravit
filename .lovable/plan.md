# Catálogo anterior, atalho de admin e carrinho automático

## 1. Restaurar a página de catálogo

Restaurar `src/routes/index.tsx` para a versão anterior (a da imagem enviada): header simples com logo, ícone de conta e botão "Carrinho"; banner azul "Saúde e performance em poucos cliques" com o botão branco "Ver catálogo"; seção "CATÁLOGO / Produtos" com contador de disponíveis e grade de cards; rodapé com logo e copyright.

Essa versão existe no histórico do projeto e será recuperada integralmente, mantendo o SEO/head atual da rota.

## 2. Atalho de admin no header

Adicionar um ícone discreto (escudo) no header do catálogo, ao lado do ícone de conta, que leva para `/admin`.

- Visível **somente** para usuários com cargo `admin` (validado no banco pela tabela de cargos, não por dado local).
- Enquanto o cargo carrega, o ícone não aparece; para visitantes e clientes comuns ele nunca é renderizado.

## 3. Abrir o carrinho ao adicionar produto

Ao clicar em "Adicionar" em qualquer card de produto, o item entra no carrinho e o painel lateral do carrinho abre imediatamente.

- O card dispara o evento global de abrir carrinho já usado pela página; a página do catálogo (que já escuta esse evento) abre o `CartDrawer`.
- Mesmo comportamento na página de detalhe do produto, para ficar consistente.

## Detalhes técnicos

- Arquivos: `src/routes/index.tsx` (restauração + ícone admin), `src/components/catalog/ProductCard.tsx` (disparo de `auravit:open-cart` após adicionar) e `src/routes/produto.$id.tsx` (mesmo disparo).
- O ícone de admin usa `isAdmin` do hook de autenticação existente, que consulta a tabela de cargos no backend.
- Nenhuma mudança em `/admin`, `/rotas`, checkout ou autenticação.
