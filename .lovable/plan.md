# Áreas de entrega por cidade (remover bairro)

As taxas de motoboy passam a ser definidas por **cidade + UF**, sem bairro.

## O que muda

### Banco de dados
- Remover o campo de bairro da tabela de áreas de entrega.
- Como podem existir várias linhas da mesma cidade (uma por bairro), consolidar: manter uma linha por cidade+UF (a de menor taxa) e apagar as duplicadas antes de criar o novo índice único por cidade+UF.

### Tela "Áreas de entrega — Motoboy" (Configurações)
- Formulário passa a ter apenas: Cidade, UF, Taxa (R$) e a opção Frete grátis.
- Lista mostra cidade/UF, valor (`R$ 15,00` ou `Grátis`), edição da taxa, alternar grátis, ativar/desativar e excluir.
- Validação de duplicidade agora é por cidade+UF.

### Checkout
- Após o CEP, a comparação usa apenas a cidade (sem acentos/maiúsculas). Se a cidade tiver área ativa, aparece 🏍️ Motoboy com o valor (ou Grátis); caso contrário só 📦 Padrão.
- Se o CEP mudar para uma cidade não atendida, a seleção volta para Padrão automaticamente.

## Detalhes técnicos
- Migração: consolidar linhas duplicadas em `public.delivery_configs`, `DROP COLUMN district_name`, remover o índice único antigo e criar índice único em `lower(city_name), upper(state)`.
- `src/services/db.ts`: remover `districtName` do tipo, mapper, ordenação e upsert.
- `src/components/admin/DeliveryAreasSection.tsx`: remover campo/estado de bairro e ajustar a checagem de duplicidade.
- `src/routes/checkout.tsx`: remover `district` da lógica de match do motoboy (mantendo o bairro apenas para o endereço enviado no WhatsApp).
