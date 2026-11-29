// תשלומים: עמוד תשלום מאובטח (מתארח אצל חברת הסליקה) שמציג Apple Pay, Google Pay וכרטיס אשראי.
// לא נוגעים בפרטי אשראי בכלל — הלקוחה משלמת אצל הסולק, והסולק מודיע לנו שהתשלום עבר.
//
// ספקים נתמכים (בוחרים לפי משתני סביבה):
//   Stripe — STRIPE_SECRET_KEY + STRIPE_WEBHOOK_SECRET
//   Grow (משולם) — GROW_PAGE_CODE + GROW_USER_ID (+ GROW_API_KEY, GROW_SANDBOX=1 לבדיקות)
import crypto from "node:crypto";

const env = process.env;

export function activeProvider() {
  if (env.PAYMENT_PROVIDER) return env.PAYMENT_PROVIDER; // לבחירה מפורשת אם שניהם מוגדרים
  if (env.STRIPE_SECRET_KEY) return "stripe";
  if (env.GROW_PAGE_CODE && env.GROW_USER_ID) return "grow";
  return null;
}

// מפתח סודי לכל הזמנה — נכנס לכתובת ההתראה כדי שאף אחד לא יוכל לזייף "שולם"
const secret = () => env.SESSION_SECRET || env.STRIPE_WEBHOOK_SECRET || env.GROW_PAGE_CODE || "";
export const orderKey = (orderId) => crypto.createHmac("sha256", "pay:" + secret()).update(orderId).digest("hex").slice(0, 32);

const safeEq = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

// ---------------- Stripe ----------------
function formEncode(obj, prefix = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === "object") formEncode(v, key, out);
    else out.append(key, String(v));
  }
  return out;
}

