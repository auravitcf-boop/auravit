# Refatoração do Cálculo de Entrega por Motoboy

Substituição da lógica de entrega por uma baseada em distância da base de operação e regras regionais específicas (Búzios, Cabo Frio, São Pedro, Unamar, Rio das Ostras e Macaé).

## Alterações Propostas

### 1. Backend e Dados (Supabase)
- **Tabela `delivery_base`**: Armazenar o ponto de origem (Endereço, CEP, Coordenadas).
- **Tabela `delivery_rules`**: Armazenar as regras de cobrança (Cidade, Região, Tipo de Regra, Distância Máxima, Valor, Prioridade).
- **Serviços (`src/services/db.ts`)**:
    - Adicionar mappers e funções CRUD para `delivery_base` e `delivery_rules`.
    - Implementar a função `calculateDeliveryFee(addressData, distance)` que segue a ordem de prioridade definida (1º Região, 2º Cidade, 3º Distância).
    - Integrar com API de Geocodificação/Distância (usando estimativa por coordenadas se necessário ou integrando Google Maps).

### 2. Interface Administrativa
- **`DeliveryAreasSection.tsx`**:
    - Adicionar seção para configurar a **Base de Operação**.
    - Reformular a listagem de áreas para exibir as novas regras (permitindo definir se é por distância ou valor fixo, e especificar a região/bairro).
    - Garantir que as taxas sejam 100% configuráveis.

### 3. Checkout e Pedidos
- **`checkout.tsx`**:
    - Atualizar a lógica de cálculo de frete.
    - Ao identificar o CEP/Cidade, buscar a melhor regra aplicável.
    - Se for regra de distância, calcular a rota a partir da base.
    - Se não houver regra, omitir a opção "Motoboy".
- **`OrdersTab.tsx` / `OrderForm.tsx`**:
    - Garantir que a criação manual de pedidos no admin utilize a mesma lógica de cálculo de frete.

## Detalhes Técnicos
- **Cálculo de Distância**: Será necessário utilizar uma API de mapas (Google Maps Matrix ou similar) para obter a "distância por estrada". Caso não haja chave, utilizaremos a fórmula de Haversine como fallback inicial, mas alertaremos sobre a necessidade da API para precisão de rota.
- **Prioridade**: 
    1. Região específica (ex: Unamar).
    2. Regra de Cidade com distância (ex: Búzios <= 33km).
    3. Regra de Cidade genérica.
- **Migração**: A migração de banco de dados já foi realizada com sucesso.

## Checklist de Validação
- [ ] Validar regra de Unamar (R$ 15 fixo).
- [ ] Validar regra de Búzios (R$ 70 até 33km, R$ 80 acima).
- [ ] Validar regra de Cabo Frio com exceção do Hospital Jardim Esperança (R$ 50).
- [ ] Validar Rio das Ostras (Trevo, Costa Azul, Âncora, Mar do Norte).
- [ ] Validar que se não houver regra, o Motoboy não aparece no checkout.
