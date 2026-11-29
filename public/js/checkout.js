(async function () {
  const list = document.getElementById("cartItems");
  const empty = document.getElementById("cartEmpty");
  const box = document.getElementById("checkoutBox");
  const totalEl = document.getElementById("cartTotal");

  // מרעננים מחירים מהשרת (למקרה שהמחיר השתנה או שמוצר הוסר)
  let items = Cart.get();
  if (items.length) {
    try {
      const fresh = await (await fetch("/api/products?ids=" + items.map((i) => i.id).join(","))).json();
      const map = Object.fromEntries(fresh.map((p) => [p.id, p]));
      items = items.filter((i) => map[i.id]).map((i) => ({ ...i, price: map[i.id].price, title: map[i.id].title, image: map[i.id].image }));
      Cart.set(items);
    } catch (e) {}
  }

  function draw() {
    const items = Cart.get();
    empty.hidden = items.length > 0;
    box.hidden = items.length === 0;
    list.innerHTML = "";
    items.forEach((it, idx) => {
      const row = document.createElement("div");
      row.className = "cart-row";
      row.innerHTML = `<img alt=""><div class="grow"><a class="t"></a><div class="muted small v"></div><div class="qty small-qty"><button data-d="-1">−</button><span></span><button data-d="1">+</button></div></div><div class="end"><strong class="p"></strong><button class="linkish rm">הסרה</button></div>`;
      row.querySelector("img").src = it.image || "";
      const a = row.querySelector(".t"); a.textContent = it.title; a.href = "/p/" + it.slug;
      row.querySelector(".v").textContent = it.variant || "";
      row.querySelector(".qty span").textContent = it.qty;
      row.querySelector(".p").textContent = Cart.money(it.price * it.qty);
      row.querySelectorAll("[data-d]").forEach((b) => b.onclick = () => {
        const all = Cart.get(); all[idx].qty = Math.max(1, Math.min(20, all[idx].qty + +b.dataset.d)); Cart.set(all); draw();
      });
      row.querySelector(".rm").onclick = () => { const all = Cart.get(); all.splice(idx, 1); Cart.set(all); draw(); };
      list.appendChild(row);
    });
    totalEl.textContent = Cart.money(items.reduce((s, i) => s + i.price * i.qty, 0));
  }
  draw();

  const form = document.getElementById("checkoutForm");
  const err = document.getElementById("checkoutError");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    err.hidden = true;
    const btn = form.querySelector("button[type=submit]");
    const label = btn.textContent;
    btn.disabled = true; btn.textContent = "רגע...";
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ items: Cart.get().map((i) => ({ id: i.id, qty: i.qty, variant: i.variant })), customer: Object.fromEntries(new FormData(form)) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "שגיאה");
      try { localStorage.removeItem("cart"); } catch (e) {}
      location.href = data.redirect;
    } catch (ex) {
      err.textContent = ex.message; err.hidden = false;
      btn.disabled = false; btn.textContent = label;
    }
  });
})();
