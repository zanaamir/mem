import express from "express";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import * as db from "./lib/db.js";
import { scrapeProduct, downloadImage } from "./lib/scraper.js";
import { templateCopy, suggestPrice, defaultFaq, FX } from "./lib/copy.js";
import { CATEGORIES } from "./lib/catalog.js";
import { buildRecommendations, storeSnapshot } from "./lib/recommend.js";
import { aiEnabled, writeProductCopy, suggestProducts } from "./lib/ai.js";
import { searchLinks } from "./lib/catalog.js";
import * as store from "./views/store.js";
import * as admin from "./views/admin.js";
import * as pay from "./lib/payments.js";

const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "changeme";
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const UPLOADS = process.env.UPLOADS_DIR || path.resolve("uploads");
fs.mkdirSync(UPLOADS, { recursive: true });

if (ADMIN_PASSWORD === "changeme") {
  console.warn("⚠️  ADMIN_PASSWORD לא הוגדר — סיסמת ברירת המחדל היא changeme. חובה לשנות לפני עלייה לאוויר!");
}

const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
// Stripe צריך את גוף הבקשה המקורי כדי לאמת חתימה — לכן לפני express.json
app.post("/api/payments/stripe/webhook", express.raw({ type: "*/*", limit: "1mb" }), (req, res) => {
  const raw = req.body.toString("utf8");
  if (!pay.verifyStripeSignature(raw, req.get("stripe-signature"))) return res.status(400).send("bad signature");
  const event = JSON.parse(raw);
  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const s = event.data.object;
    if (s.payment_status === "paid") markPaid(s.metadata?.order_id, s.amount_total / 100, s.id);
  }
  res.json({ received: true });
});
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true })); // extended: Grow שולח שדות בצורה data[sum]
app.use(express.static("public", { maxAge: "1h" }));
app.use("/uploads", express.static(UPLOADS, { maxAge: "30d" }));

// ---------- עזרים ----------
const storeSettings = () => {
  const s = { ...db.getSettings() };
  s._usedCategories = [...new Set(db.listProducts().map((p) => p.category))];
  s._canPay = Boolean(pay.activeProvider());
  return s;
};

function sign(value) {
  const mac = crypto.createHmac("sha256", SECRET).update(value).digest("base64url");
  return `${value}.${mac}`;
}
function verify(token) {
  if (!token) return false;
  const i = token.lastIndexOf(".");
  const value = token.slice(0, i);
  const expected = sign(value);
  if (expected.length !== token.length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(token))) return false;
  const issued = Number(value.split(":")[1]);
  return Date.now() - issued < 30 * 24 * 3600 * 1000;
}
const cookies = (req) =>
  Object.fromEntries(
    (req.headers.cookie || "")
      .split(";")
      .map((c) => c.trim().split("="))
      .filter(([k]) => k)
      .map(([k, ...v]) => [k, decodeURIComponent(v.join("="))])
  );

function requireAdmin(req, res, next) {
  if (verify(cookies(req).sid)) return next();
  if (req.path.startsWith("/api/")) return res.status(401).json({ error: "צריך להתחבר מחדש" });
  res.redirect("/admin/login");
}

const ctx = () => ({ settings: db.getSettings(), aiOn: aiEnabled(), payProvider: pay.activeProvider() });

function soldMap() {
  const m = {};
  for (const o of db.listOrders()) if (o.status !== "cancelled") for (const it of o.items) m[it.productId] = (m[it.productId] || 0) + it.qty;
  return m;
}

// ---------- חנות ----------
app.get("/", (req, res) => {
  const products = db.listProducts();
  products.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
  res.send(store.homePage({ settings: storeSettings(), products }));
});

app.get("/c/:cat", (req, res) => {
  const cat = CATEGORIES[req.params.cat];
  if (!cat) return res.status(404).send(store.notFoundPage({ settings: storeSettings() }));
  const products = db.listProducts().filter((p) => p.category === req.params.cat);
  res.send(store.homePage({ settings: storeSettings(), products, heading: cat.name }));
});

