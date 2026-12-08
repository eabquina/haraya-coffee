import { describe, expect, it } from "vitest";
import { DELIVERY_FEE, validateOnlineOrder } from "./online-order";

const branch = { isOpen: true, acceptsOnline: true, opensAt: "07:00", closesAt: "21:00", city: "Makati" };
// 2026-12-09 10:00 Manila = 02:00Z
const now = new Date("2026-12-09T02:00:00Z");

describe("online orders", () => {
  it("accepts pickup 15+ minutes ahead within hours", () => {
    const r = validateOnlineOrder(branch, { fulfillment: "pickup", pickupAt: new Date("2026-12-09T02:20:00Z") }, 30000, now);
    expect(r.errors).toEqual([]);
  });
  it("rejects pickup sooner than 15 minutes", () => {
    const r = validateOnlineOrder(branch, { fulfillment: "pickup", pickupAt: new Date("2026-12-09T02:10:00Z") }, 30000, now);
    expect(r.errors.length).toBe(1);
  });
  it("rejects pickup outside hours", () => {
    // 22:00 Manila
    const r = validateOnlineOrder(branch, { fulfillment: "pickup", pickupAt: new Date("2026-12-09T14:00:00Z") }, 30000, now);
    expect(r.errors[0]).toMatch(/between/);
  });
  it("rejects a closed branch", () => {
    const r = validateOnlineOrder({ ...branch, acceptsOnline: false }, { fulfillment: "pickup", pickupAt: new Date("2026-12-09T03:00:00Z") }, 30000, now);
    expect(r.errors.length).toBe(1);
  });
  it("delivers in-city with a ₱79 fee and ₱500 minimum", () => {
    expect(validateOnlineOrder(branch, { fulfillment: "delivery", deliveryCity: "makati" }, 50000, now)).toEqual({ errors: [], deliveryFee: DELIVERY_FEE });
    expect(validateOnlineOrder(branch, { fulfillment: "delivery", deliveryCity: "Pasig" }, 50000, now).errors.length).toBe(1);
    expect(validateOnlineOrder(branch, { fulfillment: "delivery", deliveryCity: "Makati" }, 49999, now).errors.length).toBe(1);
  });
});
