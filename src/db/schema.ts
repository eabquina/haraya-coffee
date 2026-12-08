import {
  pgTable,
  serial,
  integer,
  text,
  boolean,
  timestamp,
  jsonb,
  numeric,
  index,
  primaryKey,
  uniqueIndex,
  date,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const qty = (name: string) => numeric(name, { precision: 14, scale: 3, mode: "number" });

/* ───────────────────────── Org ───────────────────────── */

export const branches = pgTable("branches", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  kind: text("kind").notNull(), // commissary | flagship | cafe
  address: text("address").notNull(),
  city: text("city").notNull(),
  phone: text("phone").notNull(),
  opensAt: text("opens_at").notNull(), // "07:00" Manila time
  closesAt: text("closes_at").notNull(),
  isOpen: boolean("is_open").notNull().default(true),
  acceptsOnline: boolean("accepts_online").notNull().default(true),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    email: text("email").notNull().unique(),
    name: text("name").notNull(),
    role: text("role").notNull(), // owner | hq_ops | branch_manager | cashier | catering_sales
    branchId: integer("branch_id").references(() => branches.id),
    passwordHash: text("password_hash").notNull(),
    active: boolean("active").notNull().default(true),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("users_branch_idx").on(t.branchId)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: ts("expires_at").notNull(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    detail: jsonb("detail").$type<Record<string, unknown>>(),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("audit_user_idx").on(t.userId), index("audit_created_idx").on(t.createdAt)],
);

export const appMeta = pgTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  updatedAt: ts("updated_at").notNull().defaultNow(),
});

/* ───────────────────────── Menu ───────────────────────── */

export type ArtSpec = {
  shape: "cup" | "iced" | "bottle" | "pastry" | "bowl" | "sandwich" | "slice" | "tee" | "tote" | "mug" | "bag" | "tumbler";
  base: string; // token name: roast | crema | terracotta | sunrise | leaf | ube | paper
  accent: string;
  pattern?: "none" | "stripes" | "dots" | "swirl" | "rays";
  garnish?: "none" | "foam" | "ice" | "leaf" | "drizzle" | "steam";
};

export const categories = pgTable("categories", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  kind: text("kind").notNull(), // drink | food | merch
  sort: integer("sort").notNull().default(0),
});

export const products = pgTable(
  "products",
  {
    id: serial("id").primaryKey(),
    categoryId: integer("category_id")
      .notNull()
      .references(() => categories.id),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    description: text("description").notNull(),
    basePrice: integer("base_price").notNull(), // centavos
    art: jsonb("art").$type<ArtSpec>().notNull(),
    isActive: boolean("is_active").notNull().default(true),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [index("products_category_idx").on(t.categoryId)],
);

export const productVariants = pgTable(
  "product_variants",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    sku: text("sku").notNull().unique(),
    priceDelta: integer("price_delta").notNull().default(0),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [index("variants_product_idx").on(t.productId)],
);

export const modifierGroups = pgTable("modifier_groups", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  minSelect: integer("min_select").notNull().default(0),
  maxSelect: integer("max_select").notNull().default(1),
});

export const inventoryItems = pgTable("inventory_items", {
  id: serial("id").primaryKey(),
  sku: text("sku").notNull().unique(),
  name: text("name").notNull(),
  unit: text("unit").notNull(), // g | ml | pc
  category: text("category").notNull(),
  costPerUnit: numeric("cost_per_unit", { precision: 12, scale: 4, mode: "number" }).notNull(), // centavos per unit
  reorderPoint: qty("reorder_point").notNull(),
});

export const modifiers = pgTable(
  "modifiers",
  {
    id: serial("id").primaryKey(),
    groupId: integer("group_id")
      .notNull()
      .references(() => modifierGroups.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    priceDelta: integer("price_delta").notNull().default(0),
    inventoryItemId: integer("inventory_item_id").references(() => inventoryItems.id),
    inventoryQty: qty("inventory_qty"),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [index("modifiers_group_idx").on(t.groupId), index("modifiers_item_idx").on(t.inventoryItemId)],
);

export const productModifierGroups = pgTable(
  "product_modifier_groups",
  {
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    groupId: integer("group_id")
      .notNull()
      .references(() => modifierGroups.id, { onDelete: "cascade" }),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.groupId] }),
    index("pmg_product_idx").on(t.productId),
    index("pmg_group_idx").on(t.groupId),
  ],
);

