# Nova atualização: tema "Vidro Âmbar" + velocidade

## Visual (todas as páginas)
O tema da imagem, sem adicionar informações novas:
- Fundo grafite escuro e quente, com um brilho âmbar/laranja suave ao fundo.
- Cartões de vidro fumê translúcido, cantos bem arredondados e bordas finas claras.
- Cor de destaque laranja (botões principais, valores, barras de progresso, item ativo do menu).
- Menu lateral do admin em forma de "pílula" flutuante, com o ícone ativo num círculo laranja.
- Botões secundários com contorno arredondado (como "All Transaction"), títulos grandes e limpos.
- Gráficos do painel com linha laranja e linha clara.

Páginas atualizadas: Início, Produto, Checkout, Entrar, Minha conta, Link do pedido, Retorno de pagamento, Rotas do entregador e todas as seções do admin (Painel, Pedidos, Clientes, Produtos, Categorias, Follow-ups, Rotas, Calculadora, Configurações), além de janelas, formulários, avisos e barra de cookies.

Exceção mantida: em /rotas o tema claro continua sendo o padrão (por causa da luz do dia), agora no mesmo estilo com laranja; o botão de tema escuro usa o visual novo.

## Velocidade
- Fonte nova carregada uma única vez, sem travar a abertura.
- Efeito de vidro aplicado de forma leve (desligado em celulares fracos e para quem pede menos animação).
- Fotos com carregamento sob demanda e tamanho reservado, para a página não "pular".
- Páginas abrindo dados em paralelo e reaproveitando o que já foi carregado.
- Remoção de estilos antigos (azul/charcoal) que deixam de ser usados.

## Detalhes técnicos
- Reescrever tokens em `src/styles.css` (oklch): background, card translúcido, primary laranja, `--gradient-glow`, `--shadow-glass`; substituir escopos `.admin-shell`/`.rotas-shell` pelos novos tokens; utilitário `@utility glass` com fallback sem `backdrop-filter`.
- Fonte display distinta (ex.: Sora/Manrope) via `<link>` com preconnect no `__root.tsx`.
- Varrer componentes trocando cores fixas por tokens; sidebar do admin em pílula.
- Atualizar memória de design (substitui Charcoal Dark) e verificar com Playwright desktop/mobile cada página.
