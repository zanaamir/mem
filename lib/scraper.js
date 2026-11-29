// "השואב": מקבל לינק למוצר (AliExpress, Temu, Amazon, Shopify, כל אתר עם מטא-דאטה)
// ומחלץ ממנו כותרת, תמונות, תיאור ומחיר ספק.
import * as cheerio from "cheerio";
import dns from "node:dns/promises";
import net from "node:net";

const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36";

// הגנה בסיסית: לא שואבים כתובות פנימיות של השרת
async function assertPublicUrl(raw) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    throw new Error("הלינק לא תקין");
  }
  if (!["http:", "https:"].includes(u.protocol)) throw new Error("רק לינקים מסוג http/https");
  const host = u.hostname;
  const addrs = net.isIP(host) ? [{ address: host }] : await dns.lookup(host, { all: true }).catch(() => []);
  // אם אין תשובת DNS (למשל מאחורי פרוקסי) — ממשיכים; הבקשה עצמה תיכשל אם האתר לא קיים
  for (const { address } of addrs) {
    if (
      /^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(address) ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(address) ||
      address === "::1" ||
      /^f[cd]/i.test(address) ||
      /^fe80/i.test(address)
    ) {
      throw new Error("כתובת לא מורשית");
    }
  }
  return u;
}

async function fetchText(url, accept = "text/html,application/xhtml+xml") {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15000);
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: {
        "user-agent": UA,
        accept,
        "accept-language": "he-IL,he;q=0.9,en-US;q=0.8,en;q=0.7",
      },
    });
    if (!res.ok) throw new Error(`האתר החזיר שגיאה ${res.status}`);
    return { text: await res.text(), finalUrl: res.url };
  } finally {
    clearTimeout(t);
  }
}

const clean = (s) =>
  String(s || "")
    .replace(/\s+/g, " ")
    .trim();

function absolutize(src, base) {
  if (!src) return null;
  src = String(src).trim();
  if (src.startsWith("//")) src = "https:" + src;
  try {
    return new URL(src, base).href;
  } catch {
    return null;
  }
}

function parsePrice(v) {
  if (v == null) return null;
  const m = String(v).replace(/,/g, "").match(/\d+(\.\d+)?/);
  return m ? parseFloat(m[0]) : null;
}

// מחלץ אובייקט Product מתוך JSON-LD (הסטנדרט שרוב החנויות משתמשות בו)
function fromJsonLd($) {
  const out = {};
  $('script[type="application/ld+json"]').each((_, el) => {
    let data;
    try {
      data = JSON.parse($(el).contents().text());
    } catch {
      return;
    }
    const stack = Array.isArray(data) ? [...data] : [data];
    while (stack.length) {
      const node = stack.shift();
      if (!node || typeof node !== "object") continue;
      if (node["@graph"]) stack.push(...node["@graph"]);
      const type = [].concat(node["@type"] || []);
      if (type.includes("Product") || type.includes("ProductGroup")) {
        out.title ||= clean(node.name);
        out.description ||= clean(node.description);
        out.brand ||= clean(node.brand?.name || node.brand);
        const imgs = [].concat(node.image || []).map((i) => (typeof i === "string" ? i : i?.url));
        out.images = [...(out.images || []), ...imgs.filter(Boolean)];
        const offers = [].concat(node.offers || []);
        for (const o of offers) {
          const p = parsePrice(o.price ?? o.lowPrice ?? o.priceSpecification?.price);
          if (p && !out.price) {
            out.price = p;
            out.priceCurrency = o.priceCurrency;
          }
        }
        if (node.category) out.category = clean(node.category);
      }
    }
  });
  return out;
}

function fromMeta($) {
  const m = (sel) => $(sel).attr("content");
  return {
    title: clean(m('meta[property="og:title"]') || m('meta[name="twitter:title"]') || $("title").text()),
    description: clean(m('meta[property="og:description"]') || m('meta[name="description"]')),
    images: [m('meta[property="og:image"]'), m('meta[property="og:image:secure_url"]'), m('meta[name="twitter:image"]')].filter(Boolean),
    price: parsePrice(m('meta[property="product:price:amount"]') || m('meta[property="og:price:amount"]') || m('meta[itemprop="price"]') || $('[itemprop="price"]').first().attr("content")),
    priceCurrency: m('meta[property="product:price:currency"]') || m('meta[property="og:price:currency"]'),
  };
}

