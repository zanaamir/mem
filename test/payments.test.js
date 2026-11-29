// בדיקות תשלום מקצה לקצה מול "סולק" מדומה — בלי רשת ובלי כסף אמיתי
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { verifyStripeSignature } from "../lib/payments.js";

const WHSEC = "whsec_test123";
const sign = (body, t = Math.floor(Date.now() / 1000)) => `t=${t},v1=${crypto.createHmac("sha256", WHSEC).update(`${t}.${body}`).digest("hex")}`;

test("Stripe signature: valid, tampered, expired", () => {
  const body = '{"a":1}';
  assert.ok(verifyStripeSignature(body, sign(body), WHSEC));
  assert.ok(!verifyStripeSignature('{"a":2}', sign(body), WHSEC));
  assert.ok(!verifyStripeSignature(body, sign(body, Math.floor(Date.now() / 1000) - 1000), WHSEC));
  assert.ok(!verifyStripeSignature(body, undefined, WHSEC));
});

// ---- סולק מדומה ----
const sessions = {};
let lastGrow = null;
const mock = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    res.setHeader("content-type", "application/json");
    if (req.url === "/v1/checkout/sessions" && req.method === "POST") {
      const p = new URLSearchParams(body);
      const id = "cs_test_" + Object.keys(sessions).length;
      sessions[id] = { id, url: `https://pay.example/${id}`, payment_status: "unpaid", amount_total: Number(p.get("line_items[0][price_data][unit_amount]")) * Number(p.get("line_items[0][quantity]")), metadata: { order_id: p.get("metadata[order_id]") }, currency: p.get("line_items[0][price_data][currency]") };
      return res.end(JSON.stringify(sessions[id]));
    }
    const m = req.url.match(/^\/v1\/checkout\/sessions\/(.+)$/);
    if (m) return res.end(JSON.stringify(sessions[decodeURIComponent(m[1])]));
    if (req.url.startsWith("/grow/createPaymentProcess")) {
      lastGrow = body;
      return res.end(JSON.stringify({ status: 1, data: { url: "https://grow.example/pay", processId: "777", processToken: "tok" } }));
    }
    if (req.url.startsWith("/grow/approveTransaction")) return res.end(JSON.stringify({ status: 1, data: {} }));
    res.statusCode = 404;
    res.end("{}");
  });
});

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pay-"));
const servers = [];
function startApp(port, extraEnv) {
  const dir = path.join(tmp, String(port));
  const p = spawn(process.execPath, ["server.js"], {
    env: { ...process.env, PORT: port, DATA_DIR: dir, UPLOADS_DIR: dir + "/up", ADMIN_PASSWORD: "pw", SESSION_SECRET: "s3cret", PUBLIC_URL: `http://localhost:${port}`, ...extraEnv },
    stdio: "ignore",
  });
  servers.push(p);
  return new Promise((r) => setTimeout(r, 900));
}
async function login(port) {
  const r = await fetch(`http://localhost:${port}/admin/login`, { method: "POST", body: new URLSearchParams({ password: "pw" }), redirect: "manual" });
  return r.headers.get("set-cookie").split(";")[0];
}
async function newOrder(port) {
  const cookie = await login(port);
  const prod = await (await fetch(`http://localhost:${port}/admin/api/products`, { method: "POST", headers: { cookie, "content-type": "application/json" }, body: JSON.stringify({ title: "עגילים", images: ["https://img.example/a.jpg"], price: 89, category: "jewelry" }) })).json();
  const r = await fetch(`http://localhost:${port}/api/orders`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items: [{ id: prod.product.id, qty: 2 }], customer: { name: "דנה לוי", phone: "050-1234567", city: "תל אביב", street: "הרצל 1" } }) });
  return r.json();
}
const orderIdFromDb = (port) => JSON.parse(fs.readFileSync(path.join(tmp, String(port), "db.json"))).orders[0];

