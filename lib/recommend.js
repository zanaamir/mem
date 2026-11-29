// מנוע ההמלצות: מנתח מה יש בחנות (קטגוריות, צפיות, מכירות) ומציע מה להוסיף הלאה.
import { CATEGORIES, SEASONS, categoryName, searchLinks } from "./catalog.js";
import { listProducts, listOrders } from "./db.js";

export function storeSnapshot() {
  const products = listProducts({ includeHidden: true });
  const orders = listOrders().filter((o) => o.status !== "cancelled");
  const sold = {};
  for (const o of orders) for (const it of o.items) sold[it.productId] = (sold[it.productId] || 0) + it.qty;
  return {
    month: new Date().toLocaleDateString("he-IL", { month: "long" }),
    products: products.map((p) => ({
      id: p.id,
      title: p.title,
      category: p.category,
      price: p.price,
      cost: p.costIls,
      views: p.views || 0,
      sold: sold[p.id] || 0,
    })),
  };
}

export function buildRecommendations() {
  const snap = storeSnapshot();
  const existingTitles = snap.products.map((p) => p.title.toLowerCase());
  // רעיון נחשב "כבר קיים" אם רוב המילים המשמעותיות שלו מופיעות בכותרת של מוצר קיים
  const alreadyHave = (idea) => {
    const words = idea.he.toLowerCase().split(/[\s/()]+/).filter((w) => w.length > 2);
    return existingTitles.some((t) => words.filter((w) => t.includes(w)).length >= Math.max(2, Math.ceil(words.length * 0.6)));
  };

  // ציון לכל קטגוריה: כמות מוצרים + צפיות + מכירות (מכירה שווה הרבה יותר מצפייה)
  const stats = {};
  for (const p of snap.products) {
    const s = (stats[p.category] ||= { count: 0, views: 0, sold: 0 });
    s.count++;
    s.views += p.views;
    s.sold += p.sold;
  }
  const scored = Object.entries(stats)
    .map(([key, s]) => ({ key, name: categoryName(key), ...s, score: s.count * 2 + s.views * 0.2 + s.sold * 10 }))
    .sort((a, b) => b.score - a.score);

  const groups = [];
  const used = new Set();
  const pick = (cat, n) =>
    (CATEGORIES[cat]?.ideas || [])
      .filter((i) => !used.has(i.en) && !alreadyHave(i))
      .slice(0, n)
      .map((i) => {
        used.add(i.en);
        return { ...i, category: cat, categoryName: categoryName(cat), links: searchLinks(i.en) };
      });

  if (scored.length) {
    const top = scored[0];
    groups.push({
      title: `להעמיק במה שעובד: ${top.name}`,
      why: top.sold
        ? `מכרת כבר ${top.sold} יחידות מהקטגוריה הזו — לקוחות שאוהבות אותה יקנו עוד ממנה.`
        : `זו הקטגוריה החזקה בחנות (${top.count} מוצרים, ${top.views} צפיות). כדאי לבנות בה מבחר.`,
      items: pick(top.key, 3),
    });

    const related = new Map();
    for (const c of scored.slice(0, 3)) {
      for (const r of CATEGORIES[c.key]?.related || []) if (!stats[r]) related.set(r, c.name);
    }
    const relItems = [...related.entries()].slice(0, 3).flatMap(([r]) => pick(r, 2));
    if (relItems.length)
      groups.push({
        title: "מוצרים משלימים — מה הלקוחות שלך יקנו יחד",
        why: "קטגוריות שלקוחות של המוצרים הקיימים שלך אוהבות במיוחד, ועדיין אין לך בחנות. מעלות את הסל הממוצע.",
        items: relItems,
      });

    const cold = scored.filter((c) => c.count >= 2 && c.views < 5 && c.sold === 0);
    if (cold.length && snap.products.length > 5)
      groups.push({
        title: "שימי לב",
        why: `בקטגוריות ${cold.map((c) => c.name).join(", ")} יש מוצרים כמעט בלי צפיות. כדאי לקדם אותם בסטורי, לשפר תמונה ראשית — או להחליף.`,
        items: [],
      });
  } else {
    groups.push({
      title: "התחלה מנצחת — נישות שעובדות מצוין לקהל נשי",
      why: "מוצרים קלים למשלוח, במחיר ספק נמוך, עם 'וואו' ויזואלי שעובד טוב באינסטגרם ובטיקטוק.",
      items: [...pick("jewelry", 2), ...pick("beauty", 2), ...pick("hair", 1), ...pick("home", 1)],
    });
  }

  const m = new Date().getMonth() + 1;
  const next = (m % 12) + 1;
  for (const season of SEASONS.filter((s) => s.months.includes(m) || s.months.includes(next)).slice(0, 2)) {
    groups.push({
      title: `עונתי: ${season.he}`,
      why: season.months.includes(m) ? "זה הזמן — הביקוש כבר כאן." : "בעוד כחודש — זה הזמן להעלות מוצרים כדי להספיק משלוחים.",
      items: season.items.map(([he, en]) => ({ he, en, category: "", categoryName: "עונתי", links: searchLinks(en) })),
    });
  }

  // תובנות תמחור
  const withCost = snap.products.filter((p) => p.cost && p.price);
  const avgMargin = withCost.length
    ? Math.round((withCost.reduce((s, p) => s + (p.price - p.cost) / p.price, 0) / withCost.length) * 100)
    : null;
  const lowMargin = withCost.filter((p) => (p.price - p.cost) / p.price < 0.5);

  return { snapshot: snap, categories: scored, groups, avgMargin, lowMargin };
}