// AliExpress שומר את נתוני המוצר בתוך סקריפט — ננסה לחלץ משם
function fromAliExpress(html) {
  const out = { images: [] };
  const imgList = html.match(/"imagePathList"\s*:\s*\[([^\]]+)\]/);
  if (imgList) {
    out.images = [...imgList[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  }
  const title = html.match(/"subject"\s*:\s*"([^"]{5,300})"/);
  if (title) out.title = JSON.parse(`"${title[1]}"`);
  const price =
    html.match(/"formatedActivityPrice"\s*:\s*"([^"]+)"/) ||
    html.match(/"formatedPrice"\s*:\s*"([^"]+)"/) ||
    html.match(/"minPrice"\s*:\s*"?([\d.]+)/);
  if (price) out.price = parsePrice(price[1]);
  const cur = html.match(/"currencyCode"\s*:\s*"([A-Z]{3})"/);
  if (cur) out.priceCurrency = cur[1];
  return out;
}

function fromAmazon($, base) {
  const out = { images: [] };
  out.title = clean($("#productTitle").text());
  const bullets = $("#feature-bullets li span")
    .map((_, el) => clean($(el).text()))
    .get()
    .filter((t) => t && t.length < 400);
  if (bullets.length) out.bullets = bullets.slice(0, 6);
  const dyn = $("#landingImage").attr("data-a-dynamic-image");
  if (dyn) {
    try {
      out.images = Object.keys(JSON.parse(dyn));
    } catch {}
  }
  const hi = [...$.html().matchAll(/"hiRes"\s*:\s*"(https:[^"]+)"/g)].map((m) => m[1]);
  out.images.push(...hi);
  out.price = parsePrice($(".a-price .a-offscreen").first().text());
  return out;
}