before(async () => {
  await new Promise((r) => mock.listen(4599, r));
  await startApp(4601, { STRIPE_SECRET_KEY: "sk_test_x", STRIPE_WEBHOOK_SECRET: WHSEC, STRIPE_API_BASE: "http://localhost:4599/v1" });
  await startApp(4602, { GROW_PAGE_CODE: "pc", GROW_USER_ID: "uid", GROW_API_BASE: "http://localhost:4599/grow" });
});
after(() => {
  servers.forEach((p) => p.kill());
  mock.close();
});

test("Stripe: order → hosted checkout → webhook marks paid", async () => {
  const res = await newOrder(4601);
  assert.match(res.redirect, /^https:\/\/pay\.example\/cs_test_/);
  let order = orderIdFromDb(4601);
  assert.equal(order.payment.status, "pending");
  const s = sessions[order.payment.ref];
  assert.equal(s.currency, "ils");
  assert.equal(s.amount_total, 17800); // 2 × ₪89, באגורות

  // חתימה מזויפת נדחית
  const evt = JSON.stringify({ type: "checkout.session.completed", data: { object: { ...s, payment_status: "paid" } } });
  const bad = await fetch("http://localhost:4601/api/payments/stripe/webhook", { method: "POST", body: evt, headers: { "stripe-signature": "t=1,v1=00" } });
  assert.equal(bad.status, 400);
  assert.equal(orderIdFromDb(4601).payment.status, "pending");

  const ok = await fetch("http://localhost:4601/api/payments/stripe/webhook", { method: "POST", body: evt, headers: { "stripe-signature": sign(evt), "content-type": "application/json" } });
  assert.equal(ok.status, 200);
  order = orderIdFromDb(4601);
  assert.equal(order.payment.status, "paid");
  assert.equal(order.status, "paid");
});

test("Stripe: return page confirms payment even without webhook", async () => {
  // הזמנה שנייה: מסמנים "שולם" אצל הסולק בלבד
  await newOrder(4601);
  const db = JSON.parse(fs.readFileSync(path.join(tmp, "4601", "db.json")));
  const o = db.orders.find((x) => x.payment?.status === "pending");
  sessions[o.payment.ref].payment_status = "paid";
  const html = await (await fetch(`http://localhost:4601/thank-you/${o.id}?session_id=${o.payment.ref}`)).text();
  assert.match(html, /התשלום התקבל/);
});

test("Grow: order → payment page → notify (with key) marks paid", async () => {
  const res = await newOrder(4602);
  assert.equal(res.redirect, "https://grow.example/pay");
  assert.match(lastGrow, /name="sum"\r\n\r\n178\r\n/);
  const order = orderIdFromDb(4602);
  const notifyUrl = lastGrow.match(/name="notifyUrl"\r\n\r\n(.+)\r\n/)[1];
  const form = new URLSearchParams({ status: "1", "data[sum]": "178", "data[statusCode]": "2", "data[transactionId]": "T1", "data[customFields][cField1]": order.id });

  const forged = await fetch(notifyUrl.replace(/\/[^/]+$/, "/wrongkey"), { method: "POST", body: form });
  assert.equal(forged.status, 403);
  assert.equal(orderIdFromDb(4602).payment.status, "pending");

  const ok = await fetch(notifyUrl, { method: "POST", body: form });
  assert.equal(ok.status, 200);
  assert.equal(orderIdFromDb(4602).payment.status, "paid");
});

test("Grow: wrong amount is flagged, not marked paid", async () => {
  await newOrder(4602);
  const db = JSON.parse(fs.readFileSync(path.join(tmp, "4602", "db.json")));
  const o = db.orders.find((x) => x.payment?.status === "pending");
  const notifyUrl = lastGrow.match(/name="notifyUrl"\r\n\r\n(.+)\r\n/)[1];
  await fetch(notifyUrl, { method: "POST", body: new URLSearchParams({ status: "1", "data[sum]": "1", "data[statusCode]": "2" }) });
  const after = JSON.parse(fs.readFileSync(path.join(tmp, "4602", "db.json"))).orders.find((x) => x.id === o.id);
  assert.equal(after.payment.status, "mismatch");
  assert.equal(after.status, "new");
});
