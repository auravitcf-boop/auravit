# Plano de evolução Auravit

## 1. Backend (Lovable Cloud)
Ativar Cloud e criar schema:

- `profiles` (id, name, email, created_at) — trigger em `auth.users`.
- `user_roles` (user_id, role enum `admin|user`) + função `has_role()` SECURITY DEFINER. **Convite manual**: primeiro admin criado manualmente via SQL após seu signup; novos admins promovidos por outro admin no painel.
- `categories` (id, name, created_at).
- `products` (todos os campos atuais + `owner_id`, timestamps).
- `clients` (id, name, whatsapp, created_at).
- `orders` (id, client_id, client_name, client_phone, status, subtotal, discount_type `percent|amount`, discount_value, total, notes, created_at, follow_up_done).
- `order_items` (id, order_id, product_id, name, unit_price, quantity, variant, doses_per_unit, weeks_per_dose, item_discount_type, item_discount_value, line_total).
- `expenses` (id, item, quantity, unit_value, total_value, supplier, payment_method, notes, purchased_at, created_at).
- RLS: leitura/escrita restrita a `has_role(auth.uid(),'admin')` em todas as tabelas de negócio. `profiles`: usuário lê o próprio; admin lê todos. Grants apropriados para `authenticated` e `service_role`.

## 2. Autenticação
- Página `/auth` com login e signup (email/senha).
- Layout `_authenticated/route.tsx` gerenciado protegendo `/admin`.
- Remover `PinGate` e chaves PIN do localStorage.
- Header do admin exibe email + botão sair. Aba "Equipe" para admins listarem usuários e promover a admin.
- Primeiro admin: após seu primeiro signup, promovo você via migration (peço o email).

## 3. Migração de dados
- Serviço `src/services/db.ts` com CRUD tipado (Supabase client) para products, clients, orders, categories, expenses.
- Substituir todos os `storage.getX/setX` do admin e catálogo por queries do Cloud usando TanStack Query.
- Remover `useLocalValue` das telas migradas; manter apenas para carrinho do cliente (localStorage local do visitante faz sentido).
- Botão único "Importar dados locais" (uma vez) que envia o que existir no localStorage para o banco.

## 4. Novo módulo: Despesas
Nova aba "Despesas" no admin com:
- Toolbar (busca + botão "Nova despesa").
- Tabela: data, item, qtd, valor unit., total, fornecedor, forma de pagamento, ações.
- Dialog de cadastro/edição: item (texto), quantidade (num), valor unitário (num — total auto-calculado), fornecedor (texto), forma de pagamento (Select fixo: **Pix, Cartão, Boleto, Dinheiro, Transferência**), data, observações.
- KPI no Dashboard: total de despesas do mês + margem líquida (receita − despesas).

## 5. Criação de pedidos pelo admin
Novo botão "Novo pedido" na aba Pedidos abre dialog:
- Buscar/selecionar cliente existente ou criar novo (nome + whatsapp).
- Adicionar itens: buscar produto → escolher variante (ampola/caixa quando aplicável) → quantidade → **desconto por item (R$ ou %)**.
- Campo de **desconto do pedido (R$ ou %)** aplicado sobre o subtotal já com descontos de item.
- Preview de subtotal, descontos e total.
- Status inicial selecionável.

## 6. Descontos em pedidos existentes
- Card do pedido expandido ganha edição inline: cada item mostra "Aplicar desconto" (R$/%), e o rodapé mostra desconto do pedido editável.
- Total recalculado automaticamente e persistido.

## 7. Polimento visual (admin premium)
- Refinar tokens: superfícies em camadas (`--surface-1/2/3`), sombras suaves, bordas 1px `hsl(var(--border)/0.6)`, cantos 14px consistentes.
- Tipografia: display para títulos grandes; body em pesos 400/500/600 sem 700 solto; números em `font-feature-settings: "tnum"`.
- Densidade: espaçamento vertical 4/8/12/24/40 respeitado em toolbars, tabelas e cards.
- Skeleton de carregamento em todas as listas via TanStack Query.
- Empty states com ilustração leve (ícone + copy) padronizados.

## 8. Performance / PageSpeed
- `loading="lazy"` + `decoding="async"` em todas as `<img>` (catálogo, cards, produto).
- `fetchpriority="high"` na imagem principal da página de produto.
- Rotas `admin` e `produto.$id` com `React.lazy` + `Suspense` para tirar o bundle admin do carregamento inicial da home.
- `queryClient` com `staleTime` razoável para listas do catálogo.
- Preconnect para o Supabase no `__root.tsx`.
- Verificar `vite-imagetools` para servir WebP dos assets estáticos.
- Meta description e og:title específicos por rota já existentes revisados.

## 9. Ordem de execução
1. Ativar Cloud → migrations (schema + RLS + grants).
2. Auth: `/auth`, layout autenticado, remover PIN.
3. `src/services/db.ts` + hooks Query.
4. Migrar Products/Clients/Orders/Categories para Cloud.
5. Módulo Despesas.
6. Novo pedido + descontos.
7. Polimento visual + performance.

## Detalhes técnicos
- Server functions apenas onde exigir service role (ex.: promover usuário). CRUD comum via cliente browser Supabase + RLS.
- Discount armazenado como `{type, value}` no pedido/item; total sempre recalculado no server via trigger `before insert/update` em `order_items`/`orders` para evitar divergência.
- Aba "Equipe" acessível só a admin (checa `has_role` no client + RLS no server).

## Perguntas rápidas antes de começar
- **Qual email vai ser o primeiro admin?** (para eu promover automaticamente após seu signup)
- Aceita que o carrinho do cliente público continue em localStorage (não precisa login para comprar)?
