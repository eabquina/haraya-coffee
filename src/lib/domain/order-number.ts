/** MKT-000123. The sequence comes from an atomic UPDATE … RETURNING on order_counters. */
export function formatOrderNumber(branchCode: string, seq: number): string {
  if (!Number.isInteger(seq) || seq < 1) throw new Error("Order sequence must be a positive integer");
  return `${branchCode}-${seq.toString().padStart(6, "0")}`;
}

/** SQL used by the allocator: the row lock serialises concurrent orders at the same branch. */
export const NEXT_ORDER_SQL =
  "insert into order_counters (branch_id, last_number) values ($1, 1) " +
  "on conflict (branch_id) do update set last_number = order_counters.last_number + 1 returning last_number";
