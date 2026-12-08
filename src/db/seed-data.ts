import type { ArtSpec } from "./schema";

/** Fictional company data for the Haraya Coffee Co. demo. No real people, brands or businesses. */

export const BRANCHES = [
  { code: "HQ", name: "Haraya Roastery & Commissary", kind: "commissary", city: "Quezon City", address: "14 Mindanao Avenue Extension, Quezon City", phone: "(02) 8555-0100", opensAt: "06:00", closesAt: "18:00", acceptsOnline: false },
  { code: "MKT", name: "Haraya Legazpi Village", kind: "flagship", city: "Makati", address: "112 Rufino Street, Legazpi Village, Makati", phone: "(02) 8555-0111", opensAt: "07:00", closesAt: "21:00", acceptsOnline: true },
  { code: "BGC", name: "Haraya High Street", kind: "cafe", city: "Taguig", address: "G/F, 7th Avenue corner High Street, Bonifacio Global City, Taguig", phone: "(02) 8555-0122", opensAt: "07:00", closesAt: "22:00", acceptsOnline: true },
  { code: "QC", name: "Haraya Maginhawa", kind: "cafe", city: "Quezon City", address: "88 Maginhawa Street, Teachers Village, Quezon City", phone: "(02) 8555-0133", opensAt: "08:00", closesAt: "22:00", acceptsOnline: true },
  { code: "PSG", name: "Haraya Kapitolyo", kind: "cafe", city: "Pasig", address: "21 United Street, Kapitolyo, Pasig", phone: "(02) 8555-0144", opensAt: "07:00", closesAt: "21:00", acceptsOnline: true },
  { code: "ALB", name: "Haraya Alabang Town", kind: "cafe", city: "Muntinlupa", address: "Unit 3, Commerce Avenue, Alabang, Muntinlupa", phone: "(02) 8555-0155", opensAt: "07:00", closesAt: "21:00", acceptsOnline: true },
  { code: "CEB", name: "Haraya IT Park", kind: "cafe", city: "Cebu City", address: "G/F, Geonzon Street, Cebu IT Park, Cebu City", phone: "(032) 555-0166", opensAt: "06:30", closesAt: "21:00", acceptsOnline: true },
] as const;

export const STAFF = [
  { name: "Amihan Reyes", email: "amihan.reyes@haraya.example", role: "owner", branch: null },
  { name: "Dakila Santos", email: "dakila.santos@haraya.example", role: "hq_ops", branch: "HQ" },
  { name: "Ligaya Cruz", email: "ligaya.cruz@haraya.example", role: "branch_manager", branch: "MKT" },
  { name: "Tala Bautista", email: "tala.bautista@haraya.example", role: "cashier", branch: "MKT" },
  { name: "Bayani Garcia", email: "bayani.garcia@haraya.example", role: "catering_sales", branch: null },
] as const;

/** Two cashiers per café; MKT's first cashier is Tala Bautista (above). */
export const CASHIERS: Record<string, string[]> = {
  MKT: ["Marikit Villanueva"],
  BGC: ["Datu Mendoza", "Hiraya Castillo"],
  QC: ["Lualhati Ramos", "Makisig Torres"],
  PSG: ["Mayumi Aquino", "Bagwis Navarro"],
  ALB: ["Dalisay Flores", "Kidlat Domingo"],
  CEB: ["Liwayway Morales", "Bituin Salazar"],
};

export const FIRST_NAMES = ["Andrea", "Paolo", "Bea", "Carlo", "Joanna", "Miguel", "Trisha", "Rafael", "Kim", "Nico", "Patricia", "Jerome", "Camille", "Gab", "Isabel", "Marco", "Danica", "Enzo", "Frances", "Luis", "Rica", "Joaquin", "Sam", "Ysa", "Bianca", "Renz", "Celine", "Paco", "Mika", "Jules"];
export const LAST_NAMES = ["dela Cruz", "Santiago", "Mercado", "Lim", "Tan", "Gonzales", "Pascual", "Soriano", "Manalo", "Ocampo", "Del Rosario", "Valdez", "Rivera", "Fernandez", "Robles", "Medina", "Javier", "Agustin", "Dizon", "Lopez"];

export const CATEGORIES = [
  { slug: "espresso", name: "Espresso Bar", kind: "drink" },
  { slug: "signature", name: "Signature Drinks", kind: "drink" },
  { slug: "cold", name: "Cold Brew & Iced", kind: "drink" },
  { slug: "non-coffee", name: "Tea & Non-Coffee", kind: "drink" },
  { slug: "breakfast", name: "All-Day Breakfast", kind: "food" },
  { slug: "bowls", name: "Rice Bowls", kind: "food" },
  { slug: "pastries", name: "Pastries & Breads", kind: "food" },
  { slug: "desserts", name: "Desserts", kind: "food" },
  { slug: "beans", name: "Coffee Beans", kind: "merch" },
  { slug: "merch", name: "Haraya Goods", kind: "merch" },
] as const;

