import { describe, expect, test } from "vitest";
import { noticeTarget } from "./notice-hold";

describe("noticeTarget", () => {
  test("usa só o primeiro nome, com inicial maiúscula", () => {
    expect(noticeTarget([{ nome: "  MARIA souza" }])).toBe("Maria");
  });
  test("sem nome", () => expect(noticeTarget([{ nome: null }])).toBe("o cliente"));
  test("vários pedidos", () => expect(noticeTarget([{ nome: "A" }, { nome: "B" }])).toBe("os 2 clientes"));
});
