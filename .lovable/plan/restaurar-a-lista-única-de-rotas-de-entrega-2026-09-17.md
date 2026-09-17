# Restaurar a lista única de Rotas de Entrega

## Alteração
- Remover completamente o bloco **Operação do dia**, incluindo os três indicadores e a lista separada de rotas de hoje.
- Restaurar o título e a descrição anteriores da área principal de **Rotas de Entrega**.
- Voltar a exibir todas as rotas ativas, inclusive as de hoje, em uma única lista.
- Manter a seção recolhível de rotas arquivadas.
- Preservar todas as ações administrativas da lista: link, segurança, liberar/bloquear, arquivar, editar, ver entregas e excluir.

## Comportamento preservado
- O entregador ainda precisa clicar em **Iniciar rota**.
- Antes do início, endereços, entregas e ações continuam bloqueados.
- Ao iniciar, os pedidos vinculados continuam mudando para **Saiu para entrega**.
- Nenhum status ou dado existente será alterado no banco.

## Validação
- Confirmar que não existe mais conteúdo duplicado em Rotas de Entrega.
- Confirmar que rotas de hoje e de outras datas aparecem na mesma lista.
- Testar que o bloqueio antes do início e o botão **Iniciar rota** continuam funcionando.
- Conferir a tela em computador e celular.
