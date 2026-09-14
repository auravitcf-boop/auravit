# Plano — reorganização do admin, pedidos e follow-ups

## Objetivo
Corrigir os fluxos apontados e deixar Dashboard, Pedidos, clientes, links e Follow-ups consistentes, com dados importantes armazenados em campos próprios e disponíveis em qualquer dispositivo.

## Implementação

### 1. Dashboard sempre mensal
- Filtrar pedidos, receita, lucro, despesas, resultado, novos clientes, follow-ups e lista de pedidos pelo mês atual.
- Corrigir os rótulos para deixar explícito o período exibido e remover percentuais estáticos que não representam dados reais.
- Evitar totais históricos nos indicadores do relatório.

### 2. Remover “Operação do Dia”
- Remover a opção da navegação, sua página e o código exclusivo dessa tela.
- Manter “Pedidos” e “Rotas de Entrega” como áreas independentes.
- Fazer o endereço antigo de Operação direcionar para o Dashboard, evitando um link quebrado.

### 3. Reorganizar Pedidos
- Corrigir o filtro “Pendentes” e incluir corretamente “Aguardando cliente” entre os filtros disponíveis.
- Mostrar o mês atual primeiro e agrupar os meses anteriores em seções recolhidas com título, quantidade e total do mês.
- Manter busca e filtro de status funcionando também nos meses arquivados.
- Exibir o ícone de copiar link em todo pedido criado por link que ainda tenha um link válido, sem depender de estar com status “Pendente”.

### 4. Separar dados do pedido
- Criar campos próprios no pedido para forma de pagamento, parcelas, tipo de entrega e uma fotografia dos dados de contato/endereço usados naquela venda.
- Atualizar criação, edição, página pública, resumo e rotas de entrega para ler e gravar cada informação no lugar correto.
- Deixar “Observações” apenas para texto livre, impedindo novas duplicações a cada edição.
- Migrar os pedidos existentes: extrair, quando possível, endereço, referência, entrega e parcelamento já presentes nas observações; preservar qualquer texto não reconhecido como observação.

### 5. Simplificar a janela do link
- Refazer a janela aberta no admin após criar um pedido por link.
- Deixar apenas duas ações principais: **Copiar mensagem com o link** e **Editar mensagem padrão**.
- Salvar a mensagem padrão nas Configurações de Taxas já compartilhadas pelo sistema, em vez de somente no navegador.
- Manter a página pública do cliente com resumo, dados e pagamento.

### 6. Pagamento no Novo Pedido
- Para pedidos que não são por link, oferecer **Pix**, **Cartão** e **Dinheiro**.
- Ao escolher Cartão, mostrar de 1x a 12x com as mesmas taxas e valores calculados no checkout.
- Salvar a quantidade de parcelas no pedido e exibi-la no resumo, edição e demais telas relevantes.

### 7. Evitar cliente duplicado por telefone
- Normalizar o telefone antes da comparação.
- Ao informar um telefone já cadastrado, avisar que o cliente existe, selecionar automaticamente esse cadastro e continuar o pedido com ele.
- Reaproveitar o cliente existente em vez de criar outro registro; tratar também a duplicidade já existente sem bloquear o fluxo.

### 8. Persistir follow-ups manuais
- Criar uma tabela protegida para follow-ups manuais, com cliente opcional, nome, telefone, data, observação, modelo, situação e autor.
- Substituir o armazenamento local por leitura e gravação no banco para criar, editar, concluir, reabrir e excluir.
- Manter a visualização unificada entre follow-ups automáticos de pedidos e follow-ups manuais.

## Detalhes técnicos
- Alteração de banco com permissões explícitas e políticas restritas a administradores.
- Índice por data de pedido para sustentar o histórico mensal.
- Atualização dos tipos, serviços e consultas após a migração.
- Preservação do tema Charcoal Dark e dos padrões atuais do admin.
- Validação final dos fluxos no computador e celular: filtros, arquivos mensais, criação manual, cartão parcelado, cliente repetido, link público e persistência de follow-up.
