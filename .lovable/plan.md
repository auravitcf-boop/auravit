# Plano: Alternância de tema em `/rotas`

Adicionar um controle claro/escuro em toda a área do entregador, mantendo o tema claro como padrão.

## Comportamento

- Exibir um botão com ícone de sol/lua no cabeçalho das rotas e no canto superior da tela de acesso por telefone.
- Iniciar sempre no tema claro quando ainda não houver preferência salva.
- Ao alternar, aplicar imediatamente o tema em toda a página `/rotas`.
- Salvar a escolha no próprio aparelho para restaurá-la nas próximas visitas.
- Manter essa preferência exclusiva de `/rotas`, sem alterar o tema do catálogo ou do painel administrativo.
- Adicionar nome acessível e dica ao botão para indicar “Usar tema escuro” ou “Usar tema claro”.

## Aparência

- Preservar o tema claro atual como padrão, com alto contraste para uso durante o dia.
- Criar a versão escura equivalente para tela de acesso, cabeçalho, rotas, entregas, menus, campos e estados de aviso.
- Evitar mudança brusca ou tema incorreto durante o carregamento inicial.

## Validação

- Testar a troca nas telas de acesso por telefone e por link.
- Confirmar que a escolha permanece após recarregar a página.
- Validar os dois temas no celular e no computador.
- Confirmar que `/admin` continua escuro e independente da escolha feita em `/rotas`.
