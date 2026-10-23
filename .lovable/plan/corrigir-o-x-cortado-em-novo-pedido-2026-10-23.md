# Corrigir o X cortado em Novo Pedido

O botão de fechar (X) da janela Novo Pedido fica colado no canto arredondado e é cortado pela borda.

## O que muda
- O X é movido um pouco para dentro (mais afastado do canto e do topo).
- Ganha um círculo de fundo discreto, para ficar inteiro e fácil de tocar.
- Só a janela Novo Pedido muda. As outras janelas continuam iguais.

## Detalhes técnicos
- `src/components/admin/OrdersTab.tsx` (DialogContent da linha 880): adicionar no className um seletor para o botão de fechar padrão, por exemplo `[&>button:last-child]:right-5 [&>button:last-child]:top-5 [&>button:last-child]:z-20 [&>button:last-child]:grid [&>button:last-child]:h-9 [&>button:last-child]:w-9 [&>button:last-child]:place-items-center [&>button:last-child]:rounded-full [&>button:last-child]:bg-muted/60`.
- Conferir com Playwright que o X aparece inteiro no desktop e no celular.