async function stripeApi(method, path, body) {
  const res = await fetch(`${env.STRIPE_API_BASE || "https://api.stripe.com/v1"}${path}`, {
    method,
    headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, "content-type": "application/x-www-form-urlencoded" },
    body: body ? formEncode(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `Stripe ${res.status}`);
  return data;
}

async function stripeCreate(order, baseUrl) {
  const abs = (src) => (src && /^https:\/\//.test(src) ? src : src && baseUrl.startsWith("https") ? baseUrl + src : undefined);
  const session = await stripeApi("POST", "/checkout/sessions", {
    mode: "payment",
    client_reference_id: order.id,
    metadata: { order_id: order.id, order_number: order.number },
    customer_email: order.customer.email || undefined,
    success_url: `${baseUrl}/thank-you/${order.id}?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${baseUrl}/thank-you/${order.id}?cancelled=1`,
    line_items: Object.fromEntries(
      order.items.map((it, i) => [
        i,
        {
          quantity: it.qty,
          price_data: {
            currency: "ils",
            unit_amount: Math.round(it.price * 100),
            product_data: { name: it.title + (it.variant ? ` (${it.variant})` : ""), images: abs(it.image) ? { 0: abs(it.image) } : undefined },
          },
        },
      ])
    ),
  });
  return { url: session.url, ref: session.id };
}

// בדיקה עצמאית מול Stripe (גם בלי webhook) — כשהלקוחה חוזרת לעמוד התודה
async function stripeCheck(order) {
  if (!order.payment?.ref) return null;
  const s = await stripeApi("GET", `/checkout/sessions/${encodeURIComponent(order.payment.ref)}`);
  if (s.payment_status === "paid" && s.metadata?.order_id === order.id) return { paid: true, amount: s.amount_total / 100 };
  return { paid: false };
}

export function verifyStripeSignature(rawBody, header, whsec = env.STRIPE_WEBHOOK_SECRET, now = Date.now()) {
  if (!whsec || !header) return false;
  const parts = Object.fromEntries(String(header).split(",").map((p) => p.split("=")));
  const t = Number(parts.t);
  if (!t || Math.abs(now / 1000 - t) > 300) return false;
  const expected = crypto.createHmac("sha256", whsec).update(`${t}.${rawBody}`).digest("hex");
  return String(header)
    .split(",")
    .filter((p) => p.startsWith("v1="))
    .some((p) => safeEq(p.slice(3), expected));
}

// ---------------- Grow (משולם) ----------------
// ⚠️ נכתב לפי ה-API הציבורי של Grow/משולם ("Light API"). חובה לבדוק בסביבת Sandbox לפני עלייה לאוויר.
const growBase = () =>
  env.GROW_API_BASE ||
  (env.GROW_SANDBOX === "1" ? "https://sandbox.meshulam.co.il/api/light/server/1.0" : "https://secure.meshulam.co.il/api/light/server/1.0");

async function growApi(action, fields) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) if (v !== undefined && v !== null && v !== "") fd.append(k, String(v));
  const res = await fetch(`${growBase()}/${action}`, { method: "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  if (data.status !== 1) throw new Error(data.err?.message || data.err || `Grow ${res.status}`);
  return data.data;
}

async function growCreate(order, baseUrl) {
  const data = await growApi("createPaymentProcess", {
    pageCode: env.GROW_PAGE_CODE,
    userId: env.GROW_USER_ID,
    apiKey: env.GROW_API_KEY,
    sum: order.total,
    description: `הזמנה #${order.number}`,
    successUrl: `${baseUrl}/thank-you/${order.id}?paid=1`,
    cancelUrl: `${baseUrl}/thank-you/${order.id}?cancelled=1`,
    notifyUrl: `${baseUrl}/api/payments/grow/${order.id}/${orderKey(order.id)}`,
    "pageField[fullName]": order.customer.name,
    "pageField[phone]": order.customer.phone.replace(/\D/g, ""),
    "pageField[email]": order.customer.email,
    cField1: order.id,
  });
  return { url: data.url, ref: data.processId };
}

// אישור עסקה — Grow מבקשים לאשר כל עסקה שקיבלנו עליה התראה
export async function growApprove(body) {
  const d = body.data || {};
  try {
    await growApi("approveTransaction", {
      pageCode: env.GROW_PAGE_CODE,
      userId: env.GROW_USER_ID,
      apiKey: env.GROW_API_KEY,
      transactionId: d.transactionId,
      transactionToken: d.transactionToken,
      transactionTypeId: d.transactionTypeId,
      paymentType: d.paymentType,
      sum: d.sum,
      firstPaymentSum: d.firstPaymentSum,
      periodicalPaymentSum: d.periodicalPaymentSum,
      paymentsNum: d.paymentsNum,
      allPaymentsNum: d.allPaymentsNum,
      paymentDate: d.paymentDate,
      asmachta: d.asmachta,
      description: d.description,
      fullName: d.fullName,
      payerPhone: d.payerPhone,
      payerEmail: d.payerEmail,
      cardSuffix: d.cardSuffix,
      cardType: d.cardType,
      cardTypeCode: d.cardTypeCode,
      cardBrand: d.cardBrand,
      cardBrandCode: d.cardBrandCode,
      cardExp: d.cardExp,
      processId: d.processId,
      processToken: d.processToken,
    });
  } catch (e) {
    console.warn("Grow approveTransaction failed:", e.message);
  }
}

// ---------------- ממשק אחיד ----------------
export async function createPayment(order, baseUrl) {
  const p = activeProvider();
  if (p === "stripe") return { provider: p, ...(await stripeCreate(order, baseUrl)) };
  if (p === "grow") return { provider: p, ...(await growCreate(order, baseUrl)) };
  throw new Error("לא הוגדר ספק תשלום");
}

export async function checkPayment(order) {
  if (order.payment?.provider === "stripe" && env.STRIPE_SECRET_KEY) return stripeCheck(order);
  return null; // ב-Grow מסתמכים על ההתראה מהשרת שלהם
}
