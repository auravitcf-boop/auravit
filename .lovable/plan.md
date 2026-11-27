# Google Contatos: um contato por cliente, sempre atualizado

## O que vi hoje
- No sistema, cada cliente existe uma vez só (119 clientes, 119 telefones diferentes) e cada um tem um contato do Google ligado a ele. Não há fila de envio presa nem erro registrado.
- O contato é criado quando o cliente aparece pela primeira vez. Depois disso, mudanças no cadastro do cliente atualizam esse mesmo contato.
- O ponto fraco: antes de criar, o sistema não pergunta ao Google se já existe um contato com aquele telefone. Por isso podem aparecer repetidos quando o contato já existia no Google (salvo à mão pelo celular, por uma integração antiga, ou pelo mesmo número escrito de outro jeito).

## O que muda
1. **Conferir antes de criar:** antes de criar um contato, o sistema procura no Google pelo telefone (os 11 últimos dígitos). Se achar, liga o cliente a esse contato e só o atualiza. Se não achar, cria um novo.
2. **Pedido novo atualiza o mesmo contato:** a cada pedido, os dados que a pessoa preencher (nome, e-mail, endereço) passam para o cadastro do cliente e atualizam o contato dele no Google, sem criar outro.
3. **Limpar os repetidos que já existem:** um botão em Configurações › Google Contatos, "Procurar repetidos", que lista os contatos do Google com o mesmo telefone. Você confere a lista e confirma. O sistema mantém o contato ligado ao cliente e apaga só os outros. Nada é apagado sem a sua confirmação.
4. **Indicador no cliente:** o ícone de contato continua mostrando se o cliente está salvo. Se a última atualização falhar, ele mostra um aviso.

## Detalhes técnicos
- `google_sync.tick`: antes de `people:createContact`, chamar `people:searchContacts?query=<últimos 11 dígitos>&readMask=phoneNumbers` (com uma busca de aquecimento vazia, como o Google exige). Se houver resultado com o telefone normalizado igual, gravar `google_contact_id` e enfileirar em `google_sync.updates`. Isso vira um estágio `search → create` em `google_sync.jobs`.
- Ao criar ou editar um pedido com cliente, conferir que o upsert de `clients` dispara `trg_google_contact_update` (`queue_update` já faz um update por cliente graças ao `on conflict`).
- Repetidos: server function só para admin que lista as conexões (`people/me/connections`, com paginação), agrupa por telefone normalizado e devolve os grupos. Exclusão confirmada via `google_sync.deletions` (já existente), nunca apagando o `google_contact_id` ligado ao cliente.
- Teste de normalização do telefone para a comparação (com/sem +55, com/sem 9, máscara).
- Primeiro passo da implementação: contar no Google quantos telefones repetidos existem hoje, para confirmar que a causa são contatos já existentes no Google.
