# Aviso automático de entrega pelo WhatsApp

## Objetivo
Quando o entregador marcar uma parada como **Entregue**, enviar automaticamente ao WhatsApp do cliente:

> Olá, {nome}! Seu pedido foi entregue com sucesso. Obrigado por comprar com a Auravit.

## Implementação

1. **Conectar o WhatsApp Business**
   - Vincular o número empresarial da Auravit ao projeto.
   - Criar a mensagem como modelo transacional e submetê-la à aprovação da Meta.
   - A aprovação pode levar até 48 horas; o envio automático começa quando o modelo estiver aprovado.

2. **Disparar somente na conclusão real da entrega**
   - Integrar o envio aos dois fluxos existentes: acesso do entregador por telefone e acesso por link seguro.
   - Enviar apenas na mudança de “Saiu para entrega” para “Entregue”.
   - Não enviar ao desmarcar uma entrega.
   - Se a mesma entrega for marcada novamente, impedir mensagem duplicada para a mesma conclusão já processada.

3. **Usar os dados corretos do pedido**
   - Buscar nome e telefone no snapshot do pedido, com alternativa para o cadastro do cliente.
   - Normalizar o telefone para o padrão internacional brasileiro.
   - Se não houver telefone válido, concluir a entrega normalmente e registrar que o aviso não pôde ser enviado.

4. **Registrar e acompanhar os avisos**
   - Criar um histórico protegido com pedido, destinatário, data, identificador da mensagem e estado: aceito, enviado, entregue, lido ou falhou.
   - Receber e validar os retornos oficiais do WhatsApp para atualizar esse estado.
   - Manter falhas de notificação separadas da operação logística: o pedido continua como Entregue mesmo se o WhatsApp estiver temporariamente indisponível.

5. **Feedback na tela do entregador**
   - Após concluir, informar “Entrega concluída e cliente avisado”.
   - Em caso de falha, informar “Entrega concluída; aviso não enviado” sem bloquear o trabalho.

6. **Validação**
   - Testar telefone válido, ausente e inválido.
   - Testar conclusão, desmarcação e nova marcação para confirmar a prevenção de duplicidade.
   - Confirmar que os estados de envio retornados pelo WhatsApp aparecem no histórico.

## Estrutura técnica
- O envio será realizado somente no servidor, sem expor credenciais no navegador.
- Será criada uma caixa de entrada persistente para os retornos do WhatsApp e uma tabela de mensagens enviadas, ambas protegidas.
- O endpoint público de retorno validará a assinatura antes de salvar qualquer evento.
- A mudança de status do pedido continuará sendo independente da disponibilidade do WhatsApp.
