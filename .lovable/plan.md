# Corrigir a tela "Área exclusiva" ilegível

## O que está acontecendo (verificado)

Reproduzi a tela abrindo `/admin` sem login: o HTML fica com a classe `dark` (aplicada por rota em `src/routes/__root.tsx` para `/admin` e `/rotas`), mas quem é exibido ali é o cartão claro de login (`AuthGate` + `AuthCard`).

Resultado: o cartão continua branco, porém os textos que usam o token `foreground` viram quase brancos (`#f5f7f8` do tema escuro) sobre fundo branco. Por isso "Auravit", o título "Crie sua conta para acessar" e o rótulo "Já tenho conta" ficam invisíveis, enquanto os textos secundários (cinza) continuam legíveis.

## Correção

1. Enquanto a tela de acesso (AuthGate / área exclusiva / criar conta / entrar) estiver visível, forçar o tema claro: remover a classe `dark` do documento enquanto o gate estiver na tela e restaurá-la ao entrar no admin autenticado.
2. Blindar o cartão de autenticação contra o tema: usar cores claras explícitas nos textos do `AuthCard` (título, marca, subtítulo, rodapé legal) em vez de depender apenas de `foreground`, para que a tela nunca dependa de qual tema está ativo.
3. Ajustar o botão secundário "Já tenho conta" para texto azul/escuro legível com borda visível, mantendo o estilo pílula atual.
4. Manter todo o resto igual: layout, glassmorphism, logo, badge e botão azul "Criar conta".

## Detalhes técnicos

- `src/routes/__root.tsx`: a decisão de tema hoje é só pelo pathname; passará a considerar também o estado do gate (sem sessão em `/admin` ou `/rotas` = tema claro).
- `src/components/auth/AuthCard.tsx`: substituir `text-foreground` / `text-muted-foreground` por tons claros fixos (ex.: `#0f2740` e `#5b6b7c`) dentro do cartão.
- `src/components/auth/AuthGate.tsx` e `src/routes/auth.tsx`: revisar botões e links para o mesmo padrão de contraste.

## Verificação

Abrir `/admin` deslogado e `/auth` em desktop e mobile, conferindo com captura que todos os textos ficam legíveis, e confirmar que o admin autenticado continua no tema Charcoal Dark.
