# Rotas bloqueadas até o início e Operação do dia sem duplicação

## Área do entregador
- Antes do início, mostrar somente os dados gerais da rota: nome, data, estado **Aguardando início** e o botão **Iniciar rota**.
- Substituir a lista de entregas por um painel bloqueado com cadeado e uma mensagem clara de que endereços, clientes, valores e ações serão liberados após iniciar.
- Após iniciar, atualizar a tela imediatamente para **Rota em andamento** e revelar as entregas, endereços, contatos, cobrança, pagamento, Maps e conclusão.
- Aplicar a mesma regra tanto no acesso por telefone quanto no acesso pelo link seguro.

## Proteção dos dados
- Não enviar ao navegador do entregador os detalhes das paradas enquanto a rota não tiver `started_at`.
- Bloquear também no servidor qualquer tentativa de alterar entrega ou pagamento antes do início da rota.
- Manter o acesso completo do administrador, conforme definido.

## Operação do dia no admin
- Transformar **Rotas de hoje** na área principal e exclusiva das rotas da data atual.
- Manter os três indicadores: aguardando início, em andamento e concluídas.
- Exibir cada rota de hoje somente nesse bloco, com estado, entregador, progresso, total e todos os controles administrativos necessários: link, segurança, liberar/bloquear, editar, ver entregas, arquivar quando aplicável e excluir.
- Renomear a área inferior para **Outras rotas** e retirar dela todas as rotas de hoje, eliminando a duplicação mostrada na imagem.
- Preservar a seção recolhida de rotas arquivadas.

## Validação
- Conferir os estados antes e depois de iniciar uma rota por telefone e por link.
- Confirmar que nenhum endereço ou detalhe de entrega aparece nem é retornado antes do início.
- Conferir no admin que cada rota de hoje aparece uma única vez e continua com todas as ações disponíveis.
- Validar em desktop e celular, além da compilação e dos erros de execução.
