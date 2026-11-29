// מאגר נתונים פשוט בקובץ JSON — בלי צורך בשרת מסד נתונים.
// כל הכתיבות אטומיות (כתיבה לקובץ זמני ואז rename) כדי שלא יישבר באמצע.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

const DATA_DIR = process.env.DATA_DIR || path.resolve("data");
const DB_FILE = path.join(DATA_DIR, "db.json");

const DEFAULTS = {
  settings: {
    storeName: "Bella Rosé",
    tagline: "דברים יפים שעושים לך את היום",
    currency: "₪",
    freeShippingText: "משלוח חינם עד הבית",
    shippingTime: "7–14 ימי עסקים",
    returnsText: "החזרה תוך 14 יום",
    whatsapp: "",
    instagram: "",
    contactEmail: "",
    paymentUrl: "",
    paymentInstructions:
      "ההזמנה התקבלה! ניצור איתך קשר בוואטסאפ תוך 24 שעות להשלמת התשלום.",
    priceMultiplier: 2.5,
    compareAtMultiplier: 1.4,
    roundTo: 9,
  },
  products: [],
  orders: [],
};

let cache = null;

function load() {
  if (cache) return cache;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (fs.existsSync(DB_FILE)) {
    const raw = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));
    cache = {
      ...structuredClone(DEFAULTS),
      ...raw,
      settings: { ...DEFAULTS.settings, ...(raw.settings || {}) },
    };
  } else {
    cache = structuredClone(DEFAULTS);
    save();
  }
  return cache;
}

function save() {
  const tmp = DB_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(cache, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

export const id = () => crypto.randomBytes(6).toString("hex");

export function slugify(text) {
  const base = String(text || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || "product";
}

function uniqueSlug(title, ignoreId) {
  const base = slugify(title);
  const db = load();
  let slug = base;
  let n = 2;
  while (db.products.some((p) => p.slug === slug && p.id !== ignoreId)) {
    slug = `${base}-${n++}`;
  }
  return slug;
}

// ---------- הגדרות ----------
export const getSettings = () => load().settings;
export function updateSettings(patch) {
  const db = load();
  db.settings = { ...db.settings, ...patch };
  save();
  return db.settings;
}

// ---------- מוצרים ----------
export const listProducts = ({ includeHidden = false } = {}) =>
  load()
    .products.filter((p) => includeHidden || p.active)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const getProduct = (pid) => load().products.find((p) => p.id === pid);
export const getProductBySlug = (slug) =>
  load().products.find((p) => p.slug === slug && p.active);

export function createProduct(data) {
  const db = load();
  const now = new Date().toISOString();
  const product = {
    id: id(),
    active: true,
    createdAt: now,
    updatedAt: now,
    views: 0,
    ...data,
  };
  product.slug = uniqueSlug(data.slug || data.title, product.id);
  db.products.push(product);
  save();
  return product;
}

export function updateProduct(pid, patch) {
  const db = load();
  const p = db.products.find((x) => x.id === pid);
  if (!p) return null;
  Object.assign(p, patch, { updatedAt: new Date().toISOString() });
  if (patch.title && !patch.slug) {
    // שומרים על הקישור הקיים כדי לא לשבור קישורים שכבר שותפו
  } else if (patch.slug) {
    p.slug = uniqueSlug(patch.slug, p.id);
  }
  save();
  return p;
}

export function deleteProduct(pid) {
  const db = load();
  db.products = db.products.filter((p) => p.id !== pid);
  save();
}

export function bumpViews(pid) {
  const p = getProduct(pid);
  if (p) {
    p.views = (p.views || 0) + 1;
    save();
  }
}

// ---------- הזמנות ----------
export const listOrders = () =>
  [...load().orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt));

export const getOrder = (oid) => load().orders.find((o) => o.id === oid);

export function createOrder(data) {
  const db = load();
  const number = 1000 + db.orders.length + 1;
  const order = {
    id: id(),
    number,
    status: "new",
    createdAt: new Date().toISOString(),
    ...data,
  };
  db.orders.push(order);
  save();
  return order;
}

export function updateOrder(oid, patch) {
  const db = load();
  const o = db.orders.find((x) => x.id === oid);
  if (!o) return null;
  Object.assign(o, patch);
  save();
  return o;
}
