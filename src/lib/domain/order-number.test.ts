import { describe, expect, it } from "vitest";
import { formatOrderNumber } from "./order-number";
import { formatPeso, parsePeso } from "./money";

describe("order numbers", () => {
  it("formats MKT-000123", () => {
    expect(formatOrderNumber("MKT", 123)).toBe("MKT-000123");
  });
  it("is unique for concurrent allocations from one counter", async () => {
    let counter = 0;
    const allocate = async () => {
      await Promise.resolve();
      counter += 1; // models UPDATE … RETURNING under a row lock
      return formatOrderNumber("BGC", counter);
    };
    const numbers = await Promise.all(Array.from({ length: 50 }, allocate));
    expect(new Set(numbers).size).toBe(50);
  });
});

describe("money", () => {
  it("formats ₱1,234.50", () => {
    expect(formatPeso(123450)).toBe("₱1,234.50");
    expect(parsePeso("₱1,234.50")).toBe(123450);
  });
});
