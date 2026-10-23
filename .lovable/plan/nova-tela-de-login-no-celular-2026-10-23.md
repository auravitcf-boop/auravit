# Nova tela de login no celular

Só o celular muda. O computador continua com o cartão em duas colunas.

## Tela de boas-vindas
- Fundo claro com gradiente azul suave e algumas bolhas desfocadas que se movem devagar.
- A menina 3D fica no centro, maior, sobre um círculo azul com brilho.
- Animações da menina:
  - Entrada: sobe e aparece suavemente ao abrir a página.
  - Depois flutua de leve, para cima e para baixo, o tempo todo.
  - Balança um pouco, como se acenasse.
  - Sombra embaixo dela que diminui e aumenta junto com a flutuação.
  - Pequenas faíscas e corações azuis aparecem em volta dela.
- Embaixo da menina, um painel de vidro que sobe da parte de baixo da tela, com:
  - Logo Auravit pequeno, título "Olá!" grande, texto curto.
  - Botão "Entrar": azul cheio, largura total, alto (56px), cantos de pílula, brilho que passa pelo botão e efeito de afundar ao tocar.
  - Botão "Criar conta": contorno azul em vidro, mesma altura.
  - Aviso da LGPD discreto no rodapé.
- Os elementos aparecem em sequência (título, texto, botões), um depois do outro.

## Tela do formulário
- Topo com botão de voltar redondo e a menina pequena acenando no canto.
- Título "Bem-vindo de volta!" / "Crie sua conta" alinhado à esquerda.
- Campos em caixas arredondadas maiores (52px), ícone dentro, borda azul brilhante ao tocar.
- Botão principal igual ao de "Entrar", com indicador de carregamento.
- Link para alternar entre entrar e criar conta.
- Troca entre as duas telas com deslize suave.

## Acessibilidade e velocidade
- Para quem desativa animações no celular, tudo fica parado.
- Animações feitas só com CSS, sem biblioteca nova, para não pesar.
- Nada muda no funcionamento do login, cadastro ou recuperação de senha.

## Detalhes técnicos
- Arquivos: `src/routes/auth.tsx` (vista `!isWide`), `src/components/auth/AuthCard.tsx` e keyframes novas em `src/styles.css` (float, sway, shadow-pulse, sparkle, rise-in, shine), respeitando `prefers-reduced-motion`.
- Somente tokens do tema (azul #0870C9), fundo claro mantido.
- Verificação com Playwright em 390x844.
