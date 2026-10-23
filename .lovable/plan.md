# Avisos no modelo "Vidro com barra"

Todos os avisos do site passam a seguir o modelo da imagem, nas páginas públicas, no /admin e em /rotas.

## Visual
- Cartão branco translúcido, cantos bem arredondados e sombra suave. No /admin, a mesma versão aparece em vidro escuro.
- Círculo colorido à esquerda com o ícone de cada tipo:
  - sucesso: verde, com check;
  - erro: vermelho, com X;
  - informação: azul Auravit, com "i";
  - atenção: amarelo, com "!".
- Título em negrito e, quando houver, uma descrição cinza logo abaixo.
- X para fechar no canto direito.
- Barra de tempo na cor do tipo, que diminui até o aviso sumir (cerca de 4 segundos). Ela pausa quando o mouse está em cima do aviso.
- Posição: no alto da tela, centralizado.

## Detalhes técnicos
- Criar `src/components/ui/toast-card.tsx`: o cartão personalizado, com ícone, título, descrição, X e barra animada via CSS keyframes. A barra pausa no hover.
- Em `src/components/ui/sonner.tsx`, sobrescrever `toast.success`, `toast.error`, `toast.info`, `toast.warning` e `toast()` com `toast.custom`, mantendo a mesma assinatura. Assim, todas as chamadas atuais funcionam sem alterações.
- Montar o Toaster do projeto em `src/routes/__root.tsx` (hoje ele vem direto do `sonner`) com `position="top-center"` e `duration` de 4000.
- Adicionar ao `src/styles.css` os tokens `--success` e `--warning` (o vermelho já é `--destructive`, o azul é `--primary`) e o keyframe `toast-progress`. Nenhuma cor fixa nos componentes.
- Verificar no navegador os quatro tipos, tanto na loja quanto no /admin.