export const INVENTORY = [
  // sku, name, unit, category, cost (centavos per unit), reorder point
  ["BEAN-HOUSE", "Sunrise house blend beans", "g", "Coffee", 90, 3000],
  ["BEAN-BARAKO", "Batangas barako beans", "g", "Coffee", 80, 1500],
  ["BEAN-SINGLE", "Benguet single-origin beans", "g", "Coffee", 140, 800],
  ["COLDBREW", "Cold brew concentrate", "ml", "Coffee", 25, 3000],
  ["MILK-WHOLE", "Fresh whole milk", "ml", "Dairy & alt milk", 9, 8000],
  ["MILK-OAT", "Oat milk", "ml", "Dairy & alt milk", 22, 4000],
  ["MILK-COCO", "Coconut milk", "ml", "Dairy & alt milk", 15, 2000],
  ["MILK-SOY", "Soy milk", "ml", "Dairy & alt milk", 14, 2000],
  ["BUTTER", "Salted butter", "g", "Dairy & alt milk", 60, 500],
  ["CREAM-CHEESE", "Cream cheese", "g", "Dairy & alt milk", 55, 500],
  ["KESONG", "Kesong puti", "g", "Dairy & alt milk", 70, 400],
  ["UBE-HALAYA", "Ube halaya", "g", "Flavours", 40, 1500],
  ["SYR-UBE", "Ube syrup", "ml", "Flavours", 30, 750],
  ["SYR-MUSCO", "Muscovado syrup", "ml", "Flavours", 20, 750],
  ["SYR-PANDAN", "Pandan syrup", "ml", "Flavours", 25, 500],
  ["TABLEA", "Tablea cacao", "g", "Flavours", 60, 800],
  ["CALAMANSI", "Calamansi juice", "ml", "Flavours", 20, 1000],
  ["HONEY", "Wildflower honey", "ml", "Flavours", 45, 500],
  ["MATCHA", "Matcha powder", "g", "Flavours", 450, 150],
  ["MANGO", "Mango purée", "ml", "Flavours", 25, 1000],
  ["GINGER", "Ginger (salabat base)", "g", "Flavours", 15, 500],
  ["TONIC", "Tonic water", "ml", "Flavours", 12, 2000],
  ["SODA", "Soda water", "ml", "Flavours", 6, 3000],
  ["CUP-12", "Hot cup 12 oz", "pc", "Packaging", 600, 300],
  ["CUP-16", "Hot cup 16 oz", "pc", "Packaging", 750, 200],
  ["ICED-16", "Iced cup 16 oz", "pc", "Packaging", 650, 300],
  ["ICED-22", "Iced cup 22 oz", "pc", "Packaging", 800, 200],
  ["LID", "Cup lid", "pc", "Packaging", 250, 500],
  ["STRAW", "Paper straw", "pc", "Packaging", 150, 400],
  ["BOX-MEAL", "Meal box", "pc", "Packaging", 1200, 150],
  ["BAG-PASTRY", "Pastry bag", "pc", "Packaging", 300, 300],
  ["ICE", "Ice", "g", "Packaging", 0.5, 20000],
  ["RICE", "Jasmine rice", "g", "Kitchen", 6, 5000],
  ["ADOBO", "Chicken adobo (prepped)", "g", "Kitchen", 45, 2000],
  ["INASAL", "Chicken inasal (prepped)", "g", "Kitchen", 50, 2000],
  ["SISIG", "Pork sisig (prepped)", "g", "Kitchen", 55, 1500],
  ["LAING", "Laing (prepped)", "g", "Kitchen", 40, 1000],
  ["BISTEK", "Beef bistek (prepped)", "g", "Kitchen", 60, 1500],
  ["TAPA", "Beef tapa (cured)", "g", "Kitchen", 65, 1500],
  ["LONGGANISA", "Longganisa", "pc", "Kitchen", 1800, 40],
  ["EGG", "Eggs", "pc", "Kitchen", 900, 60],
  ["PANDESAL", "Pandesal", "pc", "Kitchen", 500, 60],
  ["TUYO", "Tuyo", "pc", "Kitchen", 1500, 30],
  ["CHAMPORADO", "Champorado base", "g", "Kitchen", 15, 1000],
  ["ATCHARA", "Atchara", "g", "Kitchen", 20, 800],
  ["ENSAYMADA", "Ensaymada", "pc", "Pastry (commissary)", 3500, 24],
  ["UBE-PANDESAL", "Ube cheese pandesal", "pc", "Pastry (commissary)", 2500, 36],
  ["SPANISH-BREAD", "Spanish bread", "pc", "Pastry (commissary)", 1500, 36],
  ["MUFFIN", "Calamansi muffin", "pc", "Pastry (commissary)", 2800, 18],
  ["CHEESE-ROLL", "Cheese roll", "pc", "Pastry (commissary)", 2200, 24],
  ["BANANA-LOAF", "Banana walnut loaf slice", "pc", "Pastry (commissary)", 3500, 16],
  ["TURON-CHEESECAKE", "Turon cheesecake slice", "pc", "Pastry (commissary)", 5500, 12],
  ["FLAN-TART", "Leche flan tart", "pc", "Pastry (commissary)", 4000, 18],
  ["BROWNIE", "Ube halaya brownie", "pc", "Pastry (commissary)", 3800, 18],
  ["PANNA-COTTA", "Buko pandan panna cotta", "pc", "Pastry (commissary)", 4500, 12],
  ["MANGO-FLOAT", "Mango float cup", "pc", "Pastry (commissary)", 5000, 12],
  ["RET-SUNRISE", "Sunrise Blend 250 g bag", "pc", "Retail", 22000, 10],
  ["RET-BARAKO", "Barako Dark 250 g bag", "pc", "Retail", 20000, 10],
  ["RET-BENGUET", "Benguet Single Origin 250 g bag", "pc", "Retail", 28000, 6],
  ["RET-APO", "Mt. Apo Single Origin 250 g bag", "pc", "Retail", 29000, 6],
  ["RET-DRIP", "Drip bag box (10)", "pc", "Retail", 16000, 8],
  ["RET-TEE-S", "Haraya tee, S", "pc", "Retail", 28000, 3],
  ["RET-TEE-M", "Haraya tee, M", "pc", "Retail", 28000, 3],
  ["RET-TEE-L", "Haraya tee, L", "pc", "Retail", 28000, 3],
  ["RET-TEE-XL", "Haraya tee, XL", "pc", "Retail", 28000, 2],
  ["RET-MUG", "Sunrise enamel mug", "pc", "Retail", 18000, 4],
  ["RET-TOTE", "Canvas tote", "pc", "Retail", 14000, 4],
  ["RET-TUMBLER", "Steel tumbler 16 oz", "pc", "Retail", 38000, 4],
] as const;

