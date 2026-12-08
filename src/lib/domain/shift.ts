export type CashPayment = { tendered: number; change: number };

/** Expected drawer cash = opening float + cash tendered − change given. */
export function expectedCash(openingFloat: number, cashPayments: CashPayment[]): number {
  return cashPayments.reduce((sum, p) => sum + p.tendered - p.change, openingFloat);
}

export type ShiftLike = { status: string } | null | undefined;

/** POS payments need an open shift. */
export function assertOpenShift(shift: ShiftLike): asserts shift is { status: "open" } {
  if (!shift || shift.status !== "open") throw new Error("Open a shift before taking payments.");
}

export function cashChange(amountDue: number, tendered: number): number {
  if (tendered < amountDue) throw new Error("Cash tendered is less than the amount due.");
  return tendered - amountDue;
}
