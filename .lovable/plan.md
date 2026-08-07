# Áreas de entrega por motoboy

## Situação atual (verificada)

- A tela de administração já tem uma seção "Taxas de Entrega por Bairro (Motoboy)" e o checkout já consulta essas áreas para decidir se mostra a opção de motoboy.
- **A tabela que guarda essas áreas nunca foi criada no banco.** Existe um arquivo de migração antigo que nunca foi aplicado e que, do jeito que está, falharia (usa uma função de permissão que foi movida para um esquema interno) e ainda cadastraria bairros fictícios de São Paulo.

Ou seja: hoje o cadastro de áreas não salva nada e o checkout nunca oferece motoboy. O trabalho é criar a base de dados correta e completar a tela.

## O que será feito

### 1. Criar a tabela de áreas de entrega
Campos: bairro, cidade, UF, valor da taxa, "frete grátis" (sim/não), ativo.
Regras de acesso:
- Qualquer visitante pode ler apenas as áreas ativas (necessário no checkout, inclusive sem login).
- Apenas administradores podem criar, editar e excluir.
- Nenhum bairro de exemplo será inserido — a lista começa vazia.

### 2. Tela de configuração (aba Configurações do admin)
Seção "Áreas de entrega — Motoboy", no mesmo tema escuro/glass do restante do painel:
- Formulário para adicionar área: Bairro, Cidade, UF, Taxa (R$) e a opção **Frete grátis** (ao marcar, o campo de valor é desabilitado e a taxa vira R$ 0).
- Lista das áreas cadastradas com: bairro/cidade, valor exibido como `R$ 15,00` ou `Grátis`, botão para ativar/desativar e botão para excluir (com confirmação).
- Edição inline do valor e do status de cada área.
- Estado vazio explicando que, sem áreas cadastradas, o checkout mostrará apenas o envio padrão.
- Validação: bairro e cidade obrigatórios, UF com 2 letras, taxa não negativa, sem duplicar bairro+cidade.

### 3. Ajustes no checkout
- A comparação bairro/cidade passa a ignorar acentos, maiúsculas e espaços extras (hoje só faz `lowercase`), evitando que "Sao Bento" não case com "São Bento".
- Quando a área é de frete grátis, a opção aparece como "🏍️ Motoboy — Grátis" e soma R$ 0 ao total.
- Se o CEP mudar para fora da área atendida, a seleção volta automaticamente para o envio padrão e o total é recalculado.

## Detalhes técnicos

- Migração: `public.delivery_configs` (`district_name`, `city_name`, `state`, `fee numeric`, `is_free boolean`, `is_active boolean`, timestamps), GRANTs para `anon` (leitura), `authenticated` e `service_role`, RLS com política pública de leitura de ativos e política de escrita via `private.has_role(auth.uid(), 'admin')`, índice único sobre `lower(district_name)` + `lower(city_name)`, e trigger `set_updated_at`. O arquivo de migração antigo não aplicado será removido.
- `src/services/db.ts` e `src/hooks/useDb.ts`: já possuem `listDeliveryConfigs` / `upsertDeliveryConfig` / `deleteDeliveryConfig` e os hooks; serão estendidos com `state` e `isFree` e terão os `as any` removidos após a regeneração dos tipos.
- `src/components/admin/SettingsTab.tsx`: substituição da seção atual pelo novo componente `src/components/admin/DeliveryAreasSection.tsx` para manter o arquivo enxuto.
- `src/routes/checkout.tsx`: normalização de texto compartilhada em `src/utils/format.ts` e ajuste do rótulo/valor da opção de motoboy.
