# Clientes: telefone formatado + cidade

## O que muda
Na lista de clientes do admin, a linha abaixo do nome passa a mostrar:

```text
(22) 99732-6823 | Macaé
```

- O número é sempre exibido no formato `(XX) XXXXX-XXXX`, mesmo que esteja salvo só com dígitos.
- Ao lado, separado por `|`, aparece a cidade do cliente (com UF quando existir). Se o cliente não tiver cidade cadastrada, mostra apenas o telefone.
- A busca continua funcionando por nome e por telefone (com ou sem máscara).

## Detalhe técnico
- `src/components/admin/ClientsTab.tsx`: usar `maskPhone` (de `src/utils/format.ts`) ao renderizar `c.whatsapp` na linha da lista e concatenar `c.city` quando presente.
- Ajustar o filtro de busca para comparar também os dígitos do telefone e a cidade.
