(function () {
  const main = document.getElementById("mainImg");
  document.querySelectorAll(".thumb").forEach((b) =>
    b.addEventListener("click", () => {
      main.src = b.dataset.src;
      document.querySelectorAll(".thumb").forEach((x) => x.classList.toggle("active", x === b));
    })
  );
  const form = document.getElementById("buyForm");
  const qty = form.querySelector("[name=qty]");
  form.querySelectorAll("[data-q]").forEach((b) =>
    b.addEventListener("click", () => { qty.value = Math.max(1, Math.min(20, (+qty.value || 1) + +b.dataset.q)); })
  );
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const variant = [...form.querySelectorAll(".variant input:checked")].map((i) => `${i.dataset.vname}: ${i.value}`).join(", ");
    Cart.add({ id: form.dataset.id, title: form.dataset.title, price: +form.dataset.price, image: form.dataset.image, slug: form.dataset.slug, qty: +qty.value || 1, variant });
    if (e.submitter && e.submitter.value === "buy") location.href = "/cart";
    else toast("נוסף לסל ✿", { href: "/cart", text: "לסל ←" });
  });
})();
