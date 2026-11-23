import { afterEach, describe, expect, it } from "vitest";
import { ORDERS_VIEW_KEY, readOrdersView, writeOrdersView } from "./orders-view";

const REAL_WINDOW = (globalThis as { window?: unknown }).window;

function fakeStorage(initial: Record<string, string> = {}) {
  const data: Record<string, string> = { ...initial };
  return {
    data,
    getItem: (k: string) => (k in data ? data[k] : null),
    setItem: (k: string, v: string) => {
      data[k] = String(v);
    },
  };
}

function withWindow(localStorage: unknown) {
  (globalThis as { window?: unknown }).window = { localStorage };
}

afterEach(() => {
  (globalThis as { window?: unknown }).window = REAL_WINDOW;
});

describe("preferência de visualização dos pedidos", () => {
  it("usa a grade quando nada foi salvo", () => {
    const s = fakeStorage();
    withWindow(s);
    expect(readOrdersView()).toBe("grid");
  });

  it("usa a grade quando o navegador bloqueia o storage", () => {
    withWindow({
      get localStorage() {
        throw new Error("SecurityError");
      },
    });
    expect(readOrdersView()).toBe("grid");
    expect(() => writeOrdersView("list")).not.toThrow();
  });

  it("volta para a grade se o valor salvo não for conhecido", () => {
    withWindow(fakeStorage({ [ORDERS_VIEW_KEY]: "tabela" }));
    expect(readOrdersView()).toBe("grid");
  });

  it("lê a lista quando foi salva", () => {
    withWindow(fakeStorage({ [ORDERS_VIEW_KEY]: "list" }));
    expect(readOrdersView()).toBe("list");
  });

  it("grava a escolha no storage", () => {
    const s = fakeStorage();
    withWindow(s);
    writeOrdersView("list");
    expect(s.data[ORDERS_VIEW_KEY]).toBe("list");
    expect(readOrdersView()).toBe("list");
    writeOrdersView("grid");
    expect(s.data[ORDERS_VIEW_KEY]).toBe("grid");
  });
});
