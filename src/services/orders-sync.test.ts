import { describe, expect, it, vi } from "vitest";
import { createOrdersSync, type OrderStamp } from "./orders-sync";

const row = (id: string, at: string, qty = 1): OrderStamp => ({
  id,
  updated_at: at,
  order_items: [{ id: `i-${id}`, quantity: qty, price: 10, line_total: 10 * qty }],
});

function setup(first: OrderStamp[]) {
  let list = first;
  let time = 1_000_000;
  const full = (s: OrderStamp) => ({
    id: s.id,
    at: s.updated_at,
    qty: s.order_items?.[0].quantity,
  });
  const all = vi.fn(async () => list.map(full));
  const byIds = vi.fn(async (ids: string[]) => list.filter((s) => ids.includes(s.id)).map(full));
  const load = createOrdersSync({ stamps: async () => list, all, byIds, now: () => time });
  return {
    load,
    all,
    byIds,
    set: (l: OrderStamp[]) => (list = l),
    pass: (ms: number) => (time += ms),
  };
}

describe("createOrdersSync", () => {
  const base = [row("c", "3"), row("b", "2"), row("a", "1")];

  it("baixa tudo só na primeira vez", async () => {
    const s = setup(base);
    expect((await s.load()).map((o) => o.id)).toEqual(["c", "b", "a"]);
    await s.load();
    expect(s.all).toHaveBeenCalledTimes(1);
    expect(s.byIds).not.toHaveBeenCalled();
  });

  it("busca só o pedido novo ou alterado, na ordem da lista", async () => {
    const s = setup(base);
    await s.load();
    s.set([row("d", "4"), ...base]);
    expect((await s.load()).map((o) => o.id)).toEqual(["d", "c", "b", "a"]);
    expect(s.byIds).toHaveBeenLastCalledWith(["d"]);
  });

  it("percebe item alterado mesmo sem mudar o pedido", async () => {
    const s = setup(base);
    await s.load();
    s.set([row("c", "3"), row("b", "2", 5), row("a", "1")]);
    expect((await s.load()).find((o) => o.id === "b")?.qty).toBe(5);
  });

  it("tira o pedido apagado e esvazia ao sair da conta", async () => {
    const s = setup(base);
    await s.load();
    s.set([base[0], base[2]]);
    expect((await s.load()).map((o) => o.id)).toEqual(["c", "a"]);
    s.set([]);
    expect(await s.load()).toEqual([]);
  });

  it("recarrega tudo depois de 10 minutos", async () => {
    const s = setup(base);
    await s.load();
    s.pass(11 * 60_000);
    await s.load();
    expect(s.all).toHaveBeenCalledTimes(2);
  });
});
