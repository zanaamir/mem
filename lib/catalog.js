// קטגוריות, זיהוי אוטומטי של קטגוריה ומאגר רעיונות למוצרים.
// זה "המוח" של המלצות המוצרים כשאין מפתח AI — ידע מובנה על נישות שעובדות בדרופשיפינג לקהל נשי.

export const CATEGORIES = {
  jewelry: {
    name: "תכשיטים",
    keywords: ["necklace", "earring", "bracelet", "ring", "pendant", "jewelry", "jewellery", "anklet", "שרשרת", "עגיל", "צמיד", "טבעת", "תכשיט"],
    related: ["accessories", "beauty", "gifts", "bags"],
    ideas: [
      { he: "שרשרת שם / אות אישית", en: "custom initial necklace gold" },
      { he: "עגילי חישוק זהב עדינים", en: "dainty gold huggie hoop earrings" },
      { he: "צמידי פנינים מתכווננים", en: "freshwater pearl bracelet adjustable" },
      { he: "שרשרת שכבות (Layering)", en: "layered necklace set gold" },
      { he: "קופסת תכשיטים קטנה לנסיעות", en: "travel jewelry box mini" },
    ],
  },
  beauty: {
    name: "טיפוח ויופי",
    keywords: ["makeup", "lipstick", "skin", "serum", "face", "cosmetic", "nail", "lash", "brush", "beauty", "gua sha", "roller", "איפור", "טיפוח", "שפתון", "ציפורניים", "קרם"],
    related: ["wellness", "hair", "bags", "home"],
    ideas: [
      { he: "גואה שה / רולר קוורץ לפנים", en: "gua sha rose quartz facial roller set" },
      { he: "מראת איפור עם תאורת LED", en: "led makeup mirror rechargeable" },
      { he: "סט מברשות איפור בנרתיק", en: "makeup brush set with case pink" },
      { he: "מארגן איפור שקוף מסתובב", en: "rotating makeup organizer acrylic" },
      { he: "מכשיר ניקוי פנים סיליקון", en: "silicone facial cleansing brush electric" },
    ],
  },
  hair: {
    name: "שיער",
    keywords: ["hair", "claw clip", "scrunchie", "curler", "headband", "שיער", "קליפס", "גומיה", "מסלסל"],
    related: ["beauty", "accessories", "wellness"],
    ideas: [
      { he: "קליפסים גדולים לשיער (Claw clips)", en: "large claw clip matte" },
      { he: "מסלסל ללא חום (Heatless curls)", en: "heatless curling rod headband" },
      { he: "גומיות סאטן / משי", en: "satin scrunchies set" },
      { he: "מברשת מתירת קשרים", en: "detangling hair brush" },
      { he: "כובע שינה מסאטן", en: "satin sleep bonnet" },
    ],
  },
  bags: {
    name: "תיקים וארנקים",
    keywords: ["bag", "handbag", "purse", "wallet", "tote", "backpack", "crossbody", "clutch", "תיק", "ארנק"],
    related: ["accessories", "jewelry", "travel"],
    ideas: [
      { he: "תיק צד קטן מעור טבעוני", en: "mini crossbody bag vegan leather" },
      { he: "תיק טוט קנבס עם כיס פנימי", en: "canvas tote bag with zipper aesthetic" },
      { he: "מארגן פנימי לתיק", en: "purse organizer insert felt" },
      { he: "ארנק כרטיסים דק עם RFID", en: "slim card holder women rfid" },
      { he: "תיק גב קטן אופנתי", en: "mini backpack women fashion" },
    ],
  },
  accessories: {
    name: "אקססוריז",
    keywords: ["sunglasses", "scarf", "belt", "hat", "watch", "phone case", "משקפי", "צעיף", "חגורה", "כובע", "שעון", "כיסוי"],
    related: ["jewelry", "bags", "tech"],
    ideas: [
      { he: "משקפי שמש רטרו", en: "retro cat eye sunglasses women" },
      { he: "צעיף משי מודפס", en: "silk square scarf print" },
      { he: "רצועת שעון חכם מעוצבת", en: "apple watch band women elegant" },
      { he: "כיסוי טלפון עם רצועת צד", en: "crossbody phone case lanyard" },
    ],
  },
  home: {
    name: "בית ועיצוב",
    keywords: ["candle", "vase", "decor", "lamp", "pillow", "blanket", "mug", "organizer", "storage", "נר", "אגרטל", "מנורה", "כרית", "שמיכה", "ספל", "עיצוב"],
    related: ["wellness", "kitchen", "gifts"],
    ideas: [
      { he: "מנורת לילה ענן / ירח", en: "cloud night light aesthetic" },
      { he: "אגרטל בצורת גוף / אמנותי", en: "aesthetic body vase ceramic" },
      { he: "מפזר ריח אולטראסוני", en: "aroma diffuser wood grain ultrasonic" },
      { he: "שמיכת פליז רכה (Throw)", en: "soft throw blanket boho" },
      { he: "מארגנים שקופים למקרר/ארון", en: "clear storage organizer bins" },
    ],
  },
  kitchen: {
    name: "מטבח",
    keywords: ["kitchen", "cup", "bottle", "tumbler", "coffee", "bento", "lunch", "מטבח", "בקבוק", "כוס", "קפה"],
    related: ["home", "wellness"],
    ideas: [
      { he: "כוס תרמית עם קש וידית", en: "tumbler with handle and straw 40oz" },
      { he: "מקציף חלב חשמלי", en: "milk frother handheld rechargeable" },
      { he: "קופסת אוכל בנטו", en: "bento lunch box cute" },
      { he: "בקבוק מים עם סימון שעות", en: "motivational water bottle time marker" },
    ],
  },
  wellness: {
    name: "בריאות ורוגע",
    keywords: ["yoga", "massage", "fitness", "sleep", "mask", "relax", "posture", "יוגה", "עיסוי", "שינה", "כושר"],
    related: ["beauty", "home", "fashion"],
    ideas: [
      { he: "אקדח עיסוי מיני", en: "mini massage gun" },
      { he: "מסכת שינה תלת-ממדית", en: "3d sleep mask contoured" },
      { he: "גומיות התנגדות בד (Booty bands)", en: "fabric resistance bands set" },
      { he: "כרית חימום לצוואר וכתפיים", en: "neck shoulder heating pad" },
      { he: "מזרן יוגה מעוצב", en: "yoga mat non slip aesthetic" },
    ],
  },
  fashion: {
    name: "אופנה",
    keywords: ["dress", "top", "shirt", "skirt", "pants", "legging", "bikini", "swimsuit", "lingerie", "bra", "pajama", "שמלה", "חולצה", "חצאית", "מכנס", "בגד ים", "פיג'מה"],
    related: ["accessories", "jewelry", "bags", "wellness"],
    ideas: [
      { he: "סט פיג'מה סאטן", en: "satin pajama set women" },
      { he: "טייץ מעצב (Scrunch)", en: "scrunch butt leggings high waist" },
      { he: "קימונו / חלוק חוף", en: "beach kimono cover up" },
      { he: "גרביים נעימות לחורף", en: "fuzzy socks women" },
    ],
  },
  baby: {
    name: "אמא ותינוק",
    keywords: ["baby", "toddler", "kids", "nursing", "stroller", "pacifier", "תינוק", "ילדים", "הנקה", "עגלה", "מוצץ"],
    related: ["home", "wellness", "gifts"],
    ideas: [
      { he: "מארגן לעגלת תינוק", en: "stroller organizer bag" },
      { he: "שרשרת סיליקון ללעיסה", en: "silicone teething necklace mom" },
      { he: "מנורת לילה לחדר תינוק", en: "baby night light projector" },
      { he: "תיק החתלה תרמיל", en: "diaper bag backpack stylish" },
    ],
  },
  pets: {
    name: "חיות מחמד",
    keywords: ["dog", "cat", "pet", "leash", "collar", "כלב", "חתול", "רצועה"],
    related: ["home", "gifts"],
    ideas: [
      { he: "מיטה רכה לחתול/כלב", en: "calming donut pet bed" },
      { he: "מברשת אדים לחתולים", en: "cat steam brush" },
      { he: "בקבוק מים לטיול עם כלב", en: "dog water bottle portable" },
    ],
  },
  tech: {
    name: "גאדג'טים",
    keywords: ["phone", "charger", "earbuds", "headphone", "speaker", "led", "usb", "wireless", "טלפון", "מטען", "אוזניות", "רמקול"],
    related: ["accessories", "home", "travel"],
    ideas: [
      { he: "מטען אלחוטי מעוצב 3-ב-1", en: "3 in 1 wireless charger stand aesthetic" },
      { he: "מדפסת תמונות מיני", en: "mini portable photo printer" },
      { he: "תאורת טבעת לסלפי", en: "selfie ring light clip" },
      { he: "סוללה ניידת קטנה", en: "mini power bank cute" },
    ],
  },
  travel: {
    name: "טיולים ונסיעות",
    keywords: ["travel", "luggage", "passport", "suitcase", "packing", "טיול", "מזוודה", "דרכון"],
    related: ["bags", "beauty", "tech"],
    ideas: [
      { he: "קוביות אריזה למזוודה", en: "packing cubes set" },
      { he: "נרתיק דרכון מעור", en: "passport holder leather women" },
      { he: "בקבוקוני טיפוח לטיסה", en: "travel bottles silicone set" },
      { he: "כרית צוואר מזיכרון", en: "memory foam travel pillow" },
    ],
  },
  gifts: {
    name: "מתנות",
    keywords: ["gift", "personalized", "custom", "box", "מתנה", "מותאם אישית"],
    related: ["jewelry", "home", "beauty"],
    ideas: [
      { he: "מנורת תמונה מותאמת אישית", en: "custom photo lamp 3d" },
      { he: "קופסת מתנה עם פרחים משומרים", en: "preserved rose gift box" },
      { he: "מחזיק מפתחות עם שם", en: "personalized keychain name" },
    ],
  },
  other: { name: "כללי", keywords: [], related: ["gifts", "home"], ideas: [] },
};

