No cartão "Data" do detalhe do pedido, mostrar somente a data (ex.: 26/10/2026), sem a hora, para não ficar cortado com "19:...".

Técnico: em `OrderDetailView.tsx` (cartão Data), trocar `formatDate(o.createdAt)` por `new Date(o.createdAt).toLocaleDateString("pt-BR")`. A lista lateral e o andamento continuam iguais.
