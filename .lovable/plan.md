# Deixar a loja, o login e a Minha conta com cara profissional

## Objetivo
Dar acabamento profissional às telas que o cliente vê: página inicial e catálogo, carrinho, login/cadastro e Minha conta. Fundo claro, azul Auravit e fonte atual continuam. Painel administrativo, checkout, link do pedido e rotas não mudam.

## Prioridades (o que você apontou)
1. **Confiança** — o site precisa mostrar quem é a Auravit e por que comprar com segurança.
2. **Fotos e textos** — produtos mais atraentes e descrições mais claras.
3. **Navegação** — achar produto, carrinho e concluir a compra sem esforço.

## Etapa 1 · Novas opções em imagem (antes de qualquer mudança)
Criar 3 novas prévias em tema claro, diferentes das três anteriores, cada uma mostrando computador e celular:
- Página inicial com catálogo
- Login
- Minha conta

Feitas com as fotos reais dos produtos e a logo da Auravit. Nada é aplicado ao site até você escolher uma.

## Etapa 2 · Aplicar a opção escolhida

### Loja e catálogo
- Topo: logo, busca, conta e carrinho com alinhamento e tamanhos padronizados; faixa fina de avisos (entrega, Pix, rastreio).
- Banner principal refeito conforme a opção escolhida, com chamada clara e botão para o catálogo.
- Bloco de confiança: entrega por motoboy e transportadora, Pix seguro, rastreio pelo site, atendimento no WhatsApp.
- Categorias com visual único e contagem de produtos.
- Cartões de produto padronizados: foto no mesmo enquadramento, nome, preço "De/Por", selo de promoção e botão de adicionar; esgotados continuam separados no fim.
- Página do produto no mesmo padrão: foto maior, preço, escolha caixa/ampola e informações organizadas.
- Carrinho: itens, quantidades e total com hierarquia clara e botão de finalizar em destaque.
- Rodapé completo: contato, WhatsApp, links úteis (rastreio, conta), formas de pagamento e entrega.

### Confiança
- Faixa de garantias logo abaixo do banner e repetida no carrinho: produto lacrado, Pix seguro, entrega com rastreio, atendimento próprio.
- Seção "Como funciona" em 3 passos: escolha, pagamento, entrega.
- Seção "Sobre a Auravit" e perguntas frequentes (entrega, pagamento, prazos).
- Botão de WhatsApp sempre visível para dúvidas.
- Depoimentos só entram com textos reais de clientes; não invento depoimentos.

### Fotos e textos
- Fotos dos produtos em moldura padronizada (mesmo fundo, mesmo tamanho e enquadramento), para o catálogo ficar uniforme mesmo com fotos de origens diferentes.
- Descrição do produto organizada em tópicos curtos: o que é, apresentação (caixa/ampola), conservação e entrega.
- Textos do banner, botões e avisos revisados para um tom único e direto.
- Produtos com foto ruim ou sem descrição serão listados para você enviar material melhor.

### Navegação
- Busca em destaque no topo, também no celular.
- Categorias fixas ao rolar, para trocar sem voltar ao início.
- Carrinho sempre acessível, com quantidade e total visíveis; no celular, barra fixa "Ver carrinho · total" quando houver itens.
- Caminho da compra indicado no carrinho: Carrinho → Dados → Confirmação.
- Links de Rastreio e Minha conta visíveis no topo e no rodapé.

### Login e cadastro
- Tela no mesmo visual da loja, com título "Que bom te ver!" mantido.
- Campos, botões e mensagens de erro padronizados; aviso de erro junto ao campo.

### Minha conta
- Cabeçalho com nome e dados do cliente.
- Dados pessoais e endereço em blocos organizados, numa página só (sem etapas).
- Mesmos botões, campos e espaçamentos da loja.

### Padrão visual único
- Uma escala só de tamanhos de texto, espaçamentos, cantos e sombras para todas essas telas.
- Estados de carregamento, vazio e erro com o mesmo acabamento.

## Etapa 3 · Conferência
- Abrir cada tela no computador e no celular (320, 360 e 390 px) e confirmar que nada fica cortado ou com rolagem lateral.
- Confirmar que adicionar ao carrinho, buscar, filtrar, entrar e editar dados continuam funcionando como hoje.

## O que não muda
- Preços, promoções, estoque, cupons, frete e regras de pedido.
- Clique no produto continua adicionando ao carrinho.
- Catálogo continua aberto sem login.
- Sem pagamento online: Pix, cartão na entrega.

## Detalhes técnicos
- Prévias: HTML renderizado com Playwright, salvas em Arquivos; não entram no projeto.
- Tokens de espaçamento, raio, sombra e tipografia em `src/styles.css`; substituir cores fixas (ex.: gradiente do banner em `src/routes/index.tsx`) por tokens.
- Arquivos afetados: `src/routes/index.tsx`, `src/routes/produto.$id.tsx`, `src/routes/minha-conta.tsx`, `src/components/catalog/ProductCard.tsx`, `ProductCardSkeleton.tsx`, `CartDrawer.tsx`, `src/components/auth/AuthScreen.tsx`, `AuthCard.tsx`, `src/components/account/AccountDrawer.tsx`, cabeçalho e rodapé do site.
- Somente apresentação: hooks, consultas, RPCs e validações permanecem iguais; sem migrações.
- Imagens do banner com dimensões fixas e carregamento prioritário; fotos do catálogo com lazy loading.

## O que preciso de você
- Texto curto sobre a Auravit (ou aprovo um rascunho com você).
- Depoimentos reais, se quiser essa seção.
- Fotos melhores dos produtos que eu apontar.

## Ideias opcionais
- Selos de "mais vendido" e "novidade" nos produtos.
- Página própria de perguntas frequentes.
