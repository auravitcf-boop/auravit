# Menu do admin no mobile: barra de ícones sólida

## Problema
No celular, o menu abre como painel deslizante e o fundo fica transparente/escuro demais, dando a impressão de que o menu "sumiu". Os itens ficam ilegíveis sobre o conteúdo da página.

## Solução
Trocar o painel deslizante por uma **barra lateral compacta somente com ícones**, opaca e sempre legível.

- Largura fixa estreita (~64px) com fundo sólido charcoal (#14171A) e borda à direita — nada de fundo translúcido.
- Apenas os ícones de navegação, centralizados, com bom espaçamento vertical (sem aspecto espremido).
- Item ativo destacado com bloco arredondado e faixa azul (#0870C9) à esquerda.
- Rótulos das seções (Operacional, Gestão, Logística...) viram apenas um separador fino entre grupos.
- Logo compacta no topo e ícone de perfil no rodapé.
- Ao tocar em um ícone, o conteúdo troca imediatamente e a barra continua visível (não há mais overlay para fechar).
- No tablet/desktop nada muda: sidebar completa com rótulos e recolhimento por ícone como já existe hoje.

## Detalhes técnicos
- `AdminSidebar` em `src/routes/admin.tsx`: no branch `isMobile`, renderizar um `<aside>` fixo icon-only em vez do `Sheet` do componente `Sidebar`, evitando o overlay translúcido.
- Ajustar o container principal do admin para reservar o espaço da barra (`pl-16`) no mobile e remover o botão de abrir/fechar do header nesse breakpoint.
- Tooltips mantidos para acessibilidade; `aria-current` no item ativo.
- Nenhuma mudança de lógica, dados ou rotas.
