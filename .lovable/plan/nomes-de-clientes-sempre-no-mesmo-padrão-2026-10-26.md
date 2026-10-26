# Nomes de clientes sempre no mesmo padrão

## Regra
- Cada palavra começa com letra maiúscula e o resto fica em minúsculas.
- As palavras de ligação ficam em minúsculas: de, da, do, dos, das, e.
- Exemplos: "JOÃO DE SILVA" e "joão de silva" viram "João de Silva"; "MARIA DE ANTONIO" vira "Maria de Antonio".
- Acentos são mantidos, e espaços extras são removidos.

## Onde vale
- Nomes novos, venham de onde vierem: o cadastro em Clientes, Novo pedido, o checkout, o link do pedido e a criação de conta.
- Nomes já cadastrados: todos os clientes atuais e os pedidos deles são corrigidos uma única vez.
- A regra é aplicada também ao gravar no banco, então nenhum caminho fica de fora.

## Detalhes técnicos
- Função `formatPersonName()` em `src/utils/format.ts`, com um teste para cada regra: tudo maiúsculo, tudo minúsculo, palavras de ligação, acentos e espaços. Ela é usada na tela antes de salvar.
- Migração com a função SQL `public.format_person_name(text)`, usando `initcap` e depois colocando as palavras de ligação em minúsculas. Gatilhos BEFORE INSERT/UPDATE em `clients.name` e `orders.customer_name` (e em `profiles.name`, se essa coluna existir).
- Na mesma migração, um `UPDATE` corrige os nomes que já estão em `clients` e `orders`.
- A busca continua ignorando maiúsculas e minúsculas, então nada muda nela.
- Registrar a regra em `AGENTS.md`.
