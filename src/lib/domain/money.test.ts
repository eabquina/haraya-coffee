import { describe, expect, it } from "vitest";
import { formatManila } from "./money";

describe("formatManila options", () => {
  const d = new Date("2026-12-09T02:30:00Z"); // 10:30 Manila
  it("defaults to medium date + short time", () => {
    expect(formatManila(d)).toMatch(/Dec 9, 2026.*10:30/);
  });
  it("date only with timeStyle undefined", () => {
    expect(formatManila(d, { timeStyle: undefined })).not.toMatch(/10:30/);
  });
  it("accepts component options without throwing", () => {
    expect(formatManila(d, { weekday: "short", hour: "numeric", minute: "2-digit" })).toMatch(/Wed.*10:30/);
  });
});
