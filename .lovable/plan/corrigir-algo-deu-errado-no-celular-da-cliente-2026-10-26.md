# Corrigir "Algo deu errado" no celular da cliente

O print confirma a causa: o navegador dela bloqueia o armazenamento de dados do site ("Access is denied for this document"). A proteção que criei existe, mas roda tarde demais: um arquivo de inicialização carrega o login antes dela e quebra a página.

## O que vou fazer
1. Fazer a proteção rodar antes de tudo:
   - um pequeno script no topo da página, que roda antes de qualquer outro código do site;
   - a proteção também passa a ser a primeira coisa carregada pela inicialização do site.
2. Deixar a proteção mais forte: substituir o armazenamento tanto na janela quanto no ponto de origem do navegador, para que nenhum acesso consiga mais lançar o erro.
3. Proteger as leituras que ainda não têm proteção (mensagens do admin, entregador em Rotas, limpeza da tela de erro).
4. Testar simulando um celular com armazenamento bloqueado, com a loja e o link do pedido abertos sem conta, e depois publicar.

## Detalhes técnicos
- Adicionar `import "@/lib/storage-fallback"` como primeira linha de `src/start.ts`, que importa `auth-attacher` e cria o cliente de login antes de `router.tsx`.
- Adicionar ao `head().scripts` de `__root.tsx` um script inline que roda primeiro: testa `localStorage` e `sessionStorage` e, se lançarem erro, aplica `defineProperty` com uma versão em memória em `window` e em `Window.prototype`.
- Envolver em try/catch os acessos diretos restantes em `OrderMessageDropdown.tsx`, `OrderMessageDialog.tsx`, `followupTemplates.ts`, `rotas.tsx` e `__root.tsx`.
- Teste no Playwright com um init script que faz o getter lançar `SecurityError`.