export const MODIFIER_GROUPS = [
  {
    key: "milk",
    name: "Milk",
    min: 1,
    max: 1,
    options: [
      ["Whole milk", 0, "MILK-WHOLE", 180],
      ["Oat milk", 30, "MILK-OAT", 180],
      ["Coconut milk", 25, "MILK-COCO", 180],
      ["Soy milk", 20, "MILK-SOY", 180],
    ],
  },
  { key: "shot", name: "Add a shot", min: 0, max: 1, options: [["Extra shot", 40, "BEAN-HOUSE", 18], ["Barako shot", 45, "BEAN-BARAKO", 18]] },
  {
    key: "syrup",
    name: "Syrup",
    min: 0,
    max: 2,
    options: [["Muscovado", 20, "SYR-MUSCO", 15], ["Ube", 25, "SYR-UBE", 15], ["Pandan", 20, "SYR-PANDAN", 15]],
  },
  { key: "sweet", name: "Sweetness", min: 0, max: 1, options: [["Less sweet", 0, null, null], ["No sugar", 0, null, null]] },
  {
    key: "addons",
    name: "Add-ons",
    min: 0,
    max: 3,
    options: [["Extra egg", 25, "EGG", 1], ["Garlic rice upgrade", 20, "BUTTER", 10], ["Side of atchara", 30, "ATCHARA", 40], ["Extra kesong puti", 40, "KESONG", 30]],
  },
  { key: "warm", name: "Warm it up", min: 0, max: 1, options: [["Toasted with butter", 15, "BUTTER", 10]] },
] as const;

type Art = [ArtSpec["shape"], string, string, ArtSpec["pattern"]?, ArtSpec["garnish"]?];
export type SeedProduct = {
  slug: string;
  name: string;
  cat: string;
  price: number; // pesos
  desc: string;
  art: Art;
  temp?: "hot" | "iced"; // drinks
  single?: string; // one-variant products (espresso, food)
  variants?: [string, number, [string, number][]?][]; // name, delta (pesos), variant-only recipe
  groups?: string[];
  recipe: [string, number][];
  weight?: number; // sales popularity
};

