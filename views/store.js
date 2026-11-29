import { esc, html, money, paragraphs, FONTS } from "./html.js";
import { CATEGORIES } from "../lib/catalog.js";

const ICON = {
  truck: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 6h11v9H3zM14 9h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
  heart: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
  return: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4h4"/></svg>',
  lock: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
  bag: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  wa: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15l-1.4 5 5.1-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.5-3.9-4.7-4.1-.1-.2-1.1-1.5-1.1-2.8s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.8 2c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.1-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.4 2.4 1.5.3.1.5.1.6-.1l.9-1c.2-.3.4-.2.7-.1l1.9.9c.3.1.5.2.5.3.1.2.1.7-.1 1.4z"/></svg>',
};

function layout({ title, settings, body, description = "", image = "", bodyClass = "" }) {
  const s = settings;
  const cats = Object.entries(CATEGORIES).filter(([k]) => s._usedCategories?.includes(k));
  return html`<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title ? `${title} | ${s.storeName}` : s.storeName)}</title>
<meta name="description" content="${esc(description || s.tagline)}">
<meta property="og:title" content="${esc(title || s.storeName)}">
<meta property="og:description" content="${esc(description || s.tagline)}">
${image ? `<meta property="og:image" content="${esc(image)}">` : ""}
<meta name="theme-color" content="#f6e4e1">
${FONTS}
<link rel="stylesheet" href="/css/store.css">
<script>window.STORE={currency:${JSON.stringify(s.currency)}}</script>
<script src="/js/cart.js"></script>
</head>
<body class="${bodyClass}">
<div class="announce">${esc(s.freeShippingText)} · ${esc(s.returnsText)}</div>
<header class="site-header">
  <div class="wrap header-inner">
    <a href="/" class="logo"><span class="logo-mark">✿</span>${esc(s.storeName)}</a>
    <nav class="main-nav">
      <a href="/">הכי חדש</a>
      ${cats.slice(0, 5).map(([k, c]) => `<a href="/c/${k}">${esc(c.name)}</a>`)}
    </nav>
    <a href="/cart" class="cart-link" aria-label="סל קניות">${ICON.bag}<span class="cart-count" data-cart-count>0</span></a>
  </div>
</header>
<main>${body}</main>
<footer class="site-footer">
  <div class="wrap footer-grid">
    <div>
      <div class="logo logo-sm"><span class="logo-mark">✿</span>${esc(s.storeName)}</div>
      <p class="muted">${esc(s.tagline)}</p>
    </div>
    <div>
      <h4>שירות לקוחות</h4>
      ${s.whatsapp ? `<p><a href="https://wa.me/${esc(s.whatsapp.replace(/\D/g, ""))}">וואטסאפ</a></p>` : ""}
      ${s.contactEmail ? `<p><a href="mailto:${esc(s.contactEmail)}">${esc(s.contactEmail)}</a></p>` : ""}
      ${s.instagram ? `<p><a href="https://instagram.com/${esc(s.instagram.replace(/^@/, ""))}">אינסטגרם</a></p>` : ""}
    </div>
    <div>
      <h4>משלוחים והחזרות</h4>
      <p class="muted">זמן משלוח: ${esc(s.shippingTime)}</p>
      <p class="muted">${esc(s.returnsText)}</p>
    </div>
  </div>
  <div class="wrap copyright">© ${new Date().getFullYear()} ${esc(s.storeName)}</div>
</footer>
${s.whatsapp ? `<a class="wa-float" href="https://wa.me/${esc(s.whatsapp.replace(/\D/g, ""))}" aria-label="וואטסאפ">${ICON.wa}</a>` : ""}
</body></html>`;
}

function productCard(p, s) {
  const off = p.compareAt && p.compareAt > p.price ? Math.round((1 - p.price / p.compareAt) * 100) : 0;
  return html`<a class="card" href="/p/${esc(p.slug)}">
    <div class="card-img">
      <img src="${esc(p.images?.[0] || "")}" alt="${esc(p.title)}" loading="lazy">
      ${p.images?.[1] ? `<img class="hover" src="${esc(p.images[1])}" alt="" loading="lazy">` : ""}
      ${off ? `<span class="badge">-${off}%</span>` : ""}
    </div>
    <div class="card-body">
      <h3>${esc(p.title)}</h3>
      <div class="price-row"><span class="price">${money(p.price, s.currency)}</span>${off ? `<s class="compare">${money(p.compareAt, s.currency)}</s>` : ""}</div>
    </div>
  </a>`;
}

