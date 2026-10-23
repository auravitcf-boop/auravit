# Login no celular igual ao computador + tirar sombra do Resumo

Veja a imagem antes de aprovar.

## Login no celular
- Uma tela só, num único cartão branco (sem a tela "Olá!" separada com dois botões).
- **Parte de cima, azul:** "Olá!" com o risco branco, o texto de boas-vindas e a boneca sentada, igual ao painel do computador.
- **Parte de baixo, branca:** "Bem-vindo de volta!", "Entre para continuar", Email, Senha, botão **Entrar** e "Não tem conta? Criar conta".
- Em "Criar conta", a parte azul continua em cima e o formulário de cadastro fica embaixo.
- O aviso da LGPD aparece em letra pequena no fim.

## Novo pedido
- O cartão azul "Resumo do pedido" fica sem a sombra azul embaixo.

## Detalhes técnicos
- `src/components/auth/AuthScreen.tsx`: no ramo mobile (`!isWide`), remover a view "welcome" e renderizar direto um cartão com o `AuthPromo` compacto no topo (reaproveitado do desktop) e o formulário atual embaixo. A lógica de login/cadastro continua igual.
- `src/components/admin/OrdersTab.tsx` linha 1225: remover `shadow-[0_20px_50px_-20px_var(--primary)]`.