const HOT: Art[3] = "none";
export const PRODUCTS: SeedProduct[] = [
  // Espresso bar
  { slug: "espresso", name: "Espresso", cat: "espresso", price: 95, desc: "A double shot of our Sunrise house blend — cocoa, toasted rice and a bright citrus finish.", art: ["cup", "roast", "crema", HOT, "steam"], temp: "hot", single: "Double shot", groups: ["sweet"], recipe: [["BEAN-HOUSE", 18], ["CUP-12", 1], ["LID", 1]], weight: 3 },
  { slug: "americano", name: "Americano", cat: "espresso", price: 120, desc: "Two shots over hot water. Clean, long and easy to linger over.", art: ["cup", "roast", "terracotta", HOT, "steam"], temp: "hot", groups: ["shot", "sweet"], recipe: [["BEAN-HOUSE", 18]], weight: 6 },
  { slug: "cappuccino", name: "Cappuccino", cat: "espresso", price: 150, desc: "Equal parts espresso and silky foam, finished with a dusting of tablea.", art: ["cup", "crema", "roast", "dots", "foam"], temp: "hot", groups: ["milk", "shot", "sweet"], recipe: [["BEAN-HOUSE", 18], ["TABLEA", 2]], weight: 5 },
  { slug: "cafe-latte", name: "Café Latte", cat: "espresso", price: 155, desc: "Espresso with steamed milk, poured smooth. The everyday cup.", art: ["cup", "crema", "terracotta", HOT, "foam"], temp: "hot", groups: ["milk", "shot", "syrup", "sweet"], recipe: [["BEAN-HOUSE", 18]], weight: 9 },
  { slug: "flat-white", name: "Flat White", cat: "espresso", price: 160, desc: "A ristretto-forward latte with a thin, velvety layer of milk.", art: ["cup", "paper", "roast", HOT, "foam"], temp: "hot", groups: ["milk", "shot"], recipe: [["BEAN-HOUSE", 20]], weight: 4 },
  { slug: "cortado", name: "Cortado", cat: "espresso", price: 145, desc: "Espresso cut with a splash of warm milk. Small, strong, balanced.", art: ["cup", "roast", "crema", "stripes", "foam"], temp: "hot", single: "Regular 8oz", groups: ["milk"], recipe: [["BEAN-HOUSE", 18], ["CUP-12", 1], ["LID", 1]], weight: 2 },
  // Signature
  { slug: "ube-latte", name: "Ube Latte", cat: "signature", price: 185, desc: "Our house ube halaya folded into espresso and milk. Earthy, sweet, unmistakably purple.", art: ["cup", "ube", "crema", "swirl", "foam"], temp: "hot", groups: ["milk", "shot", "sweet"], recipe: [["BEAN-HOUSE", 18], ["UBE-HALAYA", 30], ["SYR-UBE", 10]], weight: 10 },
  { slug: "tablea-mocha", name: "Tablea Mocha", cat: "signature", price: 180, desc: "Stone-ground Batangas tablea melted into espresso and steamed milk.", art: ["cup", "roast", "terracotta", "dots", "foam"], temp: "hot", groups: ["milk", "shot", "sweet"], recipe: [["BEAN-HOUSE", 18], ["TABLEA", 25]], weight: 7 },
  { slug: "muscovado-latte", name: "Muscovado Latte", cat: "signature", price: 175, desc: "Antique muscovado syrup with espresso and milk — caramel without the candy.", art: ["cup", "terracotta", "crema", "stripes", "foam"], temp: "hot", groups: ["milk", "shot", "sweet"], recipe: [["BEAN-HOUSE", 18], ["SYR-MUSCO", 25]], weight: 6 },
  { slug: "pandan-coconut-latte", name: "Pandan Coconut Latte", cat: "signature", price: 185, desc: "Pandan syrup, espresso and creamy coconut milk. Tastes like a Sunday merienda.", art: ["cup", "leaf", "crema", "swirl", "foam"], temp: "hot", groups: ["shot", "sweet"], recipe: [["BEAN-HOUSE", 18], ["SYR-PANDAN", 25], ["MILK-COCO", 180]], weight: 5 },
  { slug: "barako-spanish-latte", name: "Barako Spanish Latte", cat: "signature", price: 170, desc: "Bold Batangas barako with milk and a gentle condensed-milk sweetness.", art: ["cup", "roast", "sunrise", "stripes", "foam"], temp: "hot", groups: ["milk", "sweet"], recipe: [["BEAN-BARAKO", 20]], weight: 6 },
  { slug: "haraya-sunrise", name: "Haraya Sunrise", cat: "signature", price: 195, desc: "Espresso floated over calamansi and tonic on ice. Bright, bitter-sweet, sparkling.", art: ["iced", "sunrise", "terracotta", "rays", "ice"], temp: "iced", groups: ["sweet"], recipe: [["BEAN-HOUSE", 18], ["CALAMANSI", 30], ["TONIC", 150], ["ICE", 150], ["STRAW", 1]], weight: 4 },
  { slug: "benguet-pour-over", name: "Benguet Pour-Over", cat: "signature", price: 295, desc: "Single-origin Benguet arabica, brewed by hand to order. Notes of red apple and brown sugar.", art: ["cup", "paper", "leaf", "rays", "steam"], temp: "hot", single: "Carafe for one", recipe: [["BEAN-SINGLE", 22], ["CUP-12", 1], ["LID", 1]], weight: 2 },
  // Cold
  { slug: "muscovado-cold-brew", name: "Muscovado Cold Brew", cat: "cold", price: 165, desc: "Eighteen-hour cold brew sweetened with muscovado and topped with sweet cream.", art: ["iced", "roast", "terracotta", "stripes", "ice"], temp: "iced", groups: ["milk", "sweet"], recipe: [["COLDBREW", 150], ["SYR-MUSCO", 20], ["ICE", 150], ["STRAW", 1]], weight: 8 },
  { slug: "cold-brew-black", name: "Cold Brew Black", cat: "cold", price: 140, desc: "Eighteen-hour cold brew, nothing else. Smooth and low in acid.", art: ["iced", "roast", "crema", HOT, "ice"], temp: "iced", groups: ["syrup", "sweet"], recipe: [["COLDBREW", 200], ["ICE", 150], ["STRAW", 1]], weight: 5 },
  { slug: "calamansi-cold-brew-tonic", name: "Calamansi Cold Brew Tonic", cat: "cold", price: 175, desc: "Cold brew over tonic with fresh calamansi. Our answer to a hot afternoon.", art: ["iced", "sunrise", "roast", "rays", "ice"], temp: "iced", recipe: [["COLDBREW", 100], ["TONIC", 150], ["CALAMANSI", 25], ["ICE", 150], ["STRAW", 1]], weight: 3 },
  { slug: "iced-ube-latte", name: "Iced Ube Latte", cat: "cold", price: 195, desc: "The Ube Latte, poured over ice.", art: ["iced", "ube", "paper", "swirl", "ice"], temp: "iced", groups: ["milk", "shot", "sweet"], recipe: [["BEAN-HOUSE", 18], ["UBE-HALAYA", 30], ["SYR-UBE", 10], ["ICE", 150], ["STRAW", 1]], weight: 8 },
  { slug: "coconut-cold-brew", name: "Coconut Cold Brew", cat: "cold", price: 180, desc: "Cold brew shaken with coconut milk and a touch of muscovado.", art: ["iced", "paper", "roast", "dots", "ice"], temp: "iced", groups: ["sweet"], recipe: [["COLDBREW", 150], ["MILK-COCO", 100], ["ICE", 150], ["STRAW", 1]], weight: 4 },
  { slug: "iced-tablea", name: "Iced Tablea", cat: "cold", price: 185, desc: "Tablea chocolate and milk, shaken cold. No coffee, all comfort.", art: ["iced", "roast", "ube", "dots", "ice"], temp: "iced", groups: ["milk", "sweet"], recipe: [["TABLEA", 30], ["ICE", 150], ["STRAW", 1]], weight: 4 },
  // Non-coffee
  { slug: "calamansi-honey-soda", name: "Calamansi Honey Soda", cat: "non-coffee", price: 120, desc: "Fresh calamansi and wildflower honey over sparkling water.", art: ["iced", "sunrise", "leaf", "dots", "ice"], temp: "iced", groups: ["sweet"], recipe: [["CALAMANSI", 40], ["HONEY", 20], ["SODA", 200], ["ICE", 150], ["STRAW", 1]], weight: 6 },
  { slug: "tablea-tsokolate", name: "Tablea Tsokolate", cat: "non-coffee", price: 150, desc: "Thick, whisked tablea hot chocolate, the way lola made it.", art: ["cup", "roast", "terracotta", "swirl", "steam"], temp: "hot", groups: ["milk", "sweet"], recipe: [["TABLEA", 40]], weight: 4 },
  { slug: "ube-milk", name: "Ube Milk", cat: "non-coffee", price: 160, desc: "Ube halaya and milk, iced. A favourite with the kids and the kids at heart.", art: ["iced", "ube", "paper", "swirl", "ice"], temp: "iced", groups: ["milk", "sweet"], recipe: [["UBE-HALAYA", 35], ["ICE", 150], ["STRAW", 1]], weight: 3 },
  { slug: "salabat", name: "Salabat Ginger Tea", cat: "non-coffee", price: 95, desc: "Fresh ginger simmered with muscovado and a squeeze of calamansi.", art: ["cup", "sunrise", "leaf", HOT, "steam"], temp: "hot", groups: ["sweet"], recipe: [["GINGER", 25], ["CALAMANSI", 10]], weight: 3 },
  { slug: "matcha-latte", name: "Matcha Latte", cat: "non-coffee", price: 175, desc: "Ceremonial-grade matcha whisked with milk.", art: ["cup", "leaf", "paper", HOT, "foam"], temp: "hot", groups: ["milk", "syrup", "sweet"], recipe: [["MATCHA", 4]], weight: 4 },
  { slug: "mango-calamansi-cooler", name: "Mango Calamansi Cooler", cat: "non-coffee", price: 165, desc: "Ripe mango purée brightened with calamansi, blended with ice.", art: ["iced", "sunrise", "terracotta", "rays", "ice"], temp: "iced", recipe: [["MANGO", 120], ["CALAMANSI", 20], ["ICE", 200], ["STRAW", 1]], weight: 3 },
  // Breakfast
  { slug: "pandesal-breakfast-sandwich", name: "Pandesal Breakfast Sandwich", cat: "breakfast", price: 185, desc: "Warm pandesal with egg, kesong puti and longganisa. Breakfast you can carry.", art: ["sandwich", "sunrise", "terracotta", "dots", "none"], single: "Regular", groups: ["addons"], recipe: [["PANDESAL", 2], ["EGG", 1], ["KESONG", 20], ["LONGGANISA", 1], ["BAG-PASTRY", 1]], weight: 6 },
  { slug: "longganisa-sliders", name: "Longganisa Pandesal Sliders", cat: "breakfast", price: 165, desc: "Two pandesal sliders with sweet longganisa and atchara.", art: ["sandwich", "terracotta", "leaf", "stripes", "none"], single: "Two sliders", groups: ["addons"], recipe: [["PANDESAL", 2], ["LONGGANISA", 2], ["ATCHARA", 20], ["BOX-MEAL", 1]], weight: 3 },
  { slug: "beef-tapa-plate", name: "Beef Tapa Plate", cat: "breakfast", price: 285, desc: "House-cured beef tapa, garlic rice, fried egg and atchara.", art: ["bowl", "terracotta", "sunrise", "none", "none"], single: "Regular", groups: ["addons"], recipe: [["TAPA", 120], ["RICE", 180], ["EGG", 1], ["ATCHARA", 20], ["BOX-MEAL", 1]], weight: 4 },
  { slug: "champorado-tuyo", name: "Champorado with Tuyo", cat: "breakfast", price: 175, desc: "Tablea rice porridge with crispy tuyo on the side. Sweet meets salty.", art: ["bowl", "roast", "crema", "swirl", "steam"], single: "Regular", recipe: [["CHAMPORADO", 150], ["TABLEA", 15], ["TUYO", 2], ["BOX-MEAL", 1]], weight: 2 },
  { slug: "kesong-puti-omelette", name: "Kesong Puti Omelette", cat: "breakfast", price: 220, desc: "Three-egg omelette with kesong puti and tomatoes, with pandesal.", art: ["bowl", "sunrise", "paper", "dots", "none"], single: "Regular", groups: ["addons"], recipe: [["EGG", 3], ["KESONG", 40], ["PANDESAL", 2], ["BOX-MEAL", 1]], weight: 2 },
  // Bowls
  { slug: "adobo-rice-bowl", name: "Adobo Rice Bowl", cat: "bowls", price: 265, desc: "Chicken adobo braised low and slow in cane vinegar, over garlic rice with a soft egg.", art: ["bowl", "roast", "sunrise", "none", "steam"], single: "Regular", groups: ["addons"], recipe: [["ADOBO", 180], ["RICE", 200], ["EGG", 1], ["BOX-MEAL", 1]], weight: 7 },
  { slug: "chicken-inasal-bowl", name: "Chicken Inasal Bowl", cat: "bowls", price: 255, desc: "Annatto-basted grilled chicken, java rice and atchara.", art: ["bowl", "terracotta", "sunrise", "stripes", "none"], single: "Regular", groups: ["addons"], recipe: [["INASAL", 180], ["RICE", 200], ["ATCHARA", 20], ["BOX-MEAL", 1]], weight: 5 },
  { slug: "sisig-rice-bowl", name: "Sisig Rice Bowl", cat: "bowls", price: 260, desc: "Crisp pork sisig with calamansi and a runny egg over rice.", art: ["bowl", "roast", "terracotta", "dots", "steam"], single: "Regular", groups: ["addons"], recipe: [["SISIG", 160], ["RICE", 200], ["EGG", 1], ["CALAMANSI", 10], ["BOX-MEAL", 1]], weight: 5 },
  { slug: "laing-bowl", name: "Laing Bowl", cat: "bowls", price: 235, desc: "Taro leaves slow-cooked in coconut milk with a little chili. Vegetarian.", art: ["bowl", "leaf", "crema", "swirl", "none"], single: "Regular", groups: ["addons"], recipe: [["LAING", 180], ["RICE", 200], ["BOX-MEAL", 1]], weight: 2 },
  { slug: "bistek-rice-bowl", name: "Bistek Rice Bowl", cat: "bowls", price: 265, desc: "Beef sirloin in calamansi-soy with caramelised onions, over rice.", art: ["bowl", "roast", "leaf", "stripes", "steam"], single: "Regular", groups: ["addons"], recipe: [["BISTEK", 170], ["RICE", 200], ["BOX-MEAL", 1]], weight: 3 },
  // Pastries
  { slug: "ensaymada", name: "Ensaymada", cat: "pastries", price: 95, desc: "Buttery brioche coil with sugar and grated aged cheese, baked at our commissary each morning.", art: ["pastry", "sunrise", "crema", "swirl", "none"], single: "Regular", groups: ["warm"], recipe: [["ENSAYMADA", 1], ["BAG-PASTRY", 1]], weight: 7 },
  { slug: "ube-cheese-pandesal", name: "Ube Cheese Pandesal", cat: "pastries", price: 75, desc: "Soft ube pandesal with a molten cheese centre.", art: ["pastry", "ube", "sunrise", "dots", "none"], single: "Regular", groups: ["warm"], recipe: [["UBE-PANDESAL", 1], ["BAG-PASTRY", 1]], weight: 6 },
  { slug: "spanish-bread", name: "Spanish Bread", cat: "pastries", price: 55, desc: "Rolled bread with a sweet buttery filling. Simple and perfect with coffee.", art: ["pastry", "crema", "terracotta", "stripes", "none"], single: "Regular", groups: ["warm"], recipe: [["SPANISH-BREAD", 1], ["BAG-PASTRY", 1]], weight: 4 },
  { slug: "calamansi-muffin", name: "Calamansi Muffin", cat: "pastries", price: 85, desc: "A tender muffin with calamansi zest and a crackly sugar top.", art: ["pastry", "sunrise", "leaf", "dots", "none"], single: "Regular", recipe: [["MUFFIN", 1], ["BAG-PASTRY", 1]], weight: 3 },
  { slug: "cheese-roll", name: "Cheese Roll", cat: "pastries", price: 70, desc: "Flaky roll with sweet cheese filling and a butter-sugar crust.", art: ["pastry", "crema", "sunrise", "stripes", "none"], single: "Regular", groups: ["warm"], recipe: [["CHEESE-ROLL", 1], ["BAG-PASTRY", 1]], weight: 3 },
  { slug: "banana-walnut-loaf", name: "Banana Walnut Loaf", cat: "pastries", price: 110, desc: "A thick slice of moist banana bread with toasted walnuts.", art: ["slice", "terracotta", "roast", "dots", "none"], single: "Slice", groups: ["warm"], recipe: [["BANANA-LOAF", 1], ["BAG-PASTRY", 1]], weight: 3 },
  // Desserts
  { slug: "turon-cheesecake", name: "Turon Cheesecake", cat: "desserts", price: 165, desc: "Creamy cheesecake with caramelised saba and jackfruit, on a crisp lumpia crust.", art: ["slice", "sunrise", "terracotta", "stripes", "drizzle"], single: "Slice", recipe: [["TURON-CHEESECAKE", 1], ["BAG-PASTRY", 1]], weight: 5 },
  { slug: "leche-flan-tart", name: "Leche Flan Tart", cat: "desserts", price: 120, desc: "Silky leche flan baked into a buttery tart shell.", art: ["slice", "sunrise", "crema", "none", "drizzle"], single: "Regular", recipe: [["FLAN-TART", 1], ["BAG-PASTRY", 1]], weight: 3 },
  { slug: "ube-halaya-brownie", name: "Ube Halaya Brownie", cat: "desserts", price: 115, desc: "Fudgy tablea brownie swirled with ube halaya.", art: ["slice", "ube", "roast", "swirl", "none"], single: "Regular", recipe: [["BROWNIE", 1], ["BAG-PASTRY", 1]], weight: 3 },
  { slug: "buko-pandan-panna-cotta", name: "Buko Pandan Panna Cotta", cat: "desserts", price: 135, desc: "Pandan cream set soft with young coconut on top.", art: ["bowl", "leaf", "paper", "dots", "none"], single: "Regular", recipe: [["PANNA-COTTA", 1]], weight: 2 },
  { slug: "mango-float-cup", name: "Mango Float Cup", cat: "desserts", price: 145, desc: "Layers of graham, cream and ripe mango, chilled in a cup.", art: ["bowl", "sunrise", "crema", "stripes", "none"], single: "Regular", recipe: [["MANGO-FLOAT", 1]], weight: 3 },
  // Beans
  { slug: "sunrise-blend-250g", name: "Sunrise Blend, 250 g", cat: "beans", price: 450, desc: "Our house espresso blend. Cocoa, toasted rice and citrus. Roasted in Quezon City.", art: ["bag", "terracotta", "sunrise", "rays", "none"], variants: [["Whole bean", 0], ["Ground for drip", 0]], recipe: [["RET-SUNRISE", 1]], weight: 3 },
  { slug: "barako-dark-250g", name: "Barako Dark, 250 g", cat: "beans", price: 420, desc: "Batangas liberica, roasted dark. Big, smoky and proud of it.", art: ["bag", "roast", "terracotta", "stripes", "none"], variants: [["Whole bean", 0], ["Ground for drip", 0]], recipe: [["RET-BARAKO", 1]], weight: 2 },
  { slug: "benguet-single-origin-250g", name: "Benguet Single Origin, 250 g", cat: "beans", price: 560, desc: "Highland arabica from the Cordilleras. Red apple, brown sugar, gentle acidity.", art: ["bag", "leaf", "crema", "rays", "none"], variants: [["Whole bean", 0], ["Ground for drip", 0]], recipe: [["RET-BENGUET", 1]], weight: 1 },
  { slug: "mt-apo-single-origin-250g", name: "Mt. Apo Single Origin, 250 g", cat: "beans", price: 580, desc: "Arabica grown on the slopes of Mt. Apo. Dark chocolate and stone fruit.", art: ["bag", "ube", "sunrise", "rays", "none"], variants: [["Whole bean", 0], ["Ground for drip", 0]], recipe: [["RET-APO", 1]], weight: 1 },
  { slug: "drip-bags", name: "Sunrise Drip Bags, box of 10", cat: "beans", price: 350, desc: "Single-serve pour-over bags. Hot water, three minutes, good coffee anywhere.", art: ["bag", "crema", "terracotta", "dots", "none"], single: "Box of 10", recipe: [["RET-DRIP", 1]], weight: 2 },
  // Goods
  { slug: "haraya-tee", name: "Haraya Sunrise Tee", cat: "merch", price: 650, desc: "Heavyweight cotton tee with the sunrise cup printed on the chest.", art: ["tee", "crema", "terracotta", "rays", "none"], variants: [["S", 0, [["RET-TEE-S", 1]]], ["M", 0, [["RET-TEE-M", 1]]], ["L", 0, [["RET-TEE-L", 1]]], ["XL", 50, [["RET-TEE-XL", 1]]]], recipe: [], weight: 1 },
  { slug: "sunrise-enamel-mug", name: "Sunrise Enamel Mug", cat: "merch", price: 480, desc: "A speckled enamel camp mug in roast brown with a crema rim.", art: ["mug", "roast", "crema", "dots", "none"], single: "Standard", recipe: [["RET-MUG", 1]], weight: 1 },
  { slug: "canvas-tote", name: "Canvas Market Tote", cat: "merch", price: 390, desc: "A sturdy canvas tote for the palengke, the office, or both.", art: ["tote", "crema", "roast", "stripes", "none"], single: "Standard", recipe: [["RET-TOTE", 1]], weight: 1 },
  { slug: "steel-tumbler", name: "Steel Tumbler, 16 oz", cat: "merch", price: 890, desc: "Double-walled tumbler that keeps iced coffee cold through a long commute.", art: ["tumbler", "terracotta", "crema", "none", "none"], variants: [["Roast", 0], ["Terracotta", 0], ["Leaf", 0]], recipe: [["RET-TUMBLER", 1]], weight: 1 },
];

