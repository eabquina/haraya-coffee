export type ModifierGroupRule = { id: number; name: string; minSelect: number; maxSelect: number; modifierIds: number[] };

/** Check a selection against each group's min/max. Returns human-readable errors (empty = valid). */
export function validateModifierSelection(groups: ModifierGroupRule[], selectedIds: number[]): string[] {
  const errors: string[] = [];
  const known = new Set(groups.flatMap((g) => g.modifierIds));
  for (const id of selectedIds) if (!known.has(id)) errors.push(`Option ${id} isn't available for this item.`);
  if (new Set(selectedIds).size !== selectedIds.length) errors.push("An option was selected twice.");
  for (const g of groups) {
    const n = selectedIds.filter((id) => g.modifierIds.includes(id)).length;
    if (n < g.minSelect) errors.push(`Choose at least ${g.minSelect} for ${g.name}.`);
    if (n > g.maxSelect) errors.push(`Choose at most ${g.maxSelect} for ${g.name}.`);
  }
  return errors;
}

/**
 * Unit price = (branch override, if set, else base price) + variant delta + modifier deltas.
 * The branch override replaces the base price only; size and add-ons still apply.
 */
export function unitPrice(input: {
  basePrice: number;
  branchOverride?: number | null;
  variantDelta?: number;
  modifierDeltas?: number[];
}): number {
  const base = input.branchOverride ?? input.basePrice;
  return base + (input.variantDelta ?? 0) + (input.modifierDeltas ?? []).reduce((a, b) => a + b, 0);
}
