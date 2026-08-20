# Telas de conta no estilo da referência (Criar conta, Acessar conta, Área Exclusiva)

Padronizar as três telas usando exatamente a linguagem visual do card enviado como referência (Área Exclusiva), mantendo 100% da lógica atual (Supabase auth, redirecionamentos, sincronização de dados do cliente).

## Padrão visual da referência

- Fundo claro suave (#F5F8FC) com brilhos azuis muito discretos — sem ruído nem excesso de decoração.
- Card branco levemente translúcido com desfoque, cantos bem arredondados (~24px), borda clara sutil e sombra ampla e suave. Largura máxima confortável, centralizado vertical e horizontalmente.
- Cabeçalho: logo Auravit em círculo com brilho + nome "Auravit" e a linha "SAÚDE & PERFORMANCE" em maiúsculas espaçadas.
- Pill "Área exclusiva para clientes" com ícone de escudo, fundo azul translúcido e texto azul.
- Título forte e centralizado; subtítulo em cinza médio, centralizado, com no máximo 3 linhas.
- Botões em formato pill: primário azul com gradiente azul→verde-água (como na referência) e secundário branco com borda; ícone à esquerda do rótulo.
- Rodapé com nota LGPD pequena e centralizada, com link azul em negrito.

## Aplicação por tela

1. **Área Exclusiva** (`AuthGate`): igual à referência — logo, pill, título, subtítulo e os dois botões ("Criar conta" e "Já tenho conta").
2. **Acessar conta** (`/auth`): mesmo card e cabeçalho; abaixo do subtítulo entram os campos e-mail e senha (inputs arredondados, ícone à esquerda, foco com anel azul, mostrar/ocultar senha), CTA primário pill "Entrar" em largura total e ação secundária "Criar conta".
3. **Criar conta** (`/auth`): mesmo card, campos nome, telefone/WhatsApp, e-mail e senha, CTA "Criar conta" e ação secundária "Já tenho conta". Alternância entre os dois modos sem recarregar a página.

Estados: erro em faixa discreta dentro do card (sem toasts), botão com spinner e campos desabilitados durante envio.

## Responsividade

Mobile: card em largura total com respiros menores, botões empilhados em largura total, alvos de toque de 44px. Desktop: card centralizado com largura máxima ~480px.

## Detalhes técnicos

- Arquivos: `src/routes/auth.tsx` e `src/components/auth/AuthGate.tsx` (reescritos), com um bloco de card compartilhado para garantir consistência.
- Tokens de superfície de vidro e do gradiente do botão adicionados em `src/styles.css`, escopados ao tema público (sem afetar `/admin` e `/rotas`).
- Sem novas dependências e sem mudanças em autenticação, RLS ou dados.
