/**
 * Atualização dos pedidos por partes: o painel pede primeiro uma lista leve (id + marcas de mudança)
 * e baixa por inteiro só os pedidos novos ou alterados. Os demais vêm da memória.
 */
export type OrderStamp = {
  id: string;
  updated_at: string | null;
  order_items: { id: string; quantity: number; price: number; line_total: number }[] | null;
};

/** Muda quando o pedido ou qualquer item dele muda (os itens são regravados à parte do pedido). */
export function stampOf(s: OrderStamp): string {
  const items = (s.order_items ?? [])
    .map((i) => `${i.id}:${i.quantity}:${i.price}:${i.line_total}`)
    .sort()
    .join("|");
  return `${s.updated_at}#${items}`;
}

/** De tempos em tempos recarrega tudo: nome do entregador e foto do produto mudam fora do pedido. */
const FULL_EVERY_MS = 10 * 60_000;
/** Ids por busca: mantém o endereço da consulta curto. */
const CHUNK = 60;

type Source<T> = {
  stamps: () => Promise<OrderStamp[]>;
  all: () => Promise<T[]>;
  byIds: (ids: string[]) => Promise<T[]>;
  now?: () => number;
};

export function createOrdersSync<T extends { id: string }>({
  stamps,
  all,
  byIds,
  now = Date.now,
}: Source<T>) {
  let known = new Map<string, { stamp: string; order: T }>();
  let fullAt = 0;

  return async function load(): Promise<T[]> {
    // A lista leve vem antes: se algo mudar no meio, a próxima atualização percebe a diferença.
    const list = await stamps();
    if (list.length === 0) {
      known = new Map();
      return [];
    }
    const changed = list.filter((s) => known.get(s.id)?.stamp !== stampOf(s)).map((s) => s.id);
    const full =
      known.size === 0 || now() - fullAt > FULL_EVERY_MS || changed.length > list.length / 2;
    const chunks: string[][] = [];
    if (!full)
      for (let i = 0; i < changed.length; i += CHUNK) chunks.push(changed.slice(i, i + CHUNK));
    const fetched = full ? await all() : (await Promise.all(chunks.map((ids) => byIds(ids)))).flat();
    if (full) fullAt = now();

    const fresh = new Map(fetched.map((o) => [o.id, o]));
    const next = new Map<string, { stamp: string; order: T }>();
    for (const s of list) {
      // Pedido apagado entre as duas buscas não volta em `fresh` e sai da lista.
      const order =
        fresh.get(s.id) ?? (full || changed.includes(s.id) ? undefined : known.get(s.id)?.order);
      if (order) next.set(s.id, { stamp: stampOf(s), order });
    }
    known = next;
    return [...next.values()].map((v) => v.order);
  };
}