export function homePage({ settings, products, heading, subheading }) {
  const featured = products.filter((p) => p.featured);
  const heroImgs = (featured.length ? featured : products).slice(0, 3).map((p) => p.images?.[0]).filter(Boolean);
  const body = html`
  ${heading
    ? `<section class="wrap page-head"><h1>${esc(heading)}</h1>${subheading ? `<p class="muted">${esc(subheading)}</p>` : ""}</section>`
    : html`<section class="hero">
      <div class="wrap hero-inner">
        <div class="hero-text">
          <span class="eyebrow">קולקציה חדשה</span>
          <h1>${esc(settings.tagline)}</h1>
          <p>מוצרים שנבחרו ביד, אחד אחד — כדי שתרגישי מיוחדת בכל יום.</p>
          <a href="#products" class="btn btn-primary">לגלות את הקולקציה</a>
        </div>
        <div class="hero-collage">${heroImgs.map((src, i) => `<img class="c${i}" src="${esc(src)}" alt="">`)}</div>
      </div>
    </section>
    <section class="perks wrap">
      <div>${ICON.truck}<span>${esc(settings.freeShippingText)}</span></div>
      <div>${ICON.return}<span>${esc(settings.returnsText)}</span></div>
      <div>${ICON.lock}<span>תשלום מאובטח</span></div>
      <div>${ICON.heart}<span>נבחר באהבה</span></div>
    </section>`}
  <section class="wrap" id="products">
    ${products.length
      ? `<div class="grid">${products.map((p) => productCard(p, settings)).join("")}</div>`
      : `<div class="empty"><p>הקולקציה בדרך... ✿</p><p class="muted">בקרוב יעלו לכאן מוצרים מהממים.</p></div>`}
  </section>`;
  return layout({ title: heading || "", settings, body });
}

