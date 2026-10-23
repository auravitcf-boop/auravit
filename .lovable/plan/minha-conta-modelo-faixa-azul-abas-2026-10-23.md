# Minha conta: modelo Faixa azul + abas

## O que muda
- **Topo:** uma faixa azul com pontinhos. Nela ficam a inicial em um círculo branco, "Olá, Nome" e o e-mail. À direita, dois cartões brancos: Pedidos e Favoritos, com os números reais.
- **Abas:** "Meus pedidos", "Favoritos" e "Dados pessoais" passam a ser pílulas lado a lado. A aba escolhida fica azul. A coluna "Navegação" da esquerda sai.
- **Conteúdo:** um cartão branco largo com o conteúdo da aba. O aviso "Nenhum pedido ainda" e o botão "Ir para o catálogo" continuam.
- **Ajuda:** o "Suporte prioritário" vira uma faixa no rodapé, "Precisa de ajuda?", com o botão "Conversar no WhatsApp".
- O fundo continua claro, e o seu logotipo e o menu do topo não mudam.
- No celular, os cartões de números ficam embaixo do nome e as abas podem ser arrastadas para o lado.

## Detalhes técnicos
- `src/routes/minha-conta.tsx`: reescrever o cabeçalho e trocar o layout de grade com sidebar por coluna única. As abas usam o `activeTab`/`setActiveTab` que já existem; o conteúdo das abas e o link do WhatsApp continuam iguais.
- Usar só tokens (`bg-primary`, `text-primary-foreground`, `bg-card`), sem sombras com brilho.
- Conferir no computador e no celular.
