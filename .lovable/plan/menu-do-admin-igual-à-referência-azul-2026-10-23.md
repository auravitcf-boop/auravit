# Menu do admin igual à referência (azul)

Trocar o menu lateral atual por uma pílula flutuante, como na imagem. Nenhum item novo; fundo do painel e páginas continuam iguais.

## Como fica
- Coluna vertical estreita, com cantos totalmente arredondados, flutuando a alguns pixels da borda esquerda e centralizada na altura da tela.
- Vidro fumê translúcido, com borda fina clara e sombra suave.
- Só ícones, sem textos nem títulos de grupo. O nome aparece ao passar o mouse.
- Ícone ativo dentro de um círculo azul cheio, com brilho azul. Os demais ficam em cinza claro e clareiam ao passar o mouse.
- No topo, o logo em círculo. Na base, o botão Sair, como o último ícone da referência.
- Grupos separados só por um espaço maior, sem linhas.
- Celular: a mesma pílula, menor, abrindo e fechando pelo botão do topo.
- Removidos: o modo expandido com textos e o rodapé com o e-mail, porque a referência só tem ícones.

## Detalhes técnicos
- Em `src/routes/admin.tsx`, substituir `AdminSidebar` (versões shadcn Sidebar e mobile) por um único `<nav>` fixo (`fixed left-4 top-1/2 -translate-y-1/2`, `rounded-full`, `glass-strong`, largura ~64px). O conteúdo principal ganha margem esquerda (~96px).
- Item ativo: `bg-primary text-primary-foreground rounded-full` com `shadow` em `color-mix` do primary. Inativo: `text-muted-foreground hover:text-foreground hover:bg-accent`.
- Tooltips com `@/components/ui/tooltip`. Remover `SidebarProvider`/`SidebarTrigger` do admin; o botão do celular passa a alternar a pílula.
- Mesmos itens de `NAV`, mesma navegação por `TAB_PATH`.
