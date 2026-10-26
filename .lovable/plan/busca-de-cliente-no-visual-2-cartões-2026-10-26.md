# Busca de cliente no visual "2 · Cartões"

## O que muda
- A lista de resultados passa a ter um fundo sólido. O que está atrás dela não aparece mais.
- Topo da lista: "N clientes encontrados".
- Cada cliente aparece num cartão com:
  - o nome escrito normalmente (sem tudo em maiúsculas), com o trecho buscado em azul;
  - o ícone do WhatsApp e o telefone;
  - a cidade numa etiqueta, quando estiver cadastrada;
  - o botão azul "Selecionar" à direita (o cartão inteiro também pode ser clicado).
- A lista tem altura máxima e rola por dentro.
- No celular, o botão "Selecionar" vai para baixo do nome, para nada ficar apertado.
- Vale para Novo pedido/Editar e para a busca de Clientes.

## Detalhes técnicos
- Criar um componente compartilhado `ClientSearchResults` em `src/components/admin/` usando os tokens do tema (`bg-popover`, `border-border`, `text-primary`).
- Usar esse componente nos resultados de busca de `OrdersTab.tsx`/`OrderForm.tsx` e de `ClientsTab.tsx`, sem mudar a lógica de busca nem a de seleção.
- Dropdown com `z-50` e fundo opaco; o destaque do trecho buscado ignora acentos e maiúsculas.
- Conferir com Playwright em 360px e 1280px.
