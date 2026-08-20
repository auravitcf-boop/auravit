# Padronizar ícones do menu do admin

## Objetivo
Deixar todos os ícones de navegação da área admin com o mesmo tamanho, mesma caixa de toque e mesmo alinhamento, independentemente da rota, do estado do menu (expandido, recolhido) ou do dispositivo.

## Padrão único
- Ícone: 18x18 px em todos os itens do menu (hoje o menu expandido usa 16px e o mobile 18px).
- Caixa do item: 40x40 px, ícone sempre centralizado verticalmente e alinhado na mesma coluna, tanto no menu expandido quanto no recolhido/mobile.
- Distância fixa entre a borda esquerda do menu e o centro do ícone, para que o texto ao lado sempre comece no mesmo ponto e não haja "pulo" ao recolher.
- Espaçamento vertical igual entre itens em todos os estados.
- Marcador azul do item ativo sempre na mesma posição e altura.
- Ícones do cabeçalho (Configurações, Loja, Sair) e do rodapé (perfil) mantidos em 16px dentro de botões 36x36, alinhados entre si — inclusive a seta "Loja", que hoje muda de tamanho entre celular e desktop.

## Detalhes técnicos
- Ajustes apenas visuais em `src/routes/admin.tsx` (`AdminSidebar` e cabeçalho), usando constantes de classe compartilhadas para o tamanho do ícone e da caixa nos três modos (expandido, recolhido, mobile).
- Nenhuma mudança de navegação, rotas ou lógica.
