# Redesign das telas de acesso público

Refazer as 3 telas enviadas — **Criar conta**, **Acessar conta** e **Área Exclusiva** — usando exatamente a mesma estrutura visual da tela de acesso do entregador (`/rotas`), porém em **tema claro** com a identidade pública e botão azul.

## Estrutura visual (espelhada da tela do entregador)

- Fundo claro com glows radiais decorativos em azul (bem suaves), no lugar dos glows escuros.
- Card central único, largura máx. ~440px, cantos arredondados 24–28px, blur de vidro (glassmorphism claro), sombra suave e linha de brilho azul no topo do card.
- Bloco de topo centralizado: ícone em "tile" arredondado com halo azul (usuário para as telas de conta, escudo para a Área Exclusiva), sobreposto pela marca Auravit.
- Eyebrow em maiúsculas com tracking largo em azul ("Área exclusiva" / "Acesso à conta"), título grande, subtítulo curto em cinza.
- Campos altos (h-14) com ícone à esquerda, fundo branco translúcido, borda clara e foco azul.
- Erros exibidos em faixa inline dentro do card (mesmo padrão do entregador), sem depender de alertas externos.
- Botão primário sólido azul da marca, altura 14, com seta que desliza no hover; botão secundário em contorno claro para alternar login/cadastro.
- Rodapé do card com nota discreta (LGPD) e linha final em caixa alta com tracking largo abaixo do card.

## Telas

1. **Criar conta** (`/auth?mode=signup`): Nome, Telefone/WhatsApp, Email, Senha + "Criar conta" e "Já tenho conta".
2. **Acessar conta** (`/auth?mode=login`): Email, Senha + "Entrar" e "Criar conta".
3. **Área Exclusiva** (`AuthGate`): card compacto com ícone, título, subtítulo e botão azul "Entrar / Criar Conta".

## Detalhes técnicos

- Arquivos alterados: `src/routes/auth.tsx` e `src/components/auth/AuthGate.tsx`.
- Somente camada de apresentação: schemas Zod, chamadas de autenticação, redirecionamentos e sincronização de contatos permanecem idênticos.
- Cores via tokens do tema público (`primary`, `foreground`, `muted-foreground`, classes `glass`) — sem tokens do tema escuro do admin e sem `admin-shell`.
- Nenhuma alteração em `/rotas` ou `/admin`.
