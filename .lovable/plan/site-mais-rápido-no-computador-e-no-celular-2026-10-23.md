# Site mais rápido no computador e no celular

## O que mais pesa hoje
- A ilustração da personagem na loja e no login é um arquivo de cerca de 1 MB. No celular, ela atrasa a primeira tela.
- Existe uma segunda ilustração de 1,2 MB que não é usada em nenhuma página.
- As fotos dos produtos podem ser baixadas todas de uma vez, mesmo as que ficam mais abaixo na página.

## Melhorias
1. **Imagens leves:** converter a ilustração da personagem para um formato moderno (WebP/AVIF) em dois tamanhos, um para celular e outro para computador. A meta é ficar abaixo de 150 KB, mantendo a mesma aparência.
2. **Prioridade certa:** a imagem principal da loja começa a carregar primeiro. As fotos dos produtos só carregam quando vão aparecer na tela e já reservam o próprio espaço, para a página não "pular" enquanto carrega.
3. **Remover peso morto:** apagar a ilustração de 1,2 MB que não é usada.
4. **Fontes:** carregar somente os pesos de letra que o site realmente usa e conectar antes ao servidor das fontes, para o texto aparecer mais cedo.
5. **Partes pesadas sob demanda:** gráficos, carrinho, janelas e as abas do painel só são baixados quando você os abre, e não junto com a página.
6. **Menos idas ao servidor:** reaproveitar os dados já carregados (catálogo, configurações) ao trocar de página, sem buscar tudo de novo. Os dados que mudam com frequência, como pedidos e rotas, continuam sempre atualizados.
7. **Banco de dados:** verificar as consultas mais lentas e criar índices onde fizer diferença (por exemplo, pedidos por data e entregas por rota).
8. **Medição antes e depois:** registrar o peso e o tempo de carregamento da loja, do login, do checkout e de /rotas no celular (360 px) e no computador, e mostrar a comparação.

Nada muda no visual nem nas funções. Só fica mais rápido.

## Detalhes técnicos
- `vite-imagetools` com `?format=webp&w=640;1080` e `<picture>`/`srcset`. Imagem do topo da loja com `fetchpriority="high"` e preload no `head()` de `/`.
- `loading="lazy"`, `decoding="async"`, `width`/`height` em `ProductCard` e nas demais `<img>`.
- `rm src/assets/hero-girl-standing.png`.
- Google Fonts: reduzir para os pesos realmente usados e manter `display=swap`.
- `React.lazy` para os componentes de gráfico, `CartDrawer` (já lazy) e diálogos grandes do admin. Conferir o tamanho dos pacotes com `vite build`.
- `staleTime` maior nas queries de produtos, categorias e configurações.
- `supabase--slow_queries` e `EXPLAIN`, seguidos de migração com `CREATE INDEX` só onde o plano mostrar ganho.