export function productPage({ settings: s, product: p, related }) {
  const off = p.compareAt && p.compareAt > p.price ? Math.round((1 - p.price / p.compareAt) * 100) : 0;
  const body = html`
  <section class="wrap product">
    <div class="gallery">
      <div class="main-img"><img id="mainImg" src="${esc(p.images?.[0] || "")}" alt="${esc(p.title)}">${off ? `<span class="badge">-${off}%</span>` : ""}</div>
      ${(p.images || []).length > 1
        ? `<div class="thumbs">${p.images.map((src, i) => `<button type="button" class="thumb${i === 0 ? " active" : ""}" data-src="${esc(src)}"><img src="${esc(src)}" alt="" loading="lazy"></button>`).join("")}</div>`
        : ""}
    </div>
    <div class="buy-box">
      <a class="crumb" href="/c/${esc(p.category)}">${esc(CATEGORIES[p.category]?.name || "")}</a>
      <h1>${esc(p.title)}</h1>
      ${p.subtitle ? `<p class="subtitle">${esc(p.subtitle)}</p>` : ""}
      <div class="price-row big">
        <span class="price">${money(p.price, s.currency)}</span>
        ${off ? `<s class="compare">${money(p.compareAt, s.currency)}</s><span class="save">חוסכת ${money(p.compareAt - p.price, s.currency)}</span>` : ""}
      </div>
      <form id="buyForm" data-id="${esc(p.id)}" data-title="${esc(p.title)}" data-price="${esc(p.price)}" data-image="${esc(p.images?.[0] || "")}" data-slug="${esc(p.slug)}">
        ${(p.variants || []).map(
          (v, vi) => `<fieldset class="variant"><legend>${esc(v.name)}</legend><div class="chips">${v.values
            .map((val, i) => `<label class="chip"><input type="radio" name="v${vi}" data-vname="${esc(v.name)}" value="${esc(val)}"${i === 0 ? " checked" : ""}><span>${esc(val)}</span></label>`)
            .join("")}</div></fieldset>`
        )}
        <div class="qty-row">
          <div class="qty"><button type="button" data-q="-1" aria-label="פחות">−</button><input name="qty" type="number" min="1" max="20" value="1" aria-label="כמות"><button type="button" data-q="1" aria-label="יותר">+</button></div>
          <button class="btn btn-primary grow" type="submit" name="action" value="add">הוספה לסל</button>
        </div>
        <button class="btn btn-dark full" type="submit" name="action" value="buy">לקנייה עכשיו</button>
      </form>
      <ul class="trust">
        <li>${ICON.truck}<span>${esc(s.freeShippingText)} · ${esc(s.shippingTime)}</span></li>
        <li>${ICON.return}<span>${esc(s.returnsText)}</span></li>
        <li>${ICON.lock}<span>תשלום מאובטח ופרטיות מלאה</span></li>
      </ul>
      ${(p.bullets || []).length ? `<ul class="bullets">${p.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}
    </div>
  </section>

  ${p.description?.trim()
    ? `<section class="wrap story${p.images?.[1] ? "" : " solo"}">
    <div class="story-text"><h2>למה תתאהבי</h2>${paragraphs(p.description)}</div>
    ${p.images?.[1] ? `<img src="${esc(p.images[1])}" alt="" loading="lazy">` : ""}
  </section>`
    : ""}

  ${(p.images || []).length > 2 ? `<section class="wrap strip">${p.images.slice(2, 6).map((src) => `<img src="${esc(src)}" alt="" loading="lazy">`).join("")}</section>` : ""}

  ${(p.faq || []).length
    ? `<section class="wrap faq"><h2>שאלות נפוצות</h2>${p.faq.map((f) => `<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join("")}</section>`
    : ""}

  ${related.length ? `<section class="wrap"><h2 class="section-title">אולי תאהבי גם</h2><div class="grid">${related.map((r) => productCard(r, s)).join("")}</div></section>` : ""}

  <div class="sticky-buy">
    <div><strong>${money(p.price, s.currency)}</strong>${off ? ` <s>${money(p.compareAt, s.currency)}</s>` : ""}</div>
    <button class="btn btn-primary" type="button" onclick="document.querySelector('#buyForm [value=add]').click()">הוספה לסל</button>
  </div>
  <script src="/js/product.js"></script>`;
  return layout({ title: p.title, settings: s, body, description: p.subtitle, image: p.images?.[0], bodyClass: "has-sticky" });
}

export function cartPage({ settings }) {
  const body = html`
  <section class="wrap narrow">
    <h1 class="page-title">הסל שלי</h1>
    <div id="cartItems" class="cart-items"></div>
    <div id="cartEmpty" class="empty" hidden><p>הסל עדיין ריק</p><a class="btn btn-primary" href="/">לחזור לחנות</a></div>
    <div id="checkoutBox" hidden>
      <div class="cart-total"><span>סה״כ לתשלום</span><strong id="cartTotal"></strong></div>
      <p class="muted small">${esc(settings.freeShippingText)}</p>
      <form id="checkoutForm" class="checkout">
        <h2>פרטי משלוח</h2>
        <div class="row2">
          <label>שם מלא<input name="name" required autocomplete="name"></label>
          <label>טלפון<input name="phone" required type="tel" autocomplete="tel" pattern="[0-9+\\-\\s]{9,15}"></label>
        </div>
        <label>אימייל<input name="email" type="email" autocomplete="email"></label>
        <div class="row2">
          <label>עיר<input name="city" required autocomplete="address-level2"></label>
          <label>רחוב ומספר<input name="street" required autocomplete="street-address"></label>
        </div>
        <div class="row2">
          <label>דירה / קומה<input name="apt"></label>
          <label>מיקוד<input name="zip" autocomplete="postal-code"></label>
        </div>
        <label>הערות להזמנה<textarea name="notes" rows="2"></textarea></label>
        <button class="btn btn-primary full" type="submit">${settings._canPay ? "להמשך לתשלום" : "לסיום ההזמנה"}</button>
        ${settings._canPay ? `${PAY_BADGES}<p class="muted small center">התשלום מתבצע בעמוד מאובטח של חברת הסליקה. אנחנו לא רואות ולא שומרות פרטי אשראי.</p>` : ""}
        <p class="form-error" id="checkoutError" hidden></p>
      </form>
    </div>
  </section>
  <script src="/js/checkout.js"></script>`;
  return layout({ title: "סל קניות", settings, body });
}