export const PACKAGES = [
  { name: "Morning Brew Bar", description: "Espresso drinks and pastries served by two Haraya baristas for up to three hours.", pricePerHead: 35000, minPax: 30 },
  { name: "Merienda Spread", description: "Coffee, calamansi soda and a merienda table of ensaymada, turon cheesecake and ube pandesal.", pricePerHead: 45000, minPax: 25 },
  { name: "Full Coffee Cart", description: "Our mobile espresso cart with the full signature menu, unlimited for four hours.", pricePerHead: 65000, minPax: 50 },
  { name: "Pastry Boxes", description: "Individually boxed pastries with a drip-bag coffee, delivered.", pricePerHead: 28000, minPax: 20 },
  { name: "Executive Lunch", description: "Rice bowls, a dessert cup and an iced drink per guest, served buffet-style.", pricePerHead: 78000, minPax: 20 },
];

export const ACCOUNT_NAMES: [string, string, string][] = [
  ["Malaya Design Collective", "Creative agency", "Makati"],
  ["Sinag Renewable Systems", "Energy", "Taguig"],
  ["Habi Textile Studio", "Retail", "Quezon City"],
  ["Tanglaw Learning Center", "Education", "Pasig"],
  ["Kalinga Family Clinic", "Healthcare", "Muntinlupa"],
  ["Daloy Logistics", "Logistics", "Pasig"],
  ["Bukang-Liwayway Events", "Events", "Makati"],
  ["Alon Software Labs", "Technology", "Cebu City"],
  ["Pugad Coworking", "Real estate", "Quezon City"],
  ["Lakbay Travel Co.", "Travel", "Makati"],
  ["Bantay Insurance Brokers", "Financial services", "Taguig"],
  ["Halina Wedding Planners", "Events", "Quezon City"],
  ["Kubo Architects", "Architecture", "Pasig"],
  ["Silangan Shared Services", "BPO", "Cebu City"],
  ["Pagsibol Foundation", "Non-profit", "Quezon City"],
  ["Tikim Food Lab", "Food & beverage", "Makati"],
  ["Bigkis Law Office", "Legal", "Makati"],
  ["Gubat Outdoor Supply", "Retail", "Muntinlupa"],
  ["Ugnay Telecom Partners", "Technology", "Taguig"],
  ["Diwa Publishing House", "Media", "Quezon City"],
  ["Likha Furniture Works", "Manufacturing", "Pasig"],
  ["Tala Observatory Club", "Community", "Cebu City"],
  ["Hiraya Analytics", "Technology", "Taguig"],
  ["Sampaguita Dental Group", "Healthcare", "Makati"],
  ["Bayanihan Credit Cooperative", "Financial services", "Muntinlupa"],
];

