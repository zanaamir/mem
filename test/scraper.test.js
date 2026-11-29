// בדיקות לשואב — רצות בלי רשת, על דפי HTML לדוגמה
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseHtml, finalize } from "../lib/scraper.js";
import { templateCopy, suggestPrice } from "../lib/copy.js";
import { classify } from "../lib/catalog.js";

const run = (html, url) => finalize(parseHtml(html, url), url, url);

test("JSON-LD product page", () => {
  const html = `<html><head><title>x</title><script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org", "@graph": [{ "@type": "Product", name: "Dainty Gold Hoop Earrings", description: "14k plated", image: ["/a.jpg", "https://cdn.x.com/b.jpg"], offers: { "@type": "Offer", price: "12.50", priceCurrency: "USD" } }],
  })}</script></head><body></body></html>`;
  const r = run(html, "https://shop.example.com/p/1");
  assert.equal(r.title, "Dainty Gold Hoop Earrings");
  assert.equal(r.costPrice, 12.5);
  assert.equal(r.costCurrency, "USD");
  assert.deepEqual(r.images, ["https://shop.example.com/a.jpg", "https://cdn.x.com/b.jpg"]);
  assert.ok(r.ok);
  assert.equal(classify(r), "jewelry");
});

test("AliExpress inline data + resize suffix stripped", () => {
  const html = `<html><head><meta property="og:title" content="Satin Scrunchies Set - AliExpress 200000"></head><body><script>window.runParams={"subject":"Satin Hair Scrunchies 6pcs","imagePathList":["https://ae01.alicdn.com/kf/S1.jpg_220x220q75.jpg_.webp","https://ae01.alicdn.com/kf/S2.jpg"],"formatedActivityPrice":"US $3.21","currencyCode":"USD"}</script></body></html>`;
  const r = run(html, "https://www.aliexpress.com/item/1005.html");
  assert.equal(r.title, "Satin Hair Scrunchies 6pcs");
  assert.equal(r.costPrice, 3.21);
  assert.equal(r.images[0], "https://ae01.alicdn.com/kf/S1.jpg");
  assert.equal(r.source, "AliExpress");
  assert.equal(classify(r), "hair");
});

test("blocked / captcha page is flagged", () => {
  const r = run(`<html><head><title>Just a moment...</title></head></html>`, "https://www.temu.com/x.html");
  assert.equal(r.ok, false);
  assert.ok(r.warning);
});

test("pricing rounds to x9 and compare-at is higher", () => {
  const s = { priceMultiplier: 2.5, compareAtMultiplier: 1.4, roundTo: 9 };
  const { price, compareAt } = suggestPrice(10, s, 3.7); // 37₪ cost
  assert.equal(price % 10, 9);
  assert.ok(price >= 92);
  assert.ok(compareAt > price);
});

test("template copy is Hebrew and flags translation", () => {
  const c = templateCopy({ title: "Rose Quartz Gua Sha Facial Roller", description: "", bullets: [] }, { shippingTime: "7–14", returnsText: "x", freeShippingText: "y" });
  assert.equal(c.category, "beauty");
  assert.ok(c.needsTranslation);
  assert.ok(c.bullets.length >= 4);
});