export const branchProducts = pgTable(
  "branch_products",
  {
    branchId: integer("branch_id")
      .notNull()
      .references(() => branches.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    priceOverride: integer("price_override"),
    isAvailable: boolean("is_available").notNull().default(true),
  },
  (t) => [
    primaryKey({ columns: [t.branchId, t.productId] }),
    index("bp_branch_idx").on(t.branchId),
    index("bp_product_idx").on(t.productId),
  ],
);

/* ───────────────────────── Inventory ───────────────────────── */

export const recipes = pgTable(
  "recipes",
  {
    id: serial("id").primaryKey(),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    variantId: integer("variant_id").references(() => productVariants.id, { onDelete: "cascade" }),
    inventoryItemId: integer("inventory_item_id")
      .notNull()
      .references(() => inventoryItems.id),
    qty: qty("qty").notNull(),
  },
  (t) => [
    index("recipes_product_idx").on(t.productId),
    index("recipes_variant_idx").on(t.variantId),
    index("recipes_item_idx").on(t.inventoryItemId),
  ],
);

export const inventoryLevels = pgTable(
  "inventory_levels",
  {
    branchId: integer("branch_id")
      .notNull()
      .references(() => branches.id),
    itemId: integer("item_id")
      .notNull()
      .references(() => inventoryItems.id),
    qty: qty("qty").notNull().default(0),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    primaryKey({ columns: [t.branchId, t.itemId] }),
    index("levels_branch_idx").on(t.branchId),
    index("levels_item_idx").on(t.itemId),
  ],
);

export const inventoryMovements = pgTable(
  "inventory_movements",
  {
    id: serial("id").primaryKey(),
    branchId: integer("branch_id")
      .notNull()
      .references(() => branches.id),
    itemId: integer("item_id")
      .notNull()
      .references(() => inventoryItems.id),
    qtyDelta: qty("qty_delta").notNull(),
    reason: text("reason").notNull(), // opening | sale | void | receive | transfer_in | transfer_out | count_adjust | waste
    refType: text("ref_type"),
    refId: integer("ref_id"),
    userId: integer("user_id").references(() => users.id),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("movements_branch_item_created_idx").on(t.branchId, t.itemId, t.createdAt),
    index("movements_branch_idx").on(t.branchId),
    index("movements_item_idx").on(t.itemId),
    index("movements_user_idx").on(t.userId),
  ],
);

export const suppliers = pgTable("suppliers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  contactName: text("contact_name").notNull(),
  email: text("email").notNull(),
  phone: text("phone").notNull(),
  leadDays: integer("lead_days").notNull().default(3),
});

export const purchaseOrders = pgTable(
  "purchase_orders",
  {
    id: serial("id").primaryKey(),
    number: text("number").notNull().unique(),
    branchId: integer("branch_id")
      .notNull()
      .references(() => branches.id),
    supplierId: integer("supplier_id")
      .notNull()
      .references(() => suppliers.id),
    status: text("status").notNull(), // draft | sent | received | cancelled
    expectedAt: ts("expected_at"),
    receivedAt: ts("received_at"),
    createdBy: integer("created_by").references(() => users.id),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("po_branch_idx").on(t.branchId),
    index("po_supplier_idx").on(t.supplierId),
    index("po_created_by_idx").on(t.createdBy),
  ],
);

export const purchaseOrderLines = pgTable(
  "purchase_order_lines",
  {
    id: serial("id").primaryKey(),
    purchaseOrderId: integer("purchase_order_id")
      .notNull()
      .references(() => purchaseOrders.id, { onDelete: "cascade" }),
    itemId: integer("item_id")
      .notNull()
      .references(() => inventoryItems.id),
    qty: qty("qty").notNull(),
    unitCost: numeric("unit_cost", { precision: 12, scale: 4, mode: "number" }).notNull(),
  },
  (t) => [index("pol_po_idx").on(t.purchaseOrderId), index("pol_item_idx").on(t.itemId)],
);

