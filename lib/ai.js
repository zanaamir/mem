// שכבת AI אופציונלית (Claude). אם מוגדר ANTHROPIC_API_KEY — הטקסטים נכתבים בעברית שיווקית
// מותאמת למוצר, וההמלצות מבוססות על ניתוח החנות. בלי מפתח — המערכת עובדת עם תבניות מובנות.
import Anthropic from "@anthropic-ai/sdk";
import { CATEGORIES } from "./catalog.js";

const MODEL = process.env.CLAUDE_MODEL || "claude-opus-5-5";
let client = null;

export const aiEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY);

function getClient() {
  if (!client) client = new Anthropic();
  return client;
}

async function askJson({ system, prompt, schema, effort = "low" }) {
  const response = await getClient().beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default", // אם הבקשה נדחית — השרת מנסה אוטומטית מודל חלופי
    output_config: { effort, format: { type: "json_schema", schema } },
    system,
    messages: [{ role: "user", content: prompt }],
  });
  if (response.stop_reason === "refusal") throw new Error("ה-AI סירב לבקשה הזו");
  if (response.stop_reason === "max_tokens") throw new Error("תשובת ה-AI נקטעה");
  const text = response.content
    .filter((b) => b.type === "text")
    .map((b) => b.text)
    .join("");
  return JSON.parse(text);
}

const COPY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["title", "subtitle", "description", "bullets", "faq", "category", "tags"],
  properties: {
    title: { type: "string" },
    subtitle: { type: "string" },
    description: { type: "string" },
    bullets: { type: "array", items: { type: "string" } },
    faq: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["q", "a"],
        properties: { q: { type: "string" }, a: { type: "string" } },
      },
    },
    category: { type: "string", enum: Object.keys(CATEGORIES) },
    tags: { type: "array", items: { type: "string" } },
  },
};

export async function writeProductCopy(scraped, settings) {
  const system = `את קופירייטרית מנוסה לחנויות אונליין לקהל נשי בישראל.
כותבת בעברית טבעית, חמה, אלגנטית ולא מתלהמת. בלי סימני קריאה מרובים ובלי אימוג'ים.
אסור להמציא עובדות: לא חומרים, מידות, אחריות או הבטחות בריאותיות שלא מופיעים במידע. לא להזכיר את שם הספק או את האתר המקורי.
אורכים: title עד 60 תווים; subtitle משפט אחד שמעורר רצון; description שתיים-שלוש פסקאות קצרות (מופרדות בשורה ריקה) שמתארות את החוויה והתועלת;
bullets 4–6 תועלות קצרות; faq 3–4 שאלות נפוצות (משלוח: ${settings.shippingTime}; החזרות: ${settings.returnsText}); tags 3–6 מילות מפתח בעברית.`;
  const prompt = `מידע שנשאב מדף הספק (יכול להיות באנגלית ומבולגן):
כותרת: ${scraped.title}
תיאור: ${(scraped.description || "").slice(0, 1500)}
נקודות: ${(scraped.bullets || []).join(" | ")}
קטגוריה במקור: ${scraped.sourceCategory || "-"}
וריאציות: ${(scraped.variants || []).map((v) => `${v.name}: ${v.values.join(", ")}`).join("; ") || "-"}

כתבי את דף המוצר בעברית.`;
  return askJson({ system, prompt, schema: COPY_SCHEMA });
}

const IDEAS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "ideas"],
  properties: {
    summary: { type: "string" },
    ideas: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["he", "en", "why", "priceRange"],
        properties: {
          he: { type: "string" },
          en: { type: "string" },
          why: { type: "string" },
          priceRange: { type: "string" },
        },
      },
    },
  },
};

export async function suggestProducts(snapshot) {
  const system = `את יועצת מסחר אלקטרוני שמתמחה בדרופשיפינג לקהל נשי בישראל.
את מנתחת את החנות הקיימת וממליצה על מוצרים הבאים שכדאי להוסיף: משלימים (מה שהלקוחה תרצה לקנות יחד), העמקה בנישה שעובדת, ועונתיות לפי לוח השנה בישראל.
לכל רעיון: he = שם המוצר בעברית; en = ביטוי חיפוש קצר באנגלית לאליאקספרס; why = משפט אחד למה זה מתאים לחנות הזו; priceRange = טווח מחיר מכירה מומלץ בשקלים.
summary = 2–3 משפטים על הכיוון של החנות ומה חסר בה. תני 8 רעיונות.`;
  const prompt = `החודש: ${snapshot.month}.
המוצרים בחנות (כותרת | קטגוריה | מחיר | צפיות | נמכרו):
${snapshot.products.map((p) => `${p.title} | ${p.category} | ${p.price} | ${p.views} | ${p.sold}`).join("\n") || "(אין עדיין מוצרים)"}`;
  return askJson({ system, prompt, schema: IDEAS_SCHEMA, effort: "medium" });
}
