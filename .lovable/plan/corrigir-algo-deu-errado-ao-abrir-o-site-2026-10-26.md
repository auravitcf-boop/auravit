# Corrigir "Algo deu errado" ao abrir o site

## O que foi verificado
- Abri auravit.site no celular (390 px) sem login e com a conta pedrquo@gmail.com: loja e pedido carregaram normalmente.
- A mensagem só aparece quando uma parte do site falha ao carregar. O caso mais provável é o celular com uma versão antiga aberta (aba ou cache) depois de uma nova publicação: o navegador busca arquivos que já não existem e o site trava. A causa ainda não foi confirmada no aparelho do cliente.

## O que fazer
1. Recarregar automaticamente quando o navegador tentar abrir arquivos de uma versão antiga, uma vez por sessão, para evitar repetir sem parar.
2. Na tela "Algo deu errado", fazer o botão "Tentar novamente" recarregar a página de verdade, em vez de só tentar renderizar de novo.
3. Registrar o erro real (mensagem e página) nos logs, para identificar a causa se voltar a acontecer.
4. Conferir no celular: loja, link de pedido e login, conectado e desconectado.

## Detalhes técnicos
- `src/routes/__root.tsx`: listener `vite:preloadError` mais detecção de "Failed to fetch dynamically imported module" / "Importing a module script failed" no errorComponent, com reload guardado em sessionStorage.
- O botão Tentar novamente chama `window.location.reload()`.
- `console.error` + `reportLovableError` com o erro bruto.