const PAY_BADGES = `<div class="pay-badges" aria-label="אמצעי תשלום">
  <span class="pay-badge apple"><svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><path d="M16.4 12.6c0-2.4 2-3.6 2.1-3.7a4.6 4.6 0 0 0-3.6-1.9c-1.5-.2-3 .9-3.7.9-.8 0-2-.9-3.2-.9a4.8 4.8 0 0 0-4 2.5c-1.7 3-.4 7.4 1.2 9.8.8 1.2 1.8 2.5 3 2.4 1.2 0 1.7-.8 3.1-.8 1.5 0 1.9.8 3.2.8s2.1-1.2 2.9-2.4a10 10 0 0 0 1.3-2.7 4.2 4.2 0 0 1-2.3-4zM14 5.4A4.3 4.3 0 0 0 15 2.3a4.4 4.4 0 0 0-2.9 1.5 4.1 4.1 0 0 0-1 3 3.6 3.6 0 0 0 2.9-1.4z"/></svg>Pay</span>
  <span class="pay-badge google"><b style="color:#4285f4">G</b>&nbsp;Pay</span>
  <span class="pay-badge">כרטיס אשראי</span>
</div>`;

export function thankYouPage({ settings: s, order, canPay, returnedPaid, cancelled }) {
  const paid = order.payment?.status === "paid";
  const pending = canPay && !paid && order.status !== "cancelled";
  const first = esc(order.customer.name.split(" ")[0]);
  let content;
  if (paid) {
    content = `<h1>תודה, ${first}!</h1>
    <p>התשלום התקבל והזמנה <strong>#${order.number}</strong> בדרך אלייך ✿</p>
    <p class="muted">זמן משלוח: ${esc(s.shippingTime)}. כשהחבילה תצא נשלח לך מספר מעקב.</p>`;
  } else if (pending && returnedPaid) {
    content = `<h1>תודה, ${first}!</h1>
    <p>אנחנו מאשרות את התשלום על הזמנה <strong>#${order.number}</strong>. זה לוקח רגע.</p>
    <p class="muted">אפשר לרענן את העמוד בעוד כמה שניות.</p>`;
  } else if (pending) {
    content = `<h1>${cancelled ? "התשלום לא הושלם" : `כמעט סיימנו, ${first}`}</h1>
    <p>הזמנה <strong>#${order.number}</strong> שמורה ומחכה לתשלום.</p>
    <form method="post" action="/pay/${esc(order.id)}"><button class="btn btn-primary">לתשלום מאובטח · ${money(order.total, s.currency)}</button></form>
    ${PAY_BADGES}`;
  } else {
    content = `<h1>תודה, ${first}!</h1>
    <p>הזמנה מספר <strong>#${order.number}</strong> התקבלה.</p>
    <p class="muted">${esc(s.paymentInstructions)}</p>
    ${s.paymentUrl ? `<a class="btn btn-primary" href="${esc(s.paymentUrl.replace("{total}", order.total).replace("{order}", order.number))}">למעבר לתשלום מאובטח · ${money(order.total, s.currency)}</a>` : ""}`;
  }
  const body = html`
  <section class="wrap narrow thanks">
    <div class="thanks-mark">✿</div>
    ${content}
    <p><a href="/">← חזרה לחנות</a></p>
  </section>
  <script>try{localStorage.removeItem('cart')}catch(e){}</script>`;
  return layout({ title: paid ? "תודה על ההזמנה" : "השלמת הזמנה", settings: s, body });
}

export function notFoundPage({ settings }) {
  return layout({
    title: "לא נמצא",
    settings,
    body: `<section class="wrap narrow empty"><h1>אופס, העמוד הזה לא קיים</h1><a class="btn btn-primary" href="/">לחנות</a></section>`,
  });
}
