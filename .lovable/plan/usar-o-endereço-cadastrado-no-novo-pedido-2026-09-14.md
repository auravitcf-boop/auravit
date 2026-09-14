# Usar o endereço cadastrado no Novo Pedido

## Objetivo
Ao escolher um cliente no Novo Pedido, preencher automaticamente a etapa **Logística** com o endereço já salvo no cadastro dele.

## Alterações
- Centralizar o preenchimento dos dados do cliente selecionado, incluindo CEP, rua, número, complemento, bairro, cidade, estado e ponto de referência.
- Aplicar esse preenchimento tanto na seleção pela busca quanto quando um telefone digitado corresponde a um cliente já existente.
- No caso de telefone duplicado, usar o cadastro encontrado e seu endereço antes de criar o pedido, sem apagar o endereço existente com campos vazios.
- Manter os campos editáveis para permitir um endereço de entrega diferente apenas naquele pedido; a alteração continuará sendo salva no pedido e no cadastro conforme o comportamento atual.
- Ao editar um pedido existente, preservar primeiro o endereço registrado no próprio pedido e usar o cadastro do cliente somente como alternativa quando esses dados estiverem ausentes.

## Validação
- Criar pedido escolhendo cliente com endereço completo e confirmar o preenchimento da etapa Logística.
- Criar pedido digitando telefone já cadastrado e confirmar o reaproveitamento do cliente e do endereço.
- Verificar cliente sem endereço, endereço alterado no pedido e edição de pedido antigo.
