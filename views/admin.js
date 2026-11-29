import { esc, html, money, FONTS } from "./html.js";
import { CATEGORIES } from "../lib/catalog.js";

const STATUS = {
  new: ["חדשה", "s-new"],
  paid: ["שולמה", "s-paid"],
  ordered: ["הוזמנה מהספק", "s-ordered"],
  shipped: ["נשלחה", "s-shipped"],
  delivered: ["נמסרה", "s-done"],
  cancelled: ["בוטלה", "s-cancel"],
};
export const STATUS_KEYS = Object.keys(STATUS);

function layout({ title, body, active = "", settings, aiOn }) {
  const nav = [
    ["/admin", "ראשי", "home"],
    ["/admin/import", "+ מוצר מלינק", "import"],
    ["/admin/products", "מוצרים", "products"],
    ["/admin/orders", "הזמנות", "orders"],
    ["/admin/ideas", "רעיונות למוצרים", "ideas"],
    ["/admin/settings", "הגדרות", "settings"],
  ];
  return html`<!doctype html>
<html lang="he" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(title)} · סטודיו ${esc(settings?.storeName || "")}</title>
${FONTS}
<link rel="stylesheet" href="/css/store.css">
<link rel="stylesheet" href="/css/admin.css">
</head><body class="admin">
<aside class="side">
  <a class="logo" href="/admin"><span class="logo-mark">✿</span>סטודיו</a>
  <nav>${nav.map(([href, label, key]) => `<a href="${href}" class="${active === key ? "on" : ""}${key === "import" ? " cta" : ""}">${label}</a>`)}</nav>
  <div class="side-foot">
    <a href="/" target="_blank">צפייה בחנות ↗</a>
    <span class="ai-pill ${aiOn ? "on" : ""}">${aiOn ? "AI פעיל" : "AI כבוי"}</span>
    <form method="post" action="/admin/logout"><button class="linkish">יציאה</button></form>
  </div>
</aside>
<main class="admin-main">${body}</main>
<script src="/js/admin.js"></script>
</body></html>`;
}

export function loginPage({ error, settings }) {
  return html`<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>כניסה לסטודיו</title>${FONTS}<link rel="stylesheet" href="/css/store.css"><link rel="stylesheet" href="/css/admin.css"></head>
<body class="login-body"><form method="post" action="/admin/login" class="login-card">
<div class="logo"><span class="logo-mark">✿</span>${esc(settings.storeName)}</div>
<p class="muted">כניסה לסטודיו הניהול</p>
<label>סיסמה<input type="password" name="password" autofocus required></label>
${error ? `<p class="form-error">${esc(error)}</p>` : ""}
<button class="btn btn-primary full">כניסה</button>
</form></body></html>`;
}

export function dashboardPage({ settings, aiOn, stats, recentOrders, ideas }) {
  const body = html`
  <h1>היי, בוקר טוב ✿</h1>
  <form class="quick-import" action="/admin/import" method="get">
    <label for="qi">הדביקי לינק למוצר (AliExpress, Temu, Amazon, Shopify...) וקבלי דף מוצר מוכן</label>
    <div class="qi-row"><input id="qi" name="url" type="url" placeholder="https://..." required><button class="btn btn-primary">להפוך לדף מוצר ←</button></div>
  </form>
  <div class="stats">
    <div class="stat"><span>מוצרים באתר</span><strong>${stats.products}</strong></div>
    <div class="stat"><span>הזמנות פתוחות</span><strong>${stats.openOrders}</strong></div>
    <div class="stat"><span>מכירות החודש</span><strong>${money(stats.monthRevenue, settings.currency)}</strong></div>
    <div class="stat"><span>רווח משוער החודש</span><strong>${money(stats.monthProfit, settings.currency)}</strong></div>
  </div>
  <div class="two-col">
    <section class="panel">
      <h2>הזמנות אחרונות</h2>
      ${recentOrders.length ? ordersTable(recentOrders, settings) : `<p class="muted">עדיין אין הזמנות. ברגע שתגיע הזמנה — היא תופיע כאן.</p>`}
    </section>
    <section class="panel">
      <h2>מה כדאי להעלות הבא?</h2>
      ${ideas.slice(0, 5).map((i) => `<div class="idea-mini"><span>${esc(i.he)}</span><a href="${esc(i.links.aliexpress)}" target="_blank" rel="noopener">לחפש ↗</a></div>`)}
      <a class="btn btn-ghost" href="/admin/ideas">לכל ההמלצות</a>
    </section>
  </div>`;
  return layout({ title: "ראשי", body, active: "home", settings, aiOn });
}