export const transfers = pgTable(
  "transfers",
  {
    id: serial("id").primaryKey(),
    number: text("number").notNull().unique(),
    fromBranchId: integer("from_branch_id")
      .notNull()
      .references(() => branches.id),
    toBranchId: integer("to_branch_id")
      .notNull()
      .references(() => branches.id),
    status: text("status").notNull(), // requested | in_transit | received | cancelled
    shippedAt: ts("shipped_at"),
    receivedAt: ts("received_at"),
    createdBy: integer("created_by").references(() => users.id),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("transfers_from_idx").on(t.fromBranchId),
    index("transfers_to_idx").on(t.toBranchId),
    index("transfers_created_by_idx").on(t.createdBy),
  ],
);

export const transferLines = pgTable(
  "transfer_lines",
  {
    id: serial("id").primaryKey(),
    transferId: integer("transfer_id")
      .notNull()
      .references(() => transfers.id, { onDelete: "cascade" }),
    itemId: integer("item_id")
      .notNull()
      .references(() => inventoryItems.id),
    qty: qty("qty").notNull(),
  },
  (t) => [index("tl_transfer_idx").on(t.transferId), index("tl_item_idx").on(t.itemId)],
);

export const stockCounts = pgTable(
  "stock_counts",
  {
    id: serial("id").primaryKey(),
    branchId: integer("branch_id")
      .notNull()
      .references(() => branches.id),
    status: text("status").notNull(), // open | submitted | approved
    createdBy: integer("created_by").references(() => users.id),
    createdAt: ts("created_at").notNull().defaultNow(),
    completedAt: ts("completed_at"),
  },
  (t) => [index("sc_branch_idx").on(t.branchId), index("sc_created_by_idx").on(t.createdBy)],
);

export const stockCountLines = pgTable(
  "stock_count_lines",
  {
    id: serial("id").primaryKey(),
    stockCountId: integer("stock_count_id")
      .notNull()
      .references(() => stockCounts.id, { onDelete: "cascade" }),
    itemId: integer("item_id")
      .notNull()
      .references(() => inventoryItems.id),
    expectedQty: qty("expected_qty").notNull(),
    countedQty: qty("counted_qty"),
  },
  (t) => [index("scl_count_idx").on(t.stockCountId), index("scl_item_idx").on(t.itemId)],
);

/* ───────────────────────── Sales ───────────────────────── */

export const customers = pgTable("customers", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email"),
  phone: text("phone"),
  createdAt: ts("created_at").notNull().defaultNow(),
});

export const shifts = pgTable(
  "shifts",
  {
    id: serial("id").primaryKey(),
    branchId: integer("branch_id")
      .notNull()
      .references(() => branches.id),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id),
    status: text("status").notNull(), // open | closed
    openingFloat: integer("opening_float").notNull(),
    expectedCash: integer("expected_cash"),
    countedCash: integer("counted_cash"),
    openedAt: ts("opened_at").notNull().defaultNow(),
    closedAt: ts("closed_at"),
  },
  (t) => [index("shifts_branch_idx").on(t.branchId), index("shifts_user_idx").on(t.userId)],
);

export const orderCounters = pgTable("order_counters", {
  branchId: integer("branch_id")
    .primaryKey()
    .references(() => branches.id),
  lastNumber: integer("last_number").notNull().default(0),
});