app.get("/p/:slug", (req, res) => {
  const product = db.getProductBySlug(req.params.slug);
  if (!product) return res.status(404).send(store.notFoundPage({ settings: storeSettings() }));
  if (!verify(cookies(req).sid)) db.bumpViews(product.id);
  const all = db.listProducts().filter((p) => p.id !== product.id);
  const related = [...all.filter((p) => p.category === product.category), ...all.filter((p) => p.category !== product.category)].slice(0, 4);
  res.send(store.productPage({ settings: storeSettings(), product, related }));
});

app.get("/cart", (req, res) => res.send(store.cartPage({ settings: storeSettings() })));

app.get("/api/products", (req, res) => {
  const ids = String(req.query.ids || "").split(",");
  res.json(
    db
      .listProducts()
      .filter((p) => ids.includes(p.id))
      .map((p) => ({ id: p.id, title: p.title, price: p.price, image: p.images?.[0], slug: p.slug }))
  );
});

const orderHits = new Map();
// כתובת הבסיס של האתר (לחזרה מעמוד התשלום). מומלץ להגדיר PUBLIC_URL בשרת.
const baseUrl = (req) => (process.env.PUBLIC_URL || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");

function markPaid(orderId, amount, ref) {
  const order = orderId && db.getOrder(orderId);
  if (!order || order.payment?.status === "paid") return;
  if (Math.abs(Number(amount) - order.total) > 0.01) {
    console.warn(`סכום לא תואם בהזמנה ${order.number}: שולם ${amount}, צפוי ${order.total}`);
    db.updateOrder(order.id, { payment: { ...order.payment, status: "mismatch", paidAmount: amount } });
    return;
  }
  db.updateOrder(order.id, {
    status: order.status === "new" ? "paid" : order.status,
    payment: { ...order.payment, status: "paid", paidAmount: amount, paidAt: new Date().toISOString(), ref: ref || order.payment?.ref },
  });
}

async function startPayment(order, req) {
  const p = await pay.createPayment(order, baseUrl(req));
  db.updateOrder(order.id, { payment: { provider: p.provider, status: "pending", ref: p.ref } });
  return p.url;
}

app.post("/api/orders", async (req, res) => {
  // הגבלה פשוטה נגד ספאם: עד 10 הזמנות לשעה מאותה כתובת
  const ip = req.ip;
  const hits = (orderHits.get(ip) || []).filter((t) => Date.now() - t < 3600e3);
  if (hits.length >= 10) return res.status(429).json({ error: "יותר מדי ניסיונות, נסי שוב מאוחר יותר" });
  orderHits.set(ip, [...hits, Date.now()]);

  const { items, customer } = req.body || {};
  const required = ["name", "phone", "city", "street"];
  if (!Array.isArray(items) || !items.length) return res.status(400).json({ error: "הסל ריק" });
  if (!customer || required.some((k) => !String(customer[k] || "").trim())) return res.status(400).json({ error: "חסרים פרטי משלוח" });

  const lines = [];
  for (const it of items.slice(0, 30)) {
    const p = db.getProduct(String(it.id));
    if (!p || !p.active) continue;
    const qty = Math.max(1, Math.min(20, parseInt(it.qty, 10) || 1));
    // המחיר תמיד נלקח מהשרת — לא סומכים על מה שהדפדפן שלח
    lines.push({ productId: p.id, title: p.title, price: p.price, qty, variant: String(it.variant || "").slice(0, 120), image: p.images?.[0], costIls: p.costIls || 0 });
  }
  if (!lines.length) return res.status(400).json({ error: "המוצרים בסל כבר לא זמינים" });

  const clip = (v, n = 200) => String(v || "").trim().slice(0, n);
  const order = db.createOrder({
    items: lines.map(({ costIls, ...l }) => l),
    total: lines.reduce((s, l) => s + l.price * l.qty, 0),
    costTotal: Math.round(lines.reduce((s, l) => s + l.costIls * l.qty, 0)),
    customer: {
      name: clip(customer.name, 80),
      phone: clip(customer.phone, 20),
      email: clip(customer.email, 120),
      city: clip(customer.city, 60),
      street: clip(customer.street, 120),
      apt: clip(customer.apt, 40),
      zip: clip(customer.zip, 10),
      notes: clip(customer.notes, 500),
    },
  });
  if (pay.activeProvider()) {
    try {
      return res.json({ ok: true, redirect: await startPayment(order, req) });
    } catch (e) {
      console.error("payment start failed:", e.message);
      // ההזמנה נשמרה — הלקוחה תראה בעמוד התודה כפתור לנסות לשלם שוב
    }
  }
  res.json({ ok: true, redirect: `/thank-you/${order.id}` });
});

app.get("/thank-you/:id", async (req, res) => {
  let order = db.getOrder(req.params.id);
  if (!order) return res.status(404).send(store.notFoundPage({ settings: storeSettings() }));
  if (order.payment?.status === "pending") {
    try {
      const r = await pay.checkPayment(order);
      if (r?.paid) markPaid(order.id, r.amount);
      order = db.getOrder(order.id);
    } catch (e) {
      console.warn("payment check failed:", e.message);
    }
  }
  res.send(store.thankYouPage({ settings: storeSettings(), order, canPay: Boolean(pay.activeProvider()), returnedPaid: req.query.paid === "1", cancelled: req.query.cancelled === "1" }));
});

// ניסיון תשלום חוזר להזמנה שלא שולמה
app.post("/pay/:id", async (req, res) => {
  const order = db.getOrder(req.params.id);
  if (!order || order.payment?.status === "paid" || order.status === "cancelled" || !pay.activeProvider()) return res.redirect(`/thank-you/${req.params.id}`);
  try {
    res.redirect(303, await startPayment(order, req));
  } catch (e) {
    console.error("payment start failed:", e.message);
    res.redirect(`/thank-you/${order.id}?error=1`);
  }
});

// התראה מ-Grow (שרת לשרת). המפתח בכתובת מוודא שההתראה אמיתית להזמנה הזו.
app.post("/api/payments/grow/:id/:key", async (req, res) => {
  if (!pay.activeProvider() || req.params.key !== pay.orderKey(req.params.id)) return res.status(403).send("forbidden");
  const d = req.body.data || {};
  const ok = String(req.body.status) === "1" && (d.statusCode === undefined || String(d.statusCode) === "2");
  if (ok && (!d.customFields?.cField1 || d.customFields.cField1 === req.params.id)) {
    markPaid(req.params.id, Number(d.sum), d.transactionId);
    await pay.growApprove(req.body);
  }
  res.send("ok");
});

app.get("/robots.txt", (req, res) => res.type("text/plain").send(`User-agent: *\nDisallow: /admin\nDisallow: /cart\nSitemap: ${req.protocol}://${req.get("host")}/sitemap.xml\n`));
app.get("/sitemap.xml", (req, res) => {
  const base = `${req.protocol}://${req.get("host")}`;
  const urls = [`${base}/`, ...db.listProducts().map((p) => `${base}/p/${encodeURIComponent(p.slug)}`)];
  res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls.map((u) => `<url><loc>${u}</loc></url>`).join("")}</urlset>`);
});

// ---------- סטודיו ניהול ----------
const loginHits = new Map();
app.get("/admin/login", (req, res) => res.send(admin.loginPage({ settings: db.getSettings() })));
app.post("/admin/login", (req, res) => {
  const ip = req.ip;
  const hits = (loginHits.get(ip) || []).filter((t) => Date.now() - t < 15 * 60e3);
  if (hits.length >= 8) return res.status(429).send(admin.loginPage({ settings: db.getSettings(), error: "יותר מדי ניסיונות. נסי שוב בעוד רבע שעה." }));
  const a = Buffer.from(String(req.body.password || ""));
  const b = Buffer.from(ADMIN_PASSWORD);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    loginHits.set(ip, [...hits, Date.now()]);
    return res.status(401).send(admin.loginPage({ settings: db.getSettings(), error: "סיסמה שגויה" }));
  }
  const token = sign(`admin:${Date.now()}`);
  res.setHeader("Set-Cookie", `sid=${encodeURIComponent(token)}; HttpOnly; Path=/; Max-Age=${30 * 86400}; SameSite=Lax${req.secure ? "; Secure" : ""}`);
  res.redirect("/admin");
});
app.post("/admin/logout", (req, res) => {
  res.setHeader("Set-Cookie", "sid=; HttpOnly; Path=/; Max-Age=0; SameSite=Lax");
  res.redirect("/admin/login");
});

app.use("/admin", requireAdmin);

app.get("/admin", (req, res) => {
  const orders = db.listOrders();
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const month = orders.filter((o) => o.status !== "cancelled" && new Date(o.createdAt) >= monthStart);
  const stats = {
    products: db.listProducts().length,
    openOrders: orders.filter((o) => ["new", "paid", "ordered"].includes(o.status)).length,
    monthRevenue: month.reduce((s, o) => s + o.total, 0),
    monthProfit: month.reduce((s, o) => s + (o.total - (o.costTotal || 0)), 0),
  };
  const rec = buildRecommendations();
  const ideas = rec.groups.flatMap((g) => g.items);
  res.send(admin.dashboardPage({ ...ctx(), stats, recentOrders: orders.slice(0, 6), ideas }));
});

app.get("/admin/import", (req, res) => res.send(admin.editorPage({ ...ctx(), url: req.query.url })));

app.post("/admin/api/scrape", async (req, res) => {
  const url = String(req.body.url || "").trim();
  let scraped;
  try {
    scraped = await scrapeProduct(url);
  } catch (e) {
    const msg = /fetch failed|abort/i.test(e.message) ? "האתר לא ענה או חסם את הגישה" : e.message;
    return res.status(400).json({ error: `לא הצלחתי לשאוב את הלינק (${msg})`, manual: true, sourceUrl: url });
  }
  const settings = db.getSettings();
  let copy = templateCopy(scraped, settings);
  let aiUsed = false;
  let aiError = null;
  if (aiEnabled() && scraped.title) {
    try {
      copy = { ...copy, ...(await writeProductCopy(scraped, settings)), needsTranslation: false };
      aiUsed = true;
    } catch (e) {
      aiError = e.message;
    }
  }
  const currency = scraped.costCurrency && FX[scraped.costCurrency] ? scraped.costCurrency : "USD";
  const { price, compareAt } = suggestPrice(scraped.costPrice, settings, FX[currency]);
  res.json({ ...scraped, ...copy, costCurrency: currency, price, compareAt, aiUsed, aiError, variants: scraped.variants });
});

app.post("/admin/api/ai-copy", async (req, res) => {
  if (!aiEnabled()) return res.status(400).json({ error: "AI לא מוגדר" });
  try {
    res.json(await writeProductCopy(req.body, db.getSettings()));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

async function normalizeProductInput(body, existing) {
  const settings = db.getSettings();
  const num = (v) => (v === "" || v == null ? null : Number(v));
  let images = (Array.isArray(body.images) ? body.images : []).map(String).filter((u) => /^(https?:\/\/|\/uploads\/)/.test(u)).slice(0, 12);
  if (body.localImages) {
    images = await Promise.all(
      images.map(async (u) => {
        if (u.startsWith("/uploads/")) return u;
        try {
          return await downloadImage(u, UPLOADS, fs, path);
        } catch {
          return u; // אם ההורדה נכשלה, משאירים את הקישור המקורי
        }
      })
    );
  }
  const costPrice = num(body.costPrice);
  const shippingCost = num(body.shippingCost) || 0;
  const costCurrency = FX[body.costCurrency] ? body.costCurrency : "USD";
  const costIls = costPrice ? Math.round((costPrice + shippingCost) * FX[costCurrency] * 100) / 100 : null;
  const price = num(body.price);
  if (!price || price <= 0) throw new Error("חסר מחיר");
  if (!String(body.title || "").trim()) throw new Error("חסרה כותרת");
  return {
    title: String(body.title).trim().slice(0, 120),
    subtitle: String(body.subtitle || "").trim().slice(0, 200),
    description: String(body.description || "").slice(0, 5000),
    bullets: (body.bullets || []).map(String).map((s) => s.trim()).filter(Boolean).slice(0, 10),
    faq: (body.faq?.length ? body.faq : existing?.faq || defaultFaq(settings)).filter((f) => f.q && f.a).slice(0, 8),
    variants: (body.variants || []).filter((v) => v.name && v.values?.length).slice(0, 4),
    images,
    price,
    compareAt: num(body.compareAt),
    costPrice,
    shippingCost,
    costCurrency,
    costIls,
    category: CATEGORIES[body.category] ? body.category : "other",
    featured: Boolean(body.featured),
    active: body.active !== false,
    sourceUrl: String(body.sourceUrl || "").slice(0, 1000),
    source: body.source || existing?.source || "",
  };
}

app.post("/admin/api/products", async (req, res) => {
  try {
    const p = db.createProduct(await normalizeProductInput(req.body));
    res.json({ ok: true, product: p, url: `/p/${p.slug}` });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.put("/admin/api/products/:id", async (req, res) => {
  const existing = db.getProduct(req.params.id);
  if (!existing) return res.status(404).json({ error: "לא נמצא" });
  try {
    const p = db.updateProduct(existing.id, await normalizeProductInput(req.body, existing));
    res.json({ ok: true, product: p, url: `/p/${p.slug}` });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.get("/admin/products", (req, res) => res.send(admin.productsPage({ ...ctx(), products: db.listProducts({ includeHidden: true }), soldMap: soldMap() })));

app.get("/admin/products/:id", (req, res) => {
  const product = db.getProduct(req.params.id);
  if (!product) return res.redirect("/admin/products");
  res.send(admin.editorPage({ ...ctx(), product }));
});

app.post("/admin/products/:id/delete", (req, res) => {
  db.deleteProduct(req.params.id);
  res.redirect("/admin/products");
});

app.get("/admin/orders", (req, res) => res.send(admin.ordersPage({ ...ctx(), orders: db.listOrders() })));

app.get("/admin/orders/:id", (req, res) => {
  const order = db.getOrder(req.params.id);
  if (!order) return res.redirect("/admin/orders");
  const products = Object.fromEntries(order.items.map((it) => [it.productId, db.getProduct(it.productId)]));
  res.send(admin.orderPage({ ...ctx(), order, products }));
});

app.post("/admin/orders/:id", (req, res) => {
  const { status, supplierOrder, tracking, internalNotes } = req.body;
  db.updateOrder(req.params.id, {
    ...(admin.STATUS_KEYS.includes(status) ? { status } : {}),
    supplierOrder: String(supplierOrder || "").slice(0, 100),
    tracking: String(tracking || "").slice(0, 100),
    internalNotes: String(internalNotes || "").slice(0, 2000),
  });
  res.redirect(`/admin/orders/${req.params.id}`);
});

app.get("/admin/ideas", async (req, res) => {
  const rec = buildRecommendations();
  let ai = null;
  let aiError = null;
  if (req.query.ai && aiEnabled()) {
    try {
      ai = await suggestProducts(storeSnapshot());
      ai.ideas = ai.ideas.map((i) => ({ ...i, links: searchLinks(i.en) }));
    } catch (e) {
      aiError = `ניתוח ה-AI נכשל: ${e.message}`;
    }
  }
  res.send(admin.ideasPage({ ...ctx(), rec, ai, aiError }));
});

app.get("/admin/settings", (req, res) => res.send(admin.settingsPage({ ...ctx(), saved: req.query.saved })));
app.post("/admin/settings", (req, res) => {
  const allowed = Object.keys(db.getSettings());
  const patch = {};
  for (const k of allowed) {
    if (k in req.body) {
      const v = String(req.body[k]).slice(0, 1000);
      patch[k] = ["priceMultiplier", "compareAtMultiplier", "roundTo"].includes(k) ? Number(v) || 0 : v;
    }
  }
  db.updateSettings(patch);
  res.redirect("/admin/settings?saved=1");
});

app.use((req, res) => res.status(404).send(store.notFoundPage({ settings: storeSettings() })));

app.listen(PORT, () => {
  console.log(`✿ החנות רצה: http://localhost:${PORT}`);
  console.log(`✿ סטודיו ניהול: http://localhost:${PORT}/admin`);
  console.log(aiEnabled() ? "✿ AI פעיל" : "✿ AI כבוי (אפשר להוסיף ANTHROPIC_API_KEY)");
  console.log(pay.activeProvider() ? `✿ תשלומים: ${pay.activeProvider()}` : "✿ תשלומים כבויים (הזמנות נשמרות ללא תשלום אונליין)");
});
