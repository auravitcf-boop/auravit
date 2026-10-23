# Login, checkout, fundo claro e ajustes do painel

## 1. Página de login (/auth)
- Layout limpo inspirado na imagem 1: título grande "Bem-vindo de volta" / "Crie sua conta", subtítulo curto, campos com rótulo em cima e linha fina por baixo (estilo da referência), botão azul em pílula "Entrar", link "Não tem conta? Criar conta" no rodapé do cartão.
- Mantém o cartão de vidro (glassmorphism), logo pequeno no topo e o aviso LGPD. Sem redes sociais nem textos novos.
- Desktop: cartão centralizado com um painel de boas-vindas lateral em vidro azul (só título + logo); celular: só o cartão.

## 2. Fundo das páginas claras
- Gradiente suave azul-claro → branco, com 2–3 bolhas de luz desfocadas e uma textura discreta de pontos/linhas. Vale para loja, produto, checkout, login, Minha conta, link do pedido e /rotas no modo claro. Leve (só CSS, sem imagens).

## 3. Checkout (imagem 2 como tema)
- Topo em faixa azul com degradê e cantos arredondados, com os passos atuais mostrados como círculos ligados por linha (passo atual destacado).
- Conteúdo num cartão branco que "sobe" sobre a faixa, com cartão de destaque do total e linhas de resumo rótulo-cinza / valor-escuro.
- Mesmos campos, regras e botão "Finalizar pelo WhatsApp" — nenhuma informação nova. Destaque em azul (sem laranja).

## 4. Painel (admin)
- Fundo volta à cor antiga do painel (#0f1113, grafite neutro) e os brilhos marrons são removidos; cartões e bordas passam a tons neutros frios. Azul continua como cor principal.
- Menu pílula: remover o logo do topo.
- Conteúdo ganha margem à esquerda igual à largura da pílula + espaço, para nada ficar escondido atrás dela (no celular continua abrindo pelo botão).

## 5. Calculadora
- Dois campos editáveis: "Cabeçalho da mensagem" (antes da lista 1x–12x) e "Rodapé" (padrão "Qual opção de parcelamento fica melhor?"). Salvos nas configurações, usados no botão Copiar, com botão "Restaurar padrão".

## 6. Follow-ups
- Corrigir o selo "ATRASADO" e o texto da data que ficam cortados: espaçamento e quebra de linha corretos no card.

## Detalhes técnicos
- styles.css: `.dark` tokens neutros (bg #0f1113, card rgba neutro), `--page-glow` claro com mais camadas; utilitário `page-decor` para elementos de fundo.
- auth.tsx + AuthCard.tsx reescritos; checkout.tsx só camada visual.
- admin.tsx: remover img do logo na pílula; `md:pl-[pílula+gap]` no main.
- Migração: `fee_message_header`, `fee_message_footer` em app_settings; `buildInstallmentMessage` aceita header/footer + teste atualizado.
- FollowUpsTab.tsx: ajustar flex/leading/overflow do selo e linha de data.