export const orders = pgTable(
  "orders",
  {
    id: serial("id").primaryKey(),
    number: text("number").notNull().unique(),
    branchId: integer("branch_id")
      .notNull()
      .references(() => branches.id),
    channel: text("channel").notNull(), // pos | online
    fulfillment: text("fulfillment").notNull(), // dine_in | takeout | pickup | delivery
    status: text("status").notNull(), // open | paid | preparing | ready | completed | voided
    customerId: integer("customer_id").references(() => customers.id),
    customerName: text("customer_name"),
    customerPhone: text("customer_phone"),
    customerEmail: text("customer_email"),
    deliveryAddress: text("delivery_address"),
    pickupAt: ts("pickup_at"),
    subtotal: integer("subtotal").notNull(),
    discountTotal: integer("discount_total").notNull().default(0),
    vatable: integer("vatable").notNull(),
    vat: integer("vat").notNull(),
    vatExempt: integer("vat_exempt").notNull().default(0),
    deliveryFee: integer("delivery_fee").notNull().default(0),
    total: integer("total").notNull(),
    shiftId: integer("shift_id").references(() => shifts.id),
    cashierId: integer("cashier_id").references(() => users.id),
    notes: text("notes"),
    placedAt: ts("placed_at").notNull().defaultNow(),
    paidAt: ts("paid_at"),
    voidedAt: ts("voided_at"),
    voidReason: text("void_reason"),
  },
  (t) => [
    index("orders_branch_placed_idx").on(t.branchId, t.placedAt),
    index("orders_channel_placed_idx").on(t.channel, t.placedAt),
    index("orders_branch_idx").on(t.branchId),
    index("orders_customer_idx").on(t.customerId),
    index("orders_shift_idx").on(t.shiftId),
    index("orders_cashier_idx").on(t.cashierId),
  ],
);

export type ModifierSnapshot = { id: number; name: string; priceDelta: number };

export const orderLines = pgTable(
  "order_lines",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    productId: integer("product_id")
      .notNull()
      .references(() => products.id),
    variantId: integer("variant_id").references(() => productVariants.id),
    productName: text("product_name").notNull(),
    variantName: text("variant_name"),
    modifiers: jsonb("modifiers").$type<ModifierSnapshot[]>().notNull().default([]),
    unitPrice: integer("unit_price").notNull(),
    qty: integer("qty").notNull(),
    lineTotal: integer("line_total").notNull(),
  },
  (t) => [
    index("ol_order_idx").on(t.orderId),
    index("ol_product_idx").on(t.productId),
    index("ol_variant_idx").on(t.variantId),
  ],
);

export const orderDiscounts = pgTable(
  "order_discounts",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // senior | pwd
    holderName: text("holder_name").notNull(),
    idLast4: text("id_last4").notNull(),
    amount: integer("amount").notNull(),
  },
  (t) => [index("od_order_idx").on(t.orderId)],
);

export const payments = pgTable(
  "payments",
  {
    id: serial("id").primaryKey(),
    orderId: integer("order_id")
      .notNull()
      .references(() => orders.id, { onDelete: "cascade" }),
    shiftId: integer("shift_id").references(() => shifts.id),
    method: text("method").notNull(), // cash | card | gcash | online_demo
    amount: integer("amount").notNull(),
    tendered: integer("tendered"),
    change: integer("change").notNull().default(0),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("payments_order_idx").on(t.orderId), index("payments_shift_idx").on(t.shiftId)],
);

/* ───────────────────────── Catering CRM ───────────────────────── */

export const accounts = pgTable(
  "accounts",
  {
    id: serial("id").primaryKey(),
    name: text("name").notNull(),
    industry: text("industry").notNull(),
    city: text("city").notNull(),
    address: text("address"),
    phone: text("phone"),
    ownerId: integer("owner_id").references(() => users.id),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("accounts_owner_idx").on(t.ownerId)],
);

export const contacts = pgTable(
  "contacts",
  {
    id: serial("id").primaryKey(),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    title: text("title"),
    email: text("email").notNull(),
    phone: text("phone"),
  },
  (t) => [index("contacts_account_idx").on(t.accountId)],
);

export const opportunities = pgTable(
  "opportunities",
  {
    id: serial("id").primaryKey(),
    reference: text("reference").notNull().unique(), // INQ-2026-00012
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id),
    contactId: integer("contact_id").references(() => contacts.id),
    ownerId: integer("owner_id").references(() => users.id),
    name: text("name").notNull(),
    stage: text("stage").notNull(), // lead | qualified | proposal | negotiation | won | lost
    eventDate: date("event_date", { mode: "string" }),
    headcount: integer("headcount"),
    valueEstimate: integer("value_estimate").notNull().default(0),
    source: text("source").notNull(), // website | referral | repeat | walk_in
    notes: text("notes"),
    createdAt: ts("created_at").notNull().defaultNow(),
    updatedAt: ts("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("opp_account_idx").on(t.accountId),
    index("opp_contact_idx").on(t.contactId),
    index("opp_owner_idx").on(t.ownerId),
  ],
);

