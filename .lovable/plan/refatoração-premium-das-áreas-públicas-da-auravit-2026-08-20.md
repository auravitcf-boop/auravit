# Refatoração Premium das Áreas Públicas da Auravit

Este plano visa a reconstrução completa das interfaces públicas da Auravit, transformando-as em uma experiência de software premium, profissional e minimalista, mantendo a separação visual total das áreas administrativas (Charcoal Dark).

## Design System Premium (Áreas Públicas)
- **Cores**: Branco neve (#FFFFFF), Azul Auravit Profissional (#0870C9), Cinza suave (#F8FAFC), Ardósia (#0F172A).
- **Tipografia**: Montserrat para títulos (font-display), Poppins para corpo, JetBrains Mono para códigos/números.
- **Estética**: Bordas arredondadas (24px a 40px), sombras profundas mas sutis, micro-interações de estado, glassmorphism suave em headers.

## Ações por Rota

### 1. Homepage (`src/routes/index.tsx`)
- Reconstruir o Header com efeito glassmorphism e navegação minimalista.
- Novo layout de grid de produtos com cards densos em informação mas visualmente limpos.
- Seção Hero minimalista focando na proposta de valor "Saúde & Performance".

### 2. Autenticação (`src/routes/auth.tsx`)
- Refinar o card centralizado (40px rounding).
- Inputs com animações de foco e ícones minimalistas.
- Botões com gradientes sutis e sombras de elevação.

### 3. Checkout (`src/routes/checkout.tsx`)
- Transformar em uma experiência de etapa única fluida.
- Agrupamento visual de informações (Comprador, Entrega, Pagamento).
- Resumo do pedido flutuante em telas grandes.
- Botão "Finalizar via WhatsApp" com destaque visual premium.

### 4. Minha Conta (`src/routes/minha-conta.tsx`)
- Sidebar minimalista com ícones lineares.
- Dashboard de pedidos com badges de status coloridas em tons pastel/claro.
- Cards de pedidos expansíveis com detalhes densos.

### 5. Obrigado (`src/routes/obrigado.tsx`)
- Tela de confirmação com animação de sucesso (Checkmark).
- Resumo rápido do pedido e guia visual de "Próximos Passos".

### 6. Privacidade (`src/routes/privacidade.tsx`)
- Layout de leitura focada (typography-first).
- Navegação rápida por seções.

## Detalhes Técnicos
- Utilização de Tailwind v4 com tokens semânticos.
- Manutenção da lógica de `AuthGate` e `AlertProvider`.
- Garantia de que a classe `.dark` nunca seja aplicada nestas rotas (controle via `__root.tsx`).
- Otimização de imagens e carregamento via componentes `ProductCard`.
