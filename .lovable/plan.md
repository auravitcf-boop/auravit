# Telas de conta premium (Criar conta, Acessar conta, Área Exclusiva)

Refazer do zero as três telas para um visual de software premium com glassmorphism claro, mantendo 100% da lógica atual (Supabase auth, redirecionamentos, sincronização de dados do cliente).

## O que muda visualmente

- **Fundo vivo**: base clara #F3F7FA com camadas de brilho radial azul da marca (topo-esquerda e base-direita), grade sutil e um leve ruído — acaba com o aspecto "cru" e chapado de hoje.
- **Cartão de vidro real**: superfície branca translúcida com desfoque forte, borda clara de 1px, sombra azulada suave e cantos bem arredondados. Uma faixa de brilho no topo do cartão dá o acabamento premium.
- **Cabeçalho da marca**: logo Auravit + selo "Área Exclusiva" em pill de vidro, título forte e subtítulo curto.
- **Campos**: inputs de vidro com ícone à esquerda, rótulo discreto, foco com anel azul suave e transição; senha com botão de mostrar/ocultar.
- **Botões**: CTA primário azul com gradiente sutil, sombra colorida e microinteração ao clicar; ação secundária em vidro (alterna entre entrar e criar conta).
- **Estados**: erro em faixa de vidro vermelha discreta (sem toasts), botão com spinner e texto de carregamento, campos desabilitados durante envio.
- **Rodapé**: nota LGPD compacta dentro do cartão.

## Telas

1. **Acessar conta** (`/auth`): e-mail + senha, CTA "Entrar", link para criar conta, "Esqueceu a senha?" apenas se já existir no código atual.
2. **Criar conta** (`/auth`, mesmo cartão): nome, telefone/WhatsApp, e-mail e senha, com transição suave entre os modos (sem recarregar a página).
3. **Área Exclusiva** (`AuthGate`): versão compacta do mesmo cartão, com ícone de escudo, texto curto e botão azul "Entrar / Criar conta" — mesma linguagem visual das outras duas.

## Responsividade

Mobile primeiro: cartão com largura total e respiros menores, tipografia escalonada, alvos de toque de 44px; no desktop, cartão centralizado com largura máxima confortável.

## Detalhes técnicos

- Arquivos: `src/routes/auth.tsx` e `src/components/auth/AuthGate.tsx` (reescritos).
- Tokens de cor/superfície de vidro adicionados em `src/styles.css` (escopo público, sem afetar `/admin` e `/rotas`).
- Sem novas dependências; apenas Tailwind + tokens semânticos existentes.
- Nenhuma alteração em fluxo de autenticação, RLS ou dados.
