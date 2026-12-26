// Do'kon mahsulotlari va o'quvchining ko'rinishi (ramka, fon, emoji, reytingda yuqorida turish).
//   Tanlangan tur shop_purchases.item_id ichida turadi: "profile_bg:okean". Eng so'nggi yozuv amal qiladi.
//   Olingan bezak doim o'quvchida qoladi: qayta taqish yoki yechish 0 tangalik yozuv bilan belgilanadi ("profile_frame:yoq").
import { query, type Db } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { prolar } from "../tolov/pro.js";

export interface ShopItem { id: string; name: string; cost: number; hint: string; options: string[]; /** Turi bo'yicha narx; yo'q bo'lsa `cost` */ narxlar?: Record<string, number> }

export const BOOST_DAYS = 7;

export const SHOP_ITEMS: ShopItem[] = [
  { id: "profile_frame", name: "Ramka", cost: 100, hint: "Suratingiz atrofida va reytingda turadi", options: ["gulchambar", "muz", "atlas", "kosmos", "olmos", "toj", "oltin", "neon", "olov"],
    narxlar: { gulchambar: 200, muz: 200, atlas: 250, kosmos: 300, olmos: 400, toj: 500 } },
  { id: "profile_bg", name: "Fon", cost: 80, hint: "Profilingiz va reytingdagi qatoringiz foni", options: ["koshin", "atlas", "togtong", "galaktika", "dengiz", "bahor", "okean", "binafsha", "zumrad", "shafaq"],
    narxlar: { koshin: 250, atlas: 200, togtong: 200, galaktika: 250, dengiz: 200, bahor: 200 } },
  { id: "emoji_badge", name: "Belgi", cost: 50, hint: "Ismingiz yonida turadi", options: ["😎", "🦁", "🚀", "⚽", "🎨", "🐼", "⭐", "🎧"] },
  { id: "reyting_boost", name: "1 hafta reytingda yuqorida turish", cost: 200, hint: "Qatoringiz 7 kun ro'yxat boshida turadi, o'rningiz o'zgarmaydi", options: [] },
];
export const narxi = (item: ShopItem, tur: string): number => item.narxlar?.[tur] ?? item.cost;

export interface Look { frame: string | null; bg: string | null; emoji: string | null; boost_until: string | null; pro: boolean }

export const NEW_YEAR_SOURCE = "new_year";
export const YOQ = "yoq";
export const KEYS = { profile_frame: "frame", profile_bg: "bg", emoji_badge: "emoji" } as const;

/** O'quvchilarning hozirgi ko'rinishi. Yangi yil sovg'asini ochgan o'quvchida "qor" ramkasi bo'ladi. */
export async function getLooks(logins: string[], db: Db = query): Promise<Map<string, Look>> {
  const looks = new Map<string, Look>(logins.map((l) => [l, { frame: null, bg: null, emoji: null, boost_until: null, pro: false }]));
  const bought = await db<{ login: string; item: string; option: string; until: string; active: boolean }>(
    `SELECT DISTINCT ON (user_login, split_part(item_id, ':', 1))
            user_login AS login, split_part(item_id, ':', 1) AS item, split_part(item_id, ':', 2) AS option,
            ${isoUtc(`(created_at + make_interval(days => ${BOOST_DAYS}))`)} AS until,
            created_at + make_interval(days => ${BOOST_DAYS}) > NOW() AS active
       FROM shop_purchases
      WHERE user_login = ANY($1) AND split_part(item_id, ':', 1) = ANY($2)
      ORDER BY user_login, split_part(item_id, ':', 1), created_at DESC`,
    [logins, SHOP_ITEMS.map((i) => i.id)]
  );
  for (const b of bought) {
    const look = looks.get(b.login)!;
    if (b.item === "reyting_boost") look.boost_until = b.active ? b.until : null;
    else look[KEYS[b.item as keyof typeof KEYS]] = b.option || (b.item === "profile_frame" ? "oltin" : b.item === "profile_bg" ? "okean" : "😎"); // turi yozilmagan eski xaridlar
  }
  for (const login of await sovgaOlganlar(logins, db)) looks.get(login)!.frame ??= "qor";
  for (const login of await prolar(logins, db)) looks.get(login)!.pro = true;
  for (const look of looks.values()) for (const k of ["frame", "bg", "emoji"] as const) if (look[k] === YOQ) look[k] = null;
  return looks;
}

const sovgaOlganlar = async (logins: string[], db: Db): Promise<string[]> =>
  (await db<{ login: string }>("SELECT DISTINCT user_login AS login FROM tanga_logs WHERE user_login = ANY($1) AND source = $2", [logins, NEW_YEAR_SOURCE])).map((r) => r.login);

export async function getLook(login: string, db?: Db): Promise<Look> {
  return (await getLooks([login], db)).get(login)!;
}

/** Olingan bezaklar: "profile_frame:olmos". Yangi yil sovg'asidagi qor ramkasi ham kiradi */
export async function olinganlar(login: string, db: Db = query): Promise<Set<string>> {
  const r = await db<{ item_id: string }>("SELECT DISTINCT item_id FROM shop_purchases WHERE user_login = $1 AND split_part(item_id, ':', 1) = ANY($2)", [login, Object.keys(KEYS)]);
  const bor = new Set(r.map((x) => (x.item_id === "profile_frame" ? "profile_frame:oltin" : x.item_id === "profile_bg" ? "profile_bg:okean" : x.item_id === "emoji_badge" ? "emoji_badge:😎" : x.item_id)));
  if ((await sovgaOlganlar([login], db)).length) bor.add("profile_frame:qor");
  for (const k of Object.keys(KEYS)) bor.delete(`${k}:${YOQ}`);
  return bor;
}
