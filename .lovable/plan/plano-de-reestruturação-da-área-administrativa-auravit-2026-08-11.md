# Plano de Reestruturação da Área Administrativa - Auravit

O objetivo é transformar a área administrativa em uma ferramenta profissional, intuitiva e funcional, reduzindo a poluição visual e simplificando os fluxos operacionais, mantendo a estética Glassmorphism de forma elegante.

## 1. Reestruturação do Fluxo de Pedidos (Prioridade Máxima)
- **Problema**: Formulário complexo, poluído e com falhas na persistência.
- **Solução**: Implementar um formulário em etapas (Stepper) ou seções claramente divididas.
    - **Etapa 1: Cliente**: Seleção rápida de cliente existente ou cadastro simplificado (apenas Nome/WhatsApp).
    - **Etapa 2: Produtos**: Interface de seleção de produtos otimizada com busca e separação clara entre Caixa/Ampola.
    - **Etapa 3: Pagamento e Entrega**: Configuração de frete, método de pagamento e data de entrega.
    - **Correção Técnica**: Garantir que a criação de pedidos via `useOrderMutations` persista corretamente no Supabase e limpe o estado.

## 2. Simplificação da Operação do Dia
- **Problema**: Excesso de informações e cards, dificultando a tomada de decisão rápida.
- **Solução**:
    - **Dashboard de Operação**: Reduzir os 5-6 KPIs para apenas 3 essenciais (Pendentes, Em Entrega, Concluídos Hoje).
    - **Fila de Trabalho**: Substituir as colunas poluídas por uma lista única ou abas minimalistas com hierarquia visual clara (quem precisa de atenção primeiro).
    - **Ação Rápida**: Botões de ação mais diretos e menos menus aninhados.

## 3. Unificação da Gestão de Rotas
- **Problema**: Funcionalidades duplicadas ("Rotas de Entrega" e "Gestão de Rotas").
- **Solução**: 
    - Remover a "Gestão de Rotas" redundante da aba de Operação.
    - Consolidar tudo na aba "Rotas de Entrega".
    - Melhorar a visualização da rota selecionada: motorista, lista de paradas em ordem, e status geral.

## 4. Redesign de Cadastro de Clientes e Produtos
- **Problema**: Formulários visulamente carregados e falhas no cadastro de clientes.
- **Solução**:
    - **Clientes**: Formulário compacto (Nome, WhatsApp, Localização). Corrigir bug de persistência se houver.
    - **Produtos**: Organizar campos por importância (Preço da Caixa em destaque, Ampola como opcional logo abaixo). Ocultar configurações avançadas por padrão.

## 5. Refinamento de UI (Glassmorphism Elegante)
- **Princípio**: Menos é mais.
- **Mudanças**:
    - Aumentar o espaçamento (gap) entre elementos.
    - Padronizar sombras e bordas semi-transparentes.
    - Usar cores de destaque (brand) apenas para ações principais (CTAs).
    - Melhorar o feedback visual (states de carregamento, sucesso e erro).

## Detalhes Técnicos
- **Arquivos afetados**:
    - `src/routes/admin.tsx`: Limpeza da navegação e cabeçalho.
    - `src/components/admin/OrdersTab.tsx`: Redesign completo do `OrderFormDialog`.
    - `src/components/admin/OperationTab.tsx`: Simplificação drástica da visualização.
    - `src/components/admin/RoutesTab.tsx`: Melhorias na organização das rotas.
    - `src/components/admin/ClientsTab.tsx` & `ProductsTab.tsx`: Limpeza dos formulários.
- **Sincronização**: Garantir que o `useRealtimeOperations` continue funcionando para refletir as mudanças instantaneamente.
