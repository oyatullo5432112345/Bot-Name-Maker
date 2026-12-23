// Do'kon mahsulotlari va o'quvchining ko'rinishi (ramka, fon, emoji, reytingda yuqorida turish).
//   Tanlangan tur shop_purchases.item_id ichida turadi: "profile_bg:okean". Eng so'nggi xarid amal qiladi.
import { query, type Db } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";

export interface ShopItem { id: string; name: string; cost: number; emoji: string; hint: string; options: string[] }

export const BOOST_DAYS = 7;

export const SHOP_ITEMS: ShopItem[] = [
  { id: "profile_frame", name: "Maxsus profil ramkasi", cost: 100, emoji: "🖼️", hint: "Profil va reytingda ko'rinadi", options: ["oltin", "neon", "olov"] },
  { id: "profile_bg", name: "Profil fon rangi", cost: 80, emoji: "🎨", hint: "Profil va reytingda ko'rinadi", options: ["okean", "binafsha", "zumrad", "shafaq"] },
  { id: "emoji_badge", name: "Maxsus emoji badge", cost: 50, emoji: "😎", hint: "Ismingiz yonida turadi", options: ["😎", "🦁", "🚀", "⚽", "🎨", "🐼", "⭐", "🎧"] },
  { id: "reyting_boost", name: "1 hafta reytingda yuqorida turish", cost: 200, emoji: "📈", hint: "Qatoringiz 7 kun ro'yxat boshida turadi, o'rningiz o'zgarmaydi", options: [] },
];

export interface Look { frame: string | null; bg: string | null; emoji: string | null; boost_until: string | null }

export const NEW_YEAR_SOURCE = "new_year";
const KEYS = { profile_frame: "frame", profile_bg: "bg", emoji_badge: "emoji" } as const;

/** O'quvchilarning hozirgi ko'rinishi. Yangi yil sovg'asini ochgan o'quvchida "qor" ramkasi bo'ladi. */
export async function getLooks(logins: string[], db: Db = query): Promise<Map<string, Look>> {
  const looks = new Map<string, Look>(logins.map((l) => [l, { frame: null, bg: null, emoji: null, boost_until: null }]));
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
    else look[KEYS[b.item as keyof typeof KEYS]] = b.option || SHOP_ITEMS.find((i) => i.id === b.item)!.options[0]!;
  }
  const gifted = await db<{ login: string }>(
    "SELECT DISTINCT user_login AS login FROM tanga_logs WHERE user_login = ANY($1) AND source = $2", [logins, NEW_YEAR_SOURCE]);
  for (const { login } of gifted) looks.get(login)!.frame ??= "qor";
  return looks;
}

export async function getLook(login: string, db?: Db): Promise<Look> {
  return (await getLooks([login], db)).get(login)!;
}
