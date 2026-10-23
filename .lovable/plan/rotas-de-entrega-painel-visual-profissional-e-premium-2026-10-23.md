# Rotas de Entrega (painel): visual profissional e premium

Vale para a página "Rotas" do painel e para a tela de montar uma rota (a da sua imagem). A tela do entregador (/rotas) não muda.

## Página de rotas
- Topo com indicadores: rotas de hoje, entregas pendentes, em andamento e concluídas.
- Cada rota vira um cartão de vidro com: nome, entregador (com iniciais), data, barra de progresso (ex.: 3/5 entregas), status (Aguardando início, Em andamento, Concluída) e ações (copiar link, editar, excluir).
- Botão azul "Nova rota" em destaque e acesso a "Entregadores".

## Montar rota (tela da imagem)
Uma única tela com rolagem, em blocos visuais (sem passo a passo):
1. **Dados da rota**: entregador (com iniciais), nome e data em campos maiores, e "Liberar rota" como um cartão com interruptor e explicação clara.
2. **Pedidos em aberto**: lista de pedidos para adicionar com um toque (nome, bairro, valor, pagamento), com busca. Fica antes da lista da rota para facilitar.
3. **Entregas da rota**: paradas numeradas (1, 2, 3...) com cliente, endereço e valor; botão para remover e "Entrega manual". Estado vazio com ilustração e texto de ajuda.
- Rodapé fixo com o resumo (nº de entregas e total a receber), "Descartar" e o botão azul "Finalizar rota".

Nada muda nas regras: liberar, iniciar, entregas bloqueadas até o início, Pix e pagamentos continuam iguais.

## Detalhes técnicos
- Editar só `src/components/admin/RoutesTab.tsx` (visual); mesmas consultas e mutações.
- Apenas tokens do tema escuro do painel (glass-surface, glass-strong, primary). Conferir no computador e no celular.