// חנויות Shopify חושפות JSON מלא לכל מוצר בכתובת /products/handle.json
async function tryShopify(u) {
  if (!/\/products\/[^/?#]+/.test(u.pathname)) return null;
  const jsonUrl = `${u.origin}${u.pathname.replace(/\/$/, "").replace(/\.json$/, "")}.json`;
  try {
    const { text } = await fetchText(jsonUrl, "application/json");
    const { product } = JSON.parse(text);
    if (!product) return null;
    const $ = cheerio.load(product.body_html || "");
    return {
      title: product.title,
      description: clean($.text()),
      images: (product.images || []).map((i) => i.src),
      price: parsePrice(product.variants?.[0]?.price),
      brand: product.vendor,
      category: product.product_type,
      tags: Array.isArray(product.tags) ? product.tags : String(product.tags || "").split(",").map(clean).filter(Boolean),
      variants: (product.options || [])
        .filter((o) => o.name && o.values?.length > 1)
        .map((o) => ({ name: o.name, values: o.values })),
    };
  } catch {
    return null;
  }
}

function fallbackImages($, base) {
  const imgs = [];
  $("img").each((_, el) => {
    const src = $(el).attr("data-src") || $(el).attr("data-old-hires") || $(el).attr("src");
    const w = parseInt($(el).attr("width") || "0", 10);
    if (src && !/sprite|logo|icon|avatar|pixel|\.svg/i.test(src) && (w === 0 || w >= 200)) imgs.push(src);
  });
  return imgs.slice(0, 12);
}

function fallbackBullets($) {
  return $("ul li")
    .map((_, el) => clean($(el).text()))
    .get()
    .filter((t) => t.length > 15 && t.length < 200)
    .slice(0, 6);
}

function normalizeImages(list, base) {
  const seen = new Set();
  const out = [];
  for (const raw of list || []) {
    let abs = absolutize(raw, base);
    if (!abs) continue;
    // AliExpress מוסיף סיומות של תמונה מוקטנת — מסירים כדי לקבל איכות מלאה
    abs = abs.replace(/_\d+x\d+(q\d+)?\.(jpg|jpeg|png|webp)(_\.webp)?$/i, "").replace(/\._[A-Z]{2}[^.]*_\./, ".");
    const key = abs.split("?")[0];
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(abs);
  }
  return out.slice(0, 10);
}

export function detectSource(url) {
  const h = new URL(url).hostname;
  if (/aliexpress/.test(h)) return "AliExpress";
  if (/temu/.test(h)) return "Temu";
  if (/amazon/.test(h)) return "Amazon";
  if (/shein/.test(h)) return "SHEIN";
  if (/etsy/.test(h)) return "Etsy";
  if (/cjdropshipping/.test(h)) return "CJ Dropshipping";
  if (/alibaba/.test(h)) return "Alibaba";
  return h.replace(/^www\./, "");
}

// מחלץ נתוני מוצר מתוך HTML גולמי (מופרד כדי שאפשר יהיה לבדוק בלי רשת)
export function parseHtml(html, url) {
  const host = new URL(url).hostname;
  const $ = cheerio.load(html);
  const parts = [fromJsonLd($), fromMeta($)];
  if (/aliexpress/.test(host)) parts.unshift(fromAliExpress(html));
  if (/amazon/.test(host)) parts.unshift(fromAmazon($, url));
  let result = {};
  for (const p of parts) result = mergeParsed(result, p);
  if (!result.images?.length) result.images = fallbackImages($, url);
  if (!result.bullets?.length) result.bullets = fallbackBullets($);
  return result;
}

function mergeParsed(into, p) {
  const out = { ...into };
  for (const [k, v] of Object.entries(p)) {
    if (k === "images") out.images = [...(out.images || []), ...(v || [])];
    else if (v && (Array.isArray(v) ? v.length : true) && !(out[k] && (!Array.isArray(out[k]) || out[k].length))) out[k] = v;
  }
  return out;
}

export async function scrapeProduct(rawUrl) {
  const u = await assertPublicUrl(rawUrl);

  const shopify = await tryShopify(u);
  let result = shopify || {};
  let finalUrl = u.href;

  if (!shopify || !shopify.images?.length) {
    const { text: html, finalUrl: fu } = await fetchText(u.href);
    finalUrl = fu;
    result = mergeParsed(result, parseHtml(html, finalUrl));
  }

  return finalize(result, finalUrl, u.href);
}

export function finalize(result, finalUrl, sourceUrl) {
  result.images = normalizeImages(result.images, finalUrl);
  result.title = clean(result.title).replace(/\s*[-|–]\s*(AliExpress|Amazon\.com|Temu).*$/i, "");
  result.description = clean(result.description).slice(0, 2000);

  const blocked = !result.title || /captcha|robot|access denied|just a moment/i.test(result.title);
  return {
    sourceUrl,
    source: detectSource(sourceUrl),
    ok: !blocked && result.images.length > 0,
    warning: blocked
      ? "האתר חסם את השאיבה האוטומטית (קורה לפעמים באליאקספרס/טמו). אפשר להשלים ידנית את הכותרת ולהדביק לינקים לתמונות."
      : !result.images.length
        ? "לא נמצאו תמונות — אפשר להדביק לינקים לתמונות ידנית."
        : null,
    title: blocked ? "" : result.title,
    description: result.description || "",
    bullets: result.bullets || [],
    images: result.images,
    costPrice: result.price || null,
    costCurrency: result.priceCurrency || null,
    brand: result.brand || "",
    sourceCategory: result.category || "",
    tags: result.tags || [],
    variants: result.variants || [],
  };
}

// הורדת תמונות לשרת שלנו כדי שהעמוד לא ייפול אם הספק ישנה את הקישורים
export async function downloadImage(url, destDir, fs, path) {
  await assertPublicUrl(url);
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 20000);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { "user-agent": UA, referer: new URL(url).origin } });
    if (!res.ok) throw new Error(String(res.status));
    const type = res.headers.get("content-type") || "";
    if (!type.startsWith("image/")) throw new Error("not image");
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > 8 * 1024 * 1024) throw new Error("too big");
    const ext = (type.split("/")[1] || "jpg").replace("jpeg", "jpg").replace(/[^a-z]/g, "");
    const name = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    fs.writeFileSync(path.join(destDir, name), buf);
    return `/uploads/${name}`;
  } finally {
    clearTimeout(t);
  }
}
