import { manilaMinutes } from "./money";

export const DELIVERY_FEE = 7900;
export const DELIVERY_MINIMUM = 50000;
export const PICKUP_LEAD_MINUTES = 15;
export const MAX_DAYS_AHEAD = 7;

export type BranchHours = { isOpen: boolean; acceptsOnline: boolean; opensAt: string; closesAt: string; city: string };

const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

export function withinHours(branch: Pick<BranchHours, "opensAt" | "closesAt">, at: Date): boolean {
  const m = manilaMinutes(at);
  return m >= toMinutes(branch.opensAt) && m < toMinutes(branch.closesAt);
}

export type OnlineCheck =
  | { fulfillment: "pickup"; pickupAt: Date }
  | { fulfillment: "delivery"; deliveryCity: string };

/** Returns errors (empty = OK) and the delivery fee to charge. */
export function validateOnlineOrder(branch: BranchHours, order: OnlineCheck, subtotal: number, now: Date) {
  const errors: string[] = [];
  if (!branch.isOpen || !branch.acceptsOnline) errors.push("This branch isn't taking online orders right now.");
  if (order.fulfillment === "pickup") {
    const earliest = now.getTime() + PICKUP_LEAD_MINUTES * 60_000;
    if (order.pickupAt.getTime() < earliest) errors.push("Pick-up needs at least 15 minutes from now.");
    if (order.pickupAt.getTime() > now.getTime() + MAX_DAYS_AHEAD * 86_400_000)
      errors.push("Pick-up can be scheduled up to 7 days ahead.");
    if (!withinHours(branch, order.pickupAt)) errors.push(`Pick-up must be between ${branch.opensAt} and ${branch.closesAt}.`);
    return { errors, deliveryFee: 0 };
  }
  if (order.deliveryCity.trim().toLowerCase() !== branch.city.toLowerCase())
    errors.push(`This branch delivers within ${branch.city} only.`);
  if (subtotal < DELIVERY_MINIMUM) errors.push("Delivery needs a minimum order of ₱500.00.");
  if (!withinHours(branch, now)) errors.push(`Delivery runs between ${branch.opensAt} and ${branch.closesAt}.`);
  return { errors, deliveryFee: DELIVERY_FEE };
}
