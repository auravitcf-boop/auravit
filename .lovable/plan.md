# Avisos no modelo "Pílula escura"

Todos os avisos do site passam a usar o mesmo visual (por exemplo "Sessão encerrada", "Link copiado" e os erros), tanto nas páginas da loja quanto no /admin e em /rotas.

## Visual
- Pílula escura arredondada, centralizada no alto da tela, com texto claro e sombra suave.
- Círculo colorido à esquerda com o ícone: sucesso (verde, com o check), erro (vermelho, com o X), informação (azul Auravit) e atenção (amarelo, com o !).
- Quando o aviso tiver uma ação ("Desfazer", "Ver"), ela aparece à direita em azul, depois de um divisor fino.
- Quando houver descrição, ela fica em uma segunda linha menor e mais clara.
- O aviso entra e sai com uma animação rápida e some sozinho depois de cerca de 4 segundos. Também dá para fechá-lo arrastando, sem o X atual.

## Detalhes técnicos
- Configurar um único Toaster em `src/routes/__root.tsx` usando o componente do projeto `@/components/ui/sonner`, que hoje é importado direto do `sonner`.
- Em `sonner.tsx`, usar `unstyled` com `classNames` próprios e ícones personalizados (lucide em círculos coloridos), posição `top-center` e `closeButton` desligado.
- Criar novos tokens em `src/styles.css` (`--toast-bg`, `--toast-fg`, `--success`, `--warning`) para não usar cores fixas nos componentes.
- As chamadas `toast.*` atuais não mudam.
