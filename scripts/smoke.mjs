#!/usr/bin/env node
// Smoke test for the deployed Haraya Coffee Co. demo.
// Usage: node scripts/smoke.mjs [baseUrl]   (default https://haraya-coffee-3.bosslabs.sh)
// Exits non-zero if any check fails. Prints no secrets: the app needs none to be called.

const BASE = (process.argv[2] || process.env.SMOKE_URL || "https://haraya-coffee-3.bosslabs.sh").replace(/\/$/, "");
const results = [];

async function check(name, fn) {
  const started = Date.now();
  try {
    const detail = await fn();
    results.push({ name, ok: true, ms: Date.now() - started, detail });
    console.log(`PASS  ${name}${detail ? ` — ${detail}` : ""}`);
  } catch (err) {
    results.push({ name, ok: false, ms: Date.now() - started, detail: err.message });
    console.log(`FAIL  ${name} — ${err.message}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function get(path, init) {
  return fetch(BASE + path, { redirect: "manual", ...init, headers: { "user-agent": "haraya-smoke/1", ...(init?.headers ?? {}) } });
}

/** A pickup time inside MKT hours (07:00–21:00 Manila), at least 30 min ahead, on a 15-minute slot. */
function pickupSlot() {
  const now = Date.now();
  const manila = new Date(now + 8 * 3600_000); // shift so getUTC* reads Manila wall time
  let mins = manila.getUTCHours() * 60 + manila.getUTCMinutes() + 30;
  mins = Math.ceil(mins / 15) * 15;
  let day = manila.toISOString().slice(0, 10);
  if (mins < 7 * 60 + 30) mins = 10 * 60;
  if (mins > 20 * 60 + 30) {
    day = new Date(Date.parse(`${day}T00:00:00Z`) + 86400_000).toISOString().slice(0, 10);
    mins = 10 * 60;
  }
  const hh = String(Math.floor(mins / 60)).padStart(2, "0");
  const mm = String(mins % 60).padStart(2, "0");
  return `${day}T${hh}:${mm}:00+08:00`;
}

const PAGES = ["/", "/menu", "/shop", "/locations", "/catering", "/cart"];

for (const path of PAGES) {
  await check(`GET ${path} → 200 with brand`, async () => {
    const res = await get(path);
    assert(res.status === 200, `status ${res.status}`);
    const html = await res.text();
    assert(html.includes("Haraya"), "brand name missing");
    assert(!html.includes("We're setting up") && !html.includes("We&#x27;re setting up"), "setting-up fallback shown");
    return `${html.length} bytes`;
  });
}

let health;
await check("GET /api/health → ok, seeded, current migration", async () => {
  const res = await get("/api/health");
  assert(res.status === 200, `status ${res.status}`);
  health = await res.json();
  assert(health.db === "ok", `db=${health.db}`);
  assert(health.seeded === true, `seeded=${health.seeded}`);
  assert(health.migrationsCurrent === true, `migration ${health.migration} vs ${health.latestMigration}`);
  return `db=${health.db} seeded=${health.seeded} migration=${health.migration}`;
});

let menu;
await check("GET /api/menu?branch=MKT", async () => {
  const res = await get("/api/menu?branch=MKT");
  assert(res.status === 200, `status ${res.status}`);
  menu = await res.json();
  return `${menu.categories.length} categories`;
});

function findProduct(slug) {
  const p = menu?.categories.flatMap((c) => c.products).find((x) => x.slug === slug);
  if (!p) throw new Error(`product ${slug} not on MKT menu`);
  return p;
}

function buildLines() {
  const ube = findProduct("ube-latte");
  const tee = findProduct("haraya-tee");
  const large = ube.variants.find((v) => v.name.startsWith("Large"));
  const oat = ube.groups.flatMap((g) => g.modifiers).find((m) => m.name === "Oat milk");
  const m = tee.variants.find((v) => v.name === "M");
  assert(large && oat && m, "variant or modifier not found");
  const expected = 2 * (ube.price + large.priceDelta + oat.priceDelta) + (tee.price + m.priceDelta);
  return {
    lines: [
      { productId: ube.id, variantId: large.id, modifierIds: [oat.id], qty: 2 },
      { productId: tee.id, variantId: m.id, modifierIds: [], qty: 1 },
    ],
    expected,
  };
}

function orderBody(lines, extra = {}) {
  return {
    branchCode: "MKT",
    fulfillment: "pickup",
    pickupAt: pickupSlot(),
    customer: { name: "Smoke Test", phone: "0917 000 0000", email: "smoke@haraya.example" },
    notes: "Automated smoke test order",
    lines,
    payment: { method: "online_demo" },
    ...extra,
  };
}

async function postOrder(body) {
  const res = await get("/api/orders", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  const json = await res.json().catch(() => ({}));
  return { res, json };
}

let placed;
await check("POST /api/orders (MKT: 2× Ube Latte oat large + 1 tee M, online_demo) → 201", async () => {
  const { lines, expected } = buildLines();
  const { res, json } = await postOrder(orderBody(lines));
  assert(res.status === 201, `status ${res.status} ${JSON.stringify(json)}`);
  assert(json.number && json.url, "missing number/url");
  assert(json.total === expected, `total ${json.total} ≠ expected ${expected}`);
  placed = json;
  return `${json.number} total ₱${(json.total / 100).toFixed(2)}`;
});

await check("GET order page and order API", async () => {
  assert(placed, "no order placed");
  const page = await get(placed.url);
  assert(page.status === 200, `page status ${page.status}`);
  const html = await page.text();
  assert(html.includes(placed.number), "order number not on page");
  assert(html.includes("Demo receipt"), "demo receipt notice missing");
  const api = await get(`/api/orders/${encodeURIComponent(placed.number)}`);
  assert(api.status === 200, `api status ${api.status}`);
  const j = await api.json();
  assert(j.status === "paid", `status ${j.status}`);
  return `${placed.url} status=${j.status}`;
});

await check("Price tampering is ignored", async () => {
  const { lines, expected } = buildLines();
  const tampered = lines.map((l) => ({ ...l, unitPrice: 1, price: 1, lineTotal: 1 }));
  const { res, json } = await postOrder(orderBody(tampered, { total: 100, subtotal: 100, discount: 999999 }));
  assert(res.status === 201, `status ${res.status} ${JSON.stringify(json)}`);
  assert(json.total === expected, `server accepted client price: ${json.total}`);
  return `${json.number} charged server price ₱${(json.total / 100).toFixed(2)}`;
});

await check("POST /api/catering/inquiries → reference", async () => {
  const d = new Date(Date.now() + 21 * 86400_000).toISOString().slice(0, 10);
  const pkgs = menu ? null : null;
  void pkgs;
  const res = await get("/api/catering/inquiries", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name: "Smoke Test",
      email: "smoke@haraya.example",
      phone: "0917 000 0000",
      company: "Smoke Test Co.",
      eventDate: d,
      headcount: 40,
      eventType: "Team offsite",
      location: "Legazpi Village, Makati",
      notes: "Automated smoke test inquiry",
    }),
  });
  const j = await res.json().catch(() => ({}));
  assert(res.status === 201, `status ${res.status} ${JSON.stringify(j)}`);
  assert(/^INQ-\d{4}-\d{5}$/.test(j.reference ?? ""), `reference ${j.reference}`);
  return j.reference;
});

await check("GET /admin redirects to login", async () => {
  const res = await get("/admin");
  assert([302, 303, 307, 308].includes(res.status), `status ${res.status}`);
  const loc = res.headers.get("location") ?? "";
  assert(loc.includes("/admin/login"), `location ${loc}`);
  return `${res.status} → ${loc}`;
});

for (const report of ["sales", "orders", "inventory"]) {
  await check(`GET /api/exports/${report} without session → 401/403`, async () => {
    const res = await get(`/api/exports/${report}`);
    assert(res.status === 401 || res.status === 403, `status ${res.status}`);
    return String(res.status);
  });
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed against ${BASE}`);
process.exit(failed.length ? 1 : 0);
