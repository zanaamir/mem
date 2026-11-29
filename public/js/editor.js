// עורך המוצר: שאיבה מלינק → עריכה → פרסום
(function () {
  const S = window.SETTINGS;
  const FX = { ILS: 1, USD: 3.7, EUR: 4.0, GBP: 4.7, CNY: 0.52 };
  const editor = document.getElementById("editor");
  const F = (n) => editor.elements[n];
  let images = []; // [{src, on}]
  let meta = { source: "" };

  const status = (el, msg, kind) => { el.hidden = !msg; el.textContent = msg || ""; el.className = "status " + (kind || ""); };

  // ---------- תמונות ----------
  const picker = document.getElementById("images");
  function drawImages() {
    picker.innerHTML = "";
    images.forEach((img, i) => {
      const d = document.createElement("div");
      d.className = "pick" + (img.on ? "" : " off") + (i === 0 ? " first" : "");
      d.draggable = true;
      d.innerHTML = `<img alt=""><span class="n"></span>`;
      d.querySelector("img").src = img.src;
      d.querySelector(".n").textContent = i === 0 ? "ראשית" : i + 1;
      d.onclick = () => { img.on = !img.on; drawImages(); };
      d.ondragstart = (e) => e.dataTransfer.setData("text/plain", i);
      d.ondragover = (e) => e.preventDefault();
      d.ondrop = (e) => {
        e.preventDefault();
        const from = +e.dataTransfer.getData("text/plain");
        const [m] = images.splice(from, 1);
        images.splice(i, 0, m);
        drawImages();
      };
      picker.appendChild(d);
    });
    if (!images.length) picker.innerHTML = '<p class="muted">אין תמונות — הוסיפי לינק לתמונה למטה.</p>';
  }
  document.getElementById("addImgBtn").onclick = () => {
    const inp = document.getElementById("addImg");
    if (/^https?:\/\//.test(inp.value)) { images.push({ src: inp.value.trim(), on: true }); inp.value = ""; drawImages(); }
  };

  // ---------- טקסטים ----------
  const faqToText = (faq) => (faq || []).map((f) => `${f.q}\n${f.a}`).join("\n\n");
  const textToFaq = (t) => {
    const lines = t.split("\n").map((s) => s.trim()).filter(Boolean);
    const out = [];
    for (let i = 0; i + 1 < lines.length; i += 2) out.push({ q: lines[i], a: lines[i + 1] });
    return out;
  };
  const variantsToText = (v) => (v || []).map((x) => `${x.name}: ${x.values.join(", ")}`).join("\n");
  const textToVariants = (t) =>
    t.split("\n").map((l) => l.split(":")).filter((p) => p.length >= 2)
      .map(([name, ...rest]) => ({ name: name.trim(), values: rest.join(":").split(",").map((s) => s.trim()).filter(Boolean) }))
      .filter((v) => v.name && v.values.length);

  function fill(p) {
    meta.source = p.source || meta.source;
    F("title").value = p.title || "";
    F("subtitle").value = p.subtitle || "";
    F("description").value = p.description || "";
    F("bullets").value = (p.bullets || []).join("\n");
    F("faq").value = faqToText(p.faq);
    F("variants").value = variantsToText(p.variants);
    if (p.costPrice != null) F("costPrice").value = p.costPrice;
    if (p.costCurrency) F("costCurrency").value = p.costCurrency;
    if (p.shippingCost != null) F("shippingCost").value = p.shippingCost;
    if (p.price) F("price").value = p.price;
    if (p.compareAt) F("compareAt").value = p.compareAt;
    if (p.category) F("category").value = p.category;
    if ("featured" in p) F("featured").checked = !!p.featured;
    if ("active" in p) F("active").checked = p.active !== false;
    F("sourceUrl").value = p.sourceUrl || "";
    if (p.images) { images = p.images.map((src) => ({ src, on: true })); drawImages(); }
    document.getElementById("translateHint").hidden = !p.needsTranslation;
    updateProfit();
  }

  // ---------- תמחור ----------
  function costIls() {
    const c = +F("costPrice").value || 0;
    const sh = +F("shippingCost").value || 0;
    return (c + sh) * (FX[F("costCurrency").value] || 1);
  }
  function updateProfit() {
    const cost = costIls();
    const price = +F("price").value || 0;
    const box = document.getElementById("profitBox");
    if (!cost || !price) { box.innerHTML = ""; return; }
    const profit = price - cost;
    const margin = Math.round((profit / price) * 100);
    const cls = margin >= 60 ? "good" : margin >= 45 ? "ok" : "bad";
    box.className = "profit " + cls;
    box.innerHTML = `<div><span>עלות בשקלים</span><strong>${S.currency}${cost.toFixed(0)}</strong></div><div><span>רווח ליחידה</span><strong>${S.currency}${profit.toFixed(0)}</strong></div><div><span>אחוז רווח</span><strong>${margin}%</strong></div>` +
      (cls === "bad" ? '<p class="small">רווח נמוך — כדאי להעלות מחיר כדי שיישאר תקציב לפרסום.</p>' : "");
  }
  const round = (n) => { const r = +S.roundTo || 9; return Math.max(r, Math.ceil((n - r) / 10) * 10 + r); };
  document.getElementById("suggestPriceBtn").onclick = () => {
    const cost = costIls();
    if (!cost) return alert("קודם צריך להזין עלות ספק");
    const price = round(cost * (+S.priceMultiplier || 2.5));
    F("price").value = price;
    F("compareAt").value = round(price * (+S.compareAtMultiplier || 1.4));
    updateProfit();
  };
  ["costPrice", "shippingCost", "costCurrency", "price"].forEach((n) => F(n).addEventListener("input", updateProfit));

  // ---------- שאיבה ----------
  const scrapeForm = document.getElementById("scrapeForm");
  if (scrapeForm) {
    const st = document.getElementById("scrapeStatus");
    const btn = document.getElementById("scrapeBtn");
    scrapeForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const url = document.getElementById("srcUrl").value.trim();
      btn.disabled = true;
      status(st, "שואבת את המוצר... זה יכול לקחת כמה שניות ✿", "loading");
      try {
        const res = await fetch("/admin/api/scrape", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }) });
        const data = await res.json();
        editor.hidden = false;
        if (!res.ok) {
          fill({ sourceUrl: url, images: [] });
          status(st, data.error + " — אפשר למלא ידנית למטה.", "warn");
          return;
        }
        fill(data);
        const notes = [];
        if (data.aiUsed) notes.push("הטקסטים נכתבו ע״י AI — עברי עליהם לפני פרסום.");
        if (data.aiError) notes.push("ה-AI לא זמין כרגע, נוצר טקסט מתבנית.");
        if (data.warning) notes.push(data.warning);
        if (!data.costPrice) notes.push("לא נמצא מחיר ספק — הזיני אותו ידנית לחישוב רווח.");
        status(st, notes.join(" ") || "נשאב בהצלחה ✓ — עברי על הפרטים ופרסמי.", data.warning ? "warn" : "ok");
        editor.scrollIntoView({ behavior: "smooth" });
      } catch (ex) {
        status(st, "שגיאת רשת: " + ex.message, "warn");
      } finally {
        btn.disabled = false;
      }
    });
    if (window.AUTO_SCRAPE) scrapeForm.requestSubmit();
  }

  // ---------- AI ----------
  const aiBtn = document.getElementById("aiBtn");
  if (aiBtn) aiBtn.onclick = async () => {
    aiBtn.disabled = true; const t = aiBtn.textContent; aiBtn.textContent = "כותבת...";
    try {
      const res = await fetch("/admin/api/ai-copy", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: F("title").value, description: F("description").value, bullets: F("bullets").value.split("\n"), variants: textToVariants(F("variants").value) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      fill({ ...data, images: undefined, sourceUrl: F("sourceUrl").value, needsTranslation: false });
    } catch (ex) { alert("ה-AI נכשל: " + ex.message); }
    aiBtn.disabled = false; aiBtn.textContent = t;
  };

  // ---------- שמירה ----------
  editor.addEventListener("submit", async (e) => {
    e.preventDefault();
    const st = document.getElementById("saveStatus");
    const btn = document.getElementById("saveBtn");
    const chosen = images.filter((i) => i.on).map((i) => i.src);
    if (!chosen.length) return status(st, "צריך לפחות תמונה אחת", "warn");
    const body = {
      title: F("title").value, subtitle: F("subtitle").value, description: F("description").value,
      bullets: F("bullets").value.split("\n"), faq: textToFaq(F("faq").value), variants: textToVariants(F("variants").value),
      images: chosen, costPrice: F("costPrice").value, costCurrency: F("costCurrency").value, shippingCost: F("shippingCost").value,
      price: F("price").value, compareAt: F("compareAt").value, category: F("category").value,
      featured: F("featured").checked, active: F("active").checked, localImages: F("localImages").checked,
      sourceUrl: F("sourceUrl").value, source: meta.source,
    };
    btn.disabled = true;
    status(st, "שומרת...", "loading");
    const isEdit = editor.dataset.mode === "edit";
    try {
      const res = await fetch(isEdit ? `/admin/api/products/${window.PRODUCT.id}` : "/admin/api/products", {
        method: isEdit ? "PUT" : "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (isEdit) { status(st, "נשמר ✓", "ok"); images = data.product.images.map((src) => ({ src, on: true })); drawImages(); }
      else location.href = `/admin/products/${data.product.id}?published=1`;
    } catch (ex) {
      status(st, ex.message, "warn");
    } finally {
      btn.disabled = false;
    }
  });

  if (window.PRODUCT) {
    fill(window.PRODUCT);
    if (location.search.includes("published=1"))
      status(document.getElementById("saveStatus"), "פורסם באתר! ✿ אפשר לשתף את הלינק", "ok");
  } else {
    drawImages();
  }
})();
