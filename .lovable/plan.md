# Redesign Premium Compacto — Homepage e Auth

## Objetivo
Refazer `/` (homepage) e `/auth` com visual profissional, premium e glassmorphism, mantendo o tema claro das páginas públicas e reduzindo a quantidade de informação exibida.

## Escopo

### 1. Homepage (`src/routes/index.tsx`)
- **Header**: manter sticky glass, simplificar ícones e botões.
- **Hero**: reduzir altura e texto. Uma headline curta, subtítulo enxuto e um único CTA primário. Fundo com gradiente suave + blur orbs, sem poluição visual.
- **Features**: remover os 3 cards inferiores do hero para deixar a página mais compacta.
- **Catálogo**: manter grid de produtos, mas com título e contador mais discretos. Usar `glass-surface` nos cards de loading/empty.
- **Footer**: minimalista, apenas logo + copyright.
- **Responsivo**: otimizar espaçamentos para mobile e tablet.

### 2. Auth (`src/routes/auth.tsx`)
- **Container**: manter card central glassmorphism (`glass-strong`), mas substituir todas as cores hardcoded (`#0870C9`, `#0f172a`, `#94a3b8`, etc.) pelos tokens semânticos do design system (`text-primary`, `text-foreground`, `text-muted-foreground`, `bg-primary`, etc.).
- **Formulário**: simplificar labels, manter inputs com fundo translúcido e foco no token `ring-primary`.
- **Botões**: CTA primário com gradiente via tokens, botão secundário com borda sutil.
- **Texto LGPD**: reduzir para uma linha discreta.
- **Responsivo**: card bem ajustado em telas pequenas.

## Regras de design
- Usar exclusivamente tokens semânticos do `src/styles.css`.
- Manter glassmorphism com `glass-surface` / `glass-strong` já existentes.
- Não introduzir novas cores hardcoded.
- Preservar todas as funcionalidades: login, cadastro, validação, redirecionamento, carrinho, catálogo.

## Validação
- Build sem erros.
- Verificar visualmente no preview desktop e mobile.
- Confirmar que `/auth` continua autenticando e `/` continua listando produtos e abrindo carrinho.