export const activities = pgTable(
  "activities",
  {
    id: serial("id").primaryKey(),
    opportunityId: integer("opportunity_id")
      .notNull()
      .references(() => opportunities.id, { onDelete: "cascade" }),
    userId: integer("user_id").references(() => users.id),
    kind: text("kind").notNull(), // call | email | meeting | note | task
    body: text("body").notNull(),
    dueAt: ts("due_at"),
    doneAt: ts("done_at"),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [index("activities_opp_idx").on(t.opportunityId), index("activities_user_idx").on(t.userId)],
);

export const cateringPackages = pgTable("catering_packages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  pricePerHead: integer("price_per_head").notNull(),
  minPax: integer("min_pax").notNull(),
  isActive: boolean("is_active").notNull().default(true),
});

export const quotations = pgTable(
  "quotations",
  {
    id: serial("id").primaryKey(),
    number: text("number").notNull(), // Q-2026-0042
    version: integer("version").notNull().default(1),
    opportunityId: integer("opportunity_id")
      .notNull()
      .references(() => opportunities.id, { onDelete: "cascade" }),
    status: text("status").notNull(), // draft | sent | accepted | declined | superseded
    token: text("token").notNull().unique(),
    discountBps: integer("discount_bps").notNull().default(0), // 1000 = 10%
    serviceChargeBps: integer("service_charge_bps").notNull().default(1000),
    deliveryFee: integer("delivery_fee").notNull().default(0),
    subtotal: integer("subtotal").notNull().default(0),
    discountAmount: integer("discount_amount").notNull().default(0),
    serviceCharge: integer("service_charge").notNull().default(0),
    vat: integer("vat").notNull().default(0),
    total: integer("total").notNull().default(0),
    validUntil: date("valid_until", { mode: "string" }),
    notes: text("notes"),
    sentAt: ts("sent_at"),
    respondedAt: ts("responded_at"),
    createdBy: integer("created_by").references(() => users.id),
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("quotations_number_version_idx").on(t.number, t.version),
    index("quotations_opp_idx").on(t.opportunityId),
    index("quotations_created_by_idx").on(t.createdBy),
  ],
);

export const quotationLines = pgTable(
  "quotation_lines",
  {
    id: serial("id").primaryKey(),
    quotationId: integer("quotation_id")
      .notNull()
      .references(() => quotations.id, { onDelete: "cascade" }),
    packageId: integer("package_id").references(() => cateringPackages.id),
    description: text("description").notNull(),
    qty: integer("qty").notNull(),
    unitPrice: integer("unit_price").notNull(),
    lineTotal: integer("line_total").notNull(),
    sort: integer("sort").notNull().default(0),
  },
  (t) => [index("ql_quotation_idx").on(t.quotationId), index("ql_package_idx").on(t.packageId)],
);

export const cateringOrders = pgTable(
  "catering_orders",
  {
    id: serial("id").primaryKey(),
    number: text("number").notNull().unique(), // CAT-2026-0008
    quotationId: integer("quotation_id")
      .notNull()
      .references(() => quotations.id),
    opportunityId: integer("opportunity_id")
      .notNull()
      .references(() => opportunities.id),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id),
    branchId: integer("branch_id")
      .notNull()
      .references(() => branches.id),
    eventDate: date("event_date", { mode: "string" }).notNull(),
    headcount: integer("headcount").notNull(),
    address: text("address"),
    total: integer("total").notNull(),
    depositDue: integer("deposit_due").notNull(),
    depositPaid: integer("deposit_paid").notNull().default(0),
    status: text("status").notNull(), // confirmed | in_prep | delivered | cancelled
    createdAt: ts("created_at").notNull().defaultNow(),
  },
  (t) => [
    index("co_quotation_idx").on(t.quotationId),
    index("co_opp_idx").on(t.opportunityId),
    index("co_account_idx").on(t.accountId),
    index("co_branch_idx").on(t.branchId),
  ],
);