export function editorPage({ settings, aiOn, product, url }) {
  const isEdit = Boolean(product?.id);
  const body = html`
  <h1>${isEdit ? "עריכת מוצר" : "מוצר חדש מלינק"}</h1>
  ${isEdit ? "" : html`
  <form id="scrapeForm" class="quick-import">
    <label for="srcUrl">לינק למוצר אצל הספק</label>
    <div class="qi-row"><input id="srcUrl" type="url" required placeholder="https://www.aliexpress.com/item/..." value="${esc(url || "")}"><button class="btn btn-primary" id="scrapeBtn">לשאוב את המוצר</button></div>
    <p class="muted small">המערכת שואבת כותרת, תמונות, תיאור ומחיר ספק${aiOn ? ", ו-AI כותב לך דף מוצר שיווקי בעברית" : ""}. הכול ניתן לעריכה לפני פרסום.</p>
    <p id="scrapeStatus" class="status" hidden></p>
  </form>`}

  <form id="editor" class="editor" ${isEdit ? "" : "hidden"} data-mode="${isEdit ? "edit" : "new"}">
    <div class="editor-main">
      <section class="panel">
        <h2>תמונות <span class="muted small">(לחיצה = הסתרה/החזרה · גרירה = סידור · הראשונה היא התמונה הראשית)</span></h2>
        <div id="images" class="img-picker"></div>
        <div class="qi-row"><input id="addImg" type="url" placeholder="להוסיף לינק לתמונה"><button type="button" class="btn btn-ghost" id="addImgBtn">הוספה</button></div>
      </section>
      <section class="panel">
        <div class="panel-head">
          <h2>טקסטים</h2>
          ${aiOn ? `<button type="button" class="btn btn-ghost" id="aiBtn">✨ לכתוב מחדש עם AI</button>` : ""}
        </div>
        <label>כותרת<input name="title" required maxlength="120"></label>
        <label>משפט פתיחה (מתחת לכותרת)<input name="subtitle" maxlength="200"></label>
        <label>תיאור <span class="muted small">(שורה ריקה = פסקה חדשה)</span><textarea name="description" rows="7"></textarea></label>
        <label>יתרונות <span class="muted small">(שורה לכל יתרון)</span><textarea name="bullets" rows="5"></textarea></label>
        <label>שאלות נפוצות <span class="muted small">(שורת שאלה, ואחריה שורת תשובה)</span><textarea name="faq" rows="6"></textarea></label>
        <label>אפשרויות בחירה <span class="muted small">(למשל: צבע: ורוד, לבן, שחור — שורה לכל סוג)</span><textarea name="variants" rows="2"></textarea></label>
        <p id="translateHint" class="hint" hidden>הטקסט מהספק באנגלית — כדאי לתרגם ולנסח בעברית לפני פרסום${aiOn ? " (או ללחוץ על כפתור ה-AI)" : ""}.</p>
      </section>
    </div>
    <div class="editor-side">
      <section class="panel sticky">
        <h2>מחיר ורווח</h2>
        <div class="row2">
          <label>עלות אצל הספק<input name="costPrice" type="number" step="0.01" min="0"></label>
          <label>מטבע<select name="costCurrency">${["USD", "ILS", "EUR", "GBP", "CNY"].map((c) => `<option>${c}</option>`)}</select></label>
        </div>
        <label>משלוח מהספק (באותו מטבע)<input name="shippingCost" type="number" step="0.01" min="0" value="0"></label>
        <div class="row2">
          <label>מחיר באתר (${esc(settings.currency)})<input name="price" type="number" step="1" min="1" required></label>
          <label>מחיר "לפני הנחה"<input name="compareAt" type="number" step="1" min="0"></label>
        </div>
        <div id="profitBox" class="profit"></div>
        <button type="button" class="btn btn-ghost small" id="suggestPriceBtn">להציע מחיר אוטומטית</button>
        <hr>
        <label>קטגוריה<select name="category">${Object.entries(CATEGORIES).map(([k, c]) => `<option value="${k}">${esc(c.name)}</option>`)}</select></label>
        <label class="check"><input type="checkbox" name="featured"> להציג בעמוד הבית למעלה</label>
        <label class="check"><input type="checkbox" name="active" checked> פעיל באתר</label>
        <label class="check"><input type="checkbox" name="localImages" ${isEdit ? "" : "checked"}> לשמור עותק של התמונות בשרת שלי</label>
        <label>לינק לספק<input name="sourceUrl" type="url"></label>
        <button class="btn btn-primary full" type="submit" id="saveBtn">${isEdit ? "שמירת שינויים" : "פרסום באתר ✿"}</button>
        ${isEdit ? `<a class="btn btn-ghost full" href="/p/${esc(product.slug)}" target="_blank">צפייה בעמוד ↗</a>` : ""}
        <p id="saveStatus" class="status" hidden></p>
      </section>
    </div>
  </form>
  <script>window.PRODUCT=${JSON.stringify(product || null).replace(/</g, "\\u003c")};window.SETTINGS=${JSON.stringify({
    priceMultiplier: settings.priceMultiplier,
    compareAtMultiplier: settings.compareAtMultiplier,
    roundTo: settings.roundTo,
    currency: settings.currency,
  })};${url && !isEdit ? "window.AUTO_SCRAPE=true;" : ""}</script>
  <script src="/js/editor.js"></script>`;
  return layout({ title: isEdit ? "עריכה" : "מוצר חדש", body, active: isEdit ? "products" : "import", settings, aiOn });
}

