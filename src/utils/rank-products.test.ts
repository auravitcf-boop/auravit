import { describe, expect, it } from "vitest";
import type { Order, Product } from "@/types";
import { rankProducts } from "./rank-products";

const order = (items: object[]) => ({ items }) as unknown as Order;
const products = [
  { id: "s", name: "Seringa 1 mL (100 un.)" },
  { id: "t", name: "Tirzepatida 15 mg" },
] as unknown as Product[];

describe("rankProducts", () => {
  it("não conta a seringa, com ou sem o produto cadastrado", () => {
    const rows = rankProducts(
      [
        order([
          { productId: "s", name: "Seringa 1 mL", quantity: 15 },
          { productId: "t", name: "Tirzepatida 15 mg", quantity: 2 },
          { name: "SERINGAS avulsas", quantity: 4 },
        ]),
      ],
      products,
    );
    expect(rows.map((r) => [r.name, r.qty])).toEqual([["Tirzepatida 15 mg", 2]]);
  });

  it("conta produto que só cita seringa no meio do nome", () => {
    const rows = rankProducts([order([{ name: "Enoxaparina em seringa", quantity: 3 }])], []);
    expect(rows[0]?.qty).toBe(3);
  });
});