// עונתיות לשוק הישראלי (לפי חודש 1–12)
export const SEASONS = [
  { months: [1, 2], he: "יום המשפחה ואהבה (ולנטיין / ט״ו בשבט)", items: [["מתנה זוגית בשבילה", "couple gift for her"], ["שרשרת לב", "heart necklace"], ["דובי ורדים", "rose bear"]] },
  { months: [3, 4], he: "פסח ואביב — ניקיון, אירוח וטיולים", items: [["שמלת אביב פרחונית", "spring dress floral"], ["שמיכת פיקניק", "picnic blanket"], ["מארגני ניקיון", "cleaning organizer"]] },
  { months: [5, 6, 7], he: "קיץ — ים, בריכה ושמש", items: [["תיק קש לים", "beach bag straw"], ["בגד ים", "bikini set"], ["מאוורר צוואר נייד", "portable neck fan"], ["כובע שמש", "sun hat women"]] },
  { months: [8], he: "ט״ו באב וחזרה ללימודים", items: [["ציוד כתיבה אסתטי", "aesthetic stationery"], ["תיק למחשב נייד", "laptop sleeve"], ["תכשיט לב", "heart jewelry"]] },
  { months: [9, 10], he: "ראש השנה וחגי תשרי — מתנות ואירוח", items: [["מארז מתנה", "gift box women"], ["עיצוב שולחן בזהב", "table decor gold"], ["צלוחית דבש קרמיקה", "honey dish ceramic"]] },
  { months: [11], he: "בלאק פריידיי — מבצעים ומתנות לעצמך", items: [["סט כלי יופי", "beauty tool set"], ["גאדג'ט טרנדי", "trending gadget women"]] },
  { months: [12], he: "חנוכה וחורף — חום, נרות ומתנות", items: [["מנורה לחימום נרות", "candle warmer lamp"], ["נעלי בית פרוותיות", "fuzzy slippers"], ["שמיכה חשמלית", "heated blanket"]] },
];

export function classify({ title = "", description = "", sourceCategory = "", tags = [] }) {
  const text = `${title} ${sourceCategory} ${tags.join(" ")} ${description.slice(0, 300)}`.toLowerCase();
  let best = "other";
  let bestScore = 0;
  for (const [key, cat] of Object.entries(CATEGORIES)) {
    let score = 0;
    for (const kw of cat.keywords) {
      if (text.includes(kw)) score += title.toLowerCase().includes(kw) ? 3 : 1;
    }
    if (score > bestScore) {
      best = key;
      bestScore = score;
    }
  }
  return best;
}

export const categoryName = (key) => CATEGORIES[key]?.name || CATEGORIES.other.name;

export function searchLinks(en) {
  const q = encodeURIComponent(en);
  return {
    aliexpress: `https://www.aliexpress.com/w/wholesale-${en.trim().replace(/\s+/g, "-")}.html?SortType=total_tranpro_desc`,
    temu: `https://www.temu.com/search_result.html?search_key=${q}`,
    amazon: `https://www.amazon.com/s?k=${q}`,
    tiktok: `https://www.tiktok.com/search?q=${encodeURIComponent(en + " tiktok made me buy it")}`,
  };
}