export function productsPage({ settings, aiOn, products, soldMap }) {
  const body = html`
  <div class="page-head-row"><h1>מוצרים (${products.length})</h1><a class="btn btn-primary" href="/admin/import">+ מוצר מלינק</a></div>
  ${products.length
    ? html`<div class="table-wrap"><table class="table">
    <thead><tr><th></th><th>מוצר</th><th>קטגוריה</th><th>מחיר</th><th>רווח ליחידה</th><th>צפיות</th><th>נמכרו</th><th>סטטוס</th><th></th></tr></thead>
    <tbody>${products.map(
      (p) => `<tr>
      <td><img class="tbl-img" src="${esc(p.images?.[0] || "")}" alt=""></td>
      <td><a href="/admin/products/${p.id}">${esc(p.title)}</a></td>
      <td>${esc(CATEGORIES[p.category]?.name || "")}</td>
      <td>${money(p.price, settings.currency)}</td>
      <td>${p.costIls ? money(Math.round(p.price - p.costIls), settings.currency) : "—"}</td>
      <td>${p.views || 0}</td>
      <td>${soldMap[p.id] || 0}</td>
      <td>${p.active ? '<span class="tag s-paid">פעיל</span>' : '<span class="tag s-cancel">מוסתר</span>'}</td>
      <td class="actions"><a href="/p/${esc(p.slug)}" target="_blank">צפייה</a> · <a href="/admin/products/${p.id}">עריכה</a>
      <form method="post" action="/admin/products/${p.id}/delete" onsubmit="return confirm('למחוק את המוצר?')"><button class="linkish danger">מחיקה</button></form></td>
    </tr>`
    )}</tbody></table></div>`
    : `<div class="panel empty"><p>עוד אין מוצרים.</p><a class="btn btn-primary" href="/admin/import">להעלות את המוצר הראשון</a></div>`}`;
  return layout({ title: "מוצרים", body, active: "products", settings, aiOn });
}

