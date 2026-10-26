# Descobrir e corrigir o "Algo deu errado" no celular da cliente

## O que já sei
- O print novo é das 22:07, depois da publicação. Então a recarga automática para versão antiga não resolveu, e a causa provavelmente é outra.
- Abri o mesmo link sem conta no Chrome, no Safari e no Firefox, em tamanho de celular. Ele carrega normalmente nos três.
- O erro acontece só em alguns aparelhos. A loja inicial também falha no mesmo celular, então o problema vem de algo comum a todas as páginas, e não do pedido.
- A mensagem atual não mostra o erro real, e hoje nada fica registrado num lugar que eu consiga ler. Por isso preciso primeiro pegar o erro.

## O que vou fazer

1. **Mostrar o motivo na própria tela de erro**
   - Uma linha pequena "Detalhe: …" com a mensagem técnica e um código curto. A cliente (ou você) manda um print e eu vejo a causa exata.

2. **Guardar o erro automaticamente**
   - Quando a tela de erro aparecer, o site envia em silêncio para o servidor o erro, a página, o navegador e o modelo do celular. Assim eu leio o registro mesmo sem print.

3. **Botão "Limpar e recarregar"**
   - Apaga só os dados guardados pelo site naquele navegador (carrinho, preferências e sessão antiga) e abre de novo. Isso resolve os casos em que um dado antigo e corrompido derruba o site.

4. **Proteger as leituras de memória do navegador**
   - Carrinho, aceite de cookies e dados salvos do checkout passam a ser lidos com proteção. Se o navegador bloquear o acesso ou o dado estiver estragado, o site ignora e continua funcionando. Hoje o carrinho é lido sem essa proteção em todas as páginas, então ele é um dos principais suspeitos.

5. **Conferir e publicar**
   - Testo de novo o link sem conta no celular, simulo um dado corrompido e um navegador bloqueado para confirmar que a página abre, e publico.

Depois disso, se ainda aparecer erro para ela, o detalhe na tela ou no registro vai mostrar a causa exata, e eu corrijo direto.

## Detalhes técnicos
- `src/routes/__root.tsx` `ErrorComponent`: renderizar `error.message` truncado e um id curto; botão "Limpar e recarregar" (`localStorage`/`sessionStorage` com prefixo `auravit:` e `sb-`, `caches.keys()` → delete, depois `location.reload()`).
- Nova rota `src/routes/api/public/client-error.ts` (POST): validação de tamanho/formato com zod, `console.error` estruturado (mensagem, stack truncada, url, userAgent). Não grava dados pessoais nem tokens, e limita o tamanho do corpo.
- `window.onerror`/`unhandledrejection` + ErrorComponent chamam `navigator.sendBeacon('/api/public/client-error', …)`.
- `src/hooks/useCart.ts` `getSnapshot` e `src/services/storage.ts` `set`: envolver em try/catch; o mesmo vale para os outros acessos a `localStorage` que rodam nas páginas públicas.
