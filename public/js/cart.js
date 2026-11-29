// סל קניות בצד הלקוחה (נשמר בדפדפן)
window.Cart = {
  get() { try { return JSON.parse(localStorage.getItem("cart") || "[]"); } catch (e) { return []; } },
  set(items) { try { localStorage.setItem("cart", JSON.stringify(items)); } catch (e) {} this.render(); },
  add(item) {
    const items = this.get();
    const found = items.find((i) => i.id === item.id && i.variant === item.variant);
    if (found) found.qty = Math.min(20, found.qty + item.qty); else items.push(item);
    this.set(items);
  },
  count() { return this.get().reduce((s, i) => s + i.qty, 0); },
  render() {
    document.querySelectorAll("[data-cart-count]").forEach((el) => {
      const n = this.count();
      el.textContent = n;
      el.classList.toggle("show", n > 0);
    });
  },
  money(n) { return (window.STORE?.currency || "₪") + Number(n).toLocaleString("he-IL"); },
};
document.addEventListener("DOMContentLoaded", () => Cart.render());

window.toast = function (msg, link) {
  let t = document.querySelector(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
  t.innerHTML = "";
  t.append(msg);
  if (link) { const a = document.createElement("a"); a.href = link.href; a.textContent = link.text; t.append(" ", a); }
  t.classList.add("show");
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove("show"), 3500);
};
