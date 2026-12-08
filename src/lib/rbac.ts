export const ROLES = ["owner", "hq_ops", "branch_manager", "cashier", "catering_sales"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Owner",
  hq_ops: "HQ Operations",
  branch_manager: "Branch Manager",
  cashier: "Cashier / Barista",
  catering_sales: "Catering Sales",
};

export type Area =
  | "dashboard"
  | "reports"
  | "pos"
  | "kitchen"
  | "menu"
  | "menu_edit"
  | "inventory"
  | "catering"
  | "branches"
  | "users"
  | "audit"
  | "settings"
  | "design";

const MATRIX: Record<Area, Role[]> = {
  dashboard: ["owner", "hq_ops", "branch_manager"],
  reports: ["owner", "hq_ops", "branch_manager"],
  pos: ["owner", "hq_ops", "branch_manager", "cashier"],
  kitchen: ["owner", "hq_ops", "branch_manager", "cashier"],
  menu: ["owner", "hq_ops", "branch_manager"],
  menu_edit: ["owner", "hq_ops"],
  inventory: ["owner", "hq_ops", "branch_manager"],
  catering: ["owner", "hq_ops", "catering_sales"],
  branches: ["owner", "hq_ops"],
  users: ["owner"],
  audit: ["owner", "hq_ops"],
  settings: ["owner"],
  design: ["owner", "hq_ops", "branch_manager", "cashier", "catering_sales"],
};

export function can(role: string, area: Area): boolean {
  return (MATRIX[area] as string[]).includes(role);
}

/** Branch-bound roles only ever see their own branch. */
export function isBranchBound(role: string): boolean {
  return role === "branch_manager" || role === "cashier";
}

/** Where each role lands after signing in. */
export function homeFor(role: string): string {
  if (role === "cashier") return "/admin/pos";
  if (role === "catering_sales") return "/admin/catering";
  return "/admin";
}
