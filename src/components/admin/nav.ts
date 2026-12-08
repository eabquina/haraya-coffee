import type { Area } from "@/lib/rbac";

export type NavItem = { href: string; label: string; area: Area; icon: string };

export const ADMIN_NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", area: "dashboard", icon: "LayoutDashboard" },
  { href: "/admin/pos", label: "POS", area: "pos", icon: "Calculator" },
  { href: "/admin/kitchen", label: "Kitchen", area: "kitchen", icon: "ChefHat" },
  { href: "/admin/catering", label: "Catering", area: "catering", icon: "CalendarHeart" },
  { href: "/admin/reports", label: "Reports", area: "reports", icon: "ChartColumn" },
  { href: "/admin/inventory", label: "Inventory", area: "inventory", icon: "Boxes" },
  { href: "/admin/menu", label: "Menu", area: "menu", icon: "Coffee" },
  { href: "/admin/branches", label: "Branches", area: "branches", icon: "Store" },
  { href: "/admin/users", label: "Users", area: "users", icon: "Users" },
  { href: "/admin/audit", label: "Audit log", area: "audit", icon: "ScrollText" },
  { href: "/admin/settings", label: "Settings", area: "settings", icon: "Settings" },
  { href: "/admin/design", label: "Design system", area: "design", icon: "Palette" },
];