export const EVENT_NAMES = [
  "Quarterly town hall",
  "Product launch breakfast",
  "Team offsite merienda",
  "Board meeting coffee service",
  "Year-end party coffee cart",
  "Client appreciation day",
  "Training week breakfasts",
  "Open house",
  "Anniversary celebration",
  "Wellness day",
];

export const SUPPLIERS = [
  { name: "Cordillera Highlands Growers", contactName: "Inez Balagtas", email: "orders.cordillera@haraya.example", phone: "(074) 555-0201", leadDays: 7 },
  { name: "Sierra Dairy Collective", contactName: "Ramon Ilagan", email: "orders.sierradairy@haraya.example", phone: "(02) 8555-0202", leadDays: 2 },
  { name: "Bulacan Packaging Supply", contactName: "Cora Lacson", email: "sales.bulacanpack@haraya.example", phone: "(044) 555-0203", leadDays: 5 },
  { name: "Batangas Barako Traders", contactName: "Elmer Katigbak", email: "orders.barako@haraya.example", phone: "(043) 555-0204", leadDays: 4 },
  { name: "Davao Cacao Growers Cooperative", contactName: "Nora Dumaguete", email: "orders.davaocacao@haraya.example", phone: "(082) 555-0205", leadDays: 6 },
  { name: "Laguna Fresh Produce", contactName: "Jun Malabanan", email: "orders.lagunafresh@haraya.example", phone: "(049) 555-0206", leadDays: 1 },
];

/** Which supplier carries which inventory category. */
export const SUPPLIER_FOR_CATEGORY: Record<string, number> = {
  Coffee: 0,
  "Dairy & alt milk": 1,
  Packaging: 2,
  Flavours: 4,
  Kitchen: 5,
};