const PAY = { paid: ["שולם אונליין ✓", "s-paid"], pending: ["ממתין לתשלום", "s-new"], mismatch: ["סכום לא תואם — לבדוק!", "s-cancel"] };
function paymentLine(order, settings) {
  const p = order.payment;
  if (!p) return `<p class="muted">ללא תשלום אונליין — לוודא תשלום מול הלקוחה לפני הזמנה מהספק.</p>`;
  const [label, cls] = PAY[p.status] || [p.status, ""];
  return `<p><span class="tag ${cls}">${label}</span> <span class="muted small">דרך ${p.provider === "grow" ? "Grow" : "Stripe"}${p.paidAt ? ` · ${new Date(p.paidAt).toLocaleString("he-IL")}` : ""}${p.ref ? ` · אסמכתא ${esc(p.ref)}` : ""}</span></p>`;
}

function ordersTable(orders, settings) {
  return `<div class="table-wrap"><table class="table"><thead><tr><th>#</th><th>תאריך</th><th>לקוחה</th><th>סכום</th><th>סטטוס</th></tr></thead><tbody>${orders
    .map(
      (o) => `<tr><td><a href="/admin/orders/${o.id}">#${o.number}</a></td><td>${new Date(o.createdAt).toLocaleDateString("he-IL")}</td><td>${esc(o.customer.name)}</td><td>${money(o.total, settings.currency)}${o.payment?.status === "paid" ? ' <span title="שולם אונליין">✓</span>' : ""}</td><td><span class="tag ${STATUS[o.status]?.[1]}">${STATUS[o.status]?.[0]}</span></td></tr>`
    )
    .join("")}</tbody></table></div>`;
}

export function ordersPage({ settings, aiOn, orders }) {
  const body = html`<h1>הזמנות</h1>
  <p class="muted">כל הזמנה: לוודא שהתשלום עבר (✓ ליד הסכום) ← ללחוץ "להזמין מהספק" ולהזין את כתובת הלקוחה ← להדביק מספר מעקב ← לסמן "נשלחה".</p>
  <section class="panel">${orders.length ? ordersTable(orders, settings) : `<p class="muted">אין עדיין הזמנות.</p>`}</section>`;
  return layout({ title: "הזמנות", body, active: "orders", settings, aiOn });
}

export function orderPage({ settings, aiOn, order, products }) {
  const c = order.customer;
  const address = `${c.street}${c.apt ? `, ${c.apt}` : ""}, ${c.city}${c.zip ? ` ${c.zip}` : ""}`;
  const phoneIntl = c.phone.replace(/\D/g, "").replace(/^0/, "972");
  const body = html`
  <div class="page-head-row"><h1>הזמנה #${order.number}</h1><span class="tag ${STATUS[order.status]?.[1]}">${STATUS[order.status]?.[0]}</span></div>
  ${paymentLine(order, settings)}
  <div class="two-col">
    <section class="panel">
      <h2>פריטים</h2>
      ${order.items.map((it) => {
        const p = products[it.productId];
        return `<div class="order-item">
          <img src="${esc(it.image || p?.images?.[0] || "")}" alt="">
          <div class="grow"><strong>${esc(it.title)}</strong>${it.variant ? `<div class="muted small">${esc(it.variant)}</div>` : ""}<div class="muted small">${it.qty} × ${money(it.price, settings.currency)}</div></div>
          ${p?.sourceUrl ? `<a class="btn btn-dark small" href="${esc(p.sourceUrl)}" target="_blank" rel="noopener">להזמין מהספק ↗</a>` : ""}
        </div>`;
      })}
      <div class="cart-total"><span>סה״כ</span><strong>${money(order.total, settings.currency)}</strong></div>
      ${order.costTotal ? `<p class="muted small">עלות משוערת: ${money(order.costTotal, settings.currency)} · רווח משוער: <strong>${money(order.total - order.costTotal, settings.currency)}</strong></p>` : ""}
    </section>
    <section class="panel">
      <h2>פרטי לקוחה</h2>
      <p><strong>${esc(c.name)}</strong></p>
      <p>${esc(c.phone)} ${c.email ? `· ${esc(c.email)}` : ""}</p>
      <p class="copyable">${esc(address)} <button type="button" class="linkish" data-copy="${esc(`${c.name}\n${address}\n${c.phone}`)}">העתקה</button></p>
      ${c.notes ? `<p class="muted">הערות: ${esc(c.notes)}</p>` : ""}
      <a class="btn btn-ghost" target="_blank" rel="noopener" href="https://wa.me/${esc(phoneIntl)}?text=${encodeURIComponent(`היי ${c.name.split(" ")[0]}, כאן ${settings.storeName} ✿ קיבלנו את הזמנה #${order.number} בסך ${settings.currency}${order.total}.`)}">וואטסאפ ללקוחה</a>
      <hr>
      <form method="post" action="/admin/orders/${order.id}">
        <label>סטטוס<select name="status">${STATUS_KEYS.map((k) => `<option value="${k}"${order.status === k ? " selected" : ""}>${STATUS[k][0]}</option>`).join("")}</select></label>
        <label>מספר הזמנה אצל הספק<input name="supplierOrder" value="${esc(order.supplierOrder || "")}"></label>
        <label>מספר מעקב משלוח<input name="tracking" value="${esc(order.tracking || "")}"></label>
        <label>הערות פנימיות<textarea name="internalNotes" rows="2">${esc(order.internalNotes || "")}</textarea></label>
        <button class="btn btn-primary">שמירה</button>
      </form>
    </section>
  </div>`;
  return layout({ title: `הזמנה ${order.number}`, body, active: "orders", settings, aiOn });
}

function ideaCard(i) {
  return `<div class="idea">
    <div class="idea-top"><strong>${esc(i.he)}</strong>${i.categoryName ? `<span class="tag">${esc(i.categoryName)}</span>` : ""}</div>
    ${i.why ? `<p class="muted small">${esc(i.why)}</p>` : ""}
    ${i.priceRange ? `<p class="small">מחיר מכירה מומלץ: ${esc(i.priceRange)}</p>` : ""}
    <div class="idea-links"><span class="muted small">לחפש ב:</span>
      <a href="${esc(i.links.aliexpress)}" target="_blank" rel="noopener">AliExpress</a>
      <a href="${esc(i.links.temu)}" target="_blank" rel="noopener">Temu</a>
      <a href="${esc(i.links.amazon)}" target="_blank" rel="noopener">Amazon</a>
      <a href="${esc(i.links.tiktok)}" target="_blank" rel="noopener">TikTok</a>
    </div>
  </div>`;
}

export function ideasPage({ settings, aiOn, rec, ai, aiError }) {
  const body = html`
  <div class="page-head-row"><h1>רעיונות למוצרים</h1>
  ${aiOn ? `<form method="get"><input type="hidden" name="ai" value="1"><button class="btn btn-primary">✨ ניתוח AI של החנות</button></form>` : ""}</div>
  <p class="muted">ההמלצות מתעדכנות לפי מה שעלה לאתר, מה שנצפה ומה שנמכר. מצאת מוצר שווה? מעתיקים את הלינק שלו ← "+ מוצר מלינק".</p>

  ${aiError ? `<p class="form-error">${esc(aiError)}</p>` : ""}
  ${ai
    ? html`<section class="panel ai-panel"><h2>✨ המלצות AI</h2><p>${esc(ai.summary)}</p><div class="ideas">${ai.ideas.map(ideaCard)}</div></section>`
    : ""}

  ${rec.categories.length
    ? html`<section class="panel"><h2>תמונת מצב</h2><div class="cat-bars">${rec.categories.map(
        (c) => `<div class="cat-bar"><span>${esc(c.name)}</span><div class="bar"><i style="width:${Math.min(100, (c.score / rec.categories[0].score) * 100)}%"></i></div><span class="muted small">${c.count} מוצרים · ${c.views} צפיות · ${c.sold} נמכרו</span></div>`
      )}</div>
      ${rec.avgMargin != null ? `<p class="small">רווח גולמי ממוצע: <strong>${rec.avgMargin}%</strong>${rec.avgMargin < 55 ? " — מומלץ לכוון ל-60%+ כדי שיישאר מקום לפרסום ממומן." : " — מצוין."}</p>` : ""}
      ${rec.lowMargin.length ? `<p class="small hint">מוצרים עם רווח נמוך: ${rec.lowMargin.map((p) => esc(p.title)).join(", ")}</p>` : ""}
      </section>`
    : ""}

  ${rec.groups.map(
    (g) => `<section class="panel"><h2>${esc(g.title)}</h2><p class="muted">${esc(g.why)}</p>${g.items.length ? `<div class="ideas">${g.items.map(ideaCard).join("")}</div>` : ""}</section>`
  )}

  <section class="panel">
    <h2>איך לזהות מוצר מנצח — צ'קליסט מהיר</h2>
    <ul class="checklist">
      <li>מחיר ספק נמוך מ-₪40, כדי שתוכלי למכור ב-פי 2.5–3 ועדיין להיות אטרקטיבית</li>
      <li>"וואו" ויזואלי: נראה מדהים בתמונה או בסרטון של 10 שניות</li>
      <li>פותר בעיה קטנה או נותן תחושת פינוק — לא רק "עוד מוצר"</li>
      <li>קל ולא שביר (משלוח זול, פחות החזרות). בלי מידות מסובכות בהתחלה</li>
      <li>אצל הספק: דירוג 4.6+, מאות הזמנות, ביקורות עם תמונות אמיתיות, ומשלוח לישראל</li>
      <li>לא מוצר מותג / העתק — זה מסוכן משפטית ונחסם בפרסום</li>
      <li>להזמין דוגמה לעצמך לפני שמקדמים — כדי לבדוק איכות וזמני משלוח</li>
    </ul>
  </section>`;
  return layout({ title: "רעיונות", body, active: "ideas", settings, aiOn });
}

export function settingsPage({ settings: s, aiOn, saved, payProvider }) {
  const f = (name, label, type = "text", hint = "") =>
    `<label>${label}${hint ? ` <span class="muted small">${hint}</span>` : ""}<input name="${name}" type="${type}" value="${esc(s[name])}" ${type === "number" ? 'step="0.1"' : ""}></label>`;
  const body = html`
  <h1>הגדרות</h1>
  ${saved ? `<p class="status ok">נשמר ✓</p>` : ""}
  <form method="post" action="/admin/settings" class="settings-grid">
    <section class="panel">
      <h2>החנות</h2>
      ${f("storeName", "שם החנות")}
      ${f("tagline", "סלוגן (מופיע בעמוד הבית)")}
      ${f("currency", "סימן מטבע")}
    </section>
    <section class="panel">
      <h2>משלוחים והחזרות</h2>
      ${f("freeShippingText", "טקסט משלוח")}
      ${f("shippingTime", "זמן משלוח")}
      ${f("returnsText", "מדיניות החזרה")}
    </section>
    <section class="panel">
      <h2>יצירת קשר</h2>
      ${f("whatsapp", "וואטסאפ", "tel", "(למשל 0501234567)")}
      ${f("instagram", "אינסטגרם", "text", "(@שם)")}
      ${f("contactEmail", "אימייל", "email")}
    </section>
    <section class="panel">
      <h2>תשלום</h2>
      ${payProvider
        ? `<p class="status ok">תשלום אונליין פעיל דרך ${payProvider === "grow" ? "Grow" : "Stripe"}: Apple Pay, Google Pay וכרטיס אשראי ✓</p>`
        : `<p class="hint">תשלום אונליין (Apple Pay / Google Pay) עדיין לא מחובר. ההוראות נמצאות בקובץ README, בפרק "תשלומים".</p>`}
      ${payProvider ? "" : f("paymentUrl", "לינק לתשלום ידני", "url", "אופציונלי. אפשר להשתמש ב-{total} וב-{order}")}
      <label>הודעה אחרי הזמנה<textarea name="paymentInstructions" rows="3">${esc(s.paymentInstructions)}</textarea></label>
    </section>
    <section class="panel">
      <h2>תמחור אוטומטי</h2>
      ${f("priceMultiplier", "מכפיל מחיר (עלות × X)", "number")}
      ${f("compareAtMultiplier", 'מכפיל "מחיר לפני הנחה"', "number")}
      ${f("roundTo", "סיומת עיגול (9 = 89, 129...)", "number")}
    </section>
    <div><button class="btn btn-primary">שמירת הגדרות</button></div>
  </form>`;
  return layout({ title: "הגדרות", body, active: "settings", settings: s, aiOn });
}
