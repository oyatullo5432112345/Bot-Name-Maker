// Tanga hisobi: balans, unvonlar va tanga yozuvlari. Endpoint yo'q — o'yinlar shundan foydalanadi.
//   Balans = baho tangasi + bonuslar (tanga_logs) − sarflangan (shop_purchases: do'kon va o'yinlar)
import { inTransaction, query, type Db } from "../../lib/db.js";

export interface Unvon {
  id: string;
  title: string;
  emoji: string;
  min_tanga: number;
  color: string;
  description: string;
  special?: string;
}

export const UNVONLAR: Unvon[] = [
  { id: "boshlangich",      title: "Boshlang'ich",      emoji: "🧭", min_tanga: 0,    color: "#B45309", description: "Ilm va kashfiyotlar yo'liga ilk qadam" },
  { id: "zukko",            title: "Zukko",             emoji: "✨", min_tanga: 30,   color: "#EA580C", description: "Bilimga chanqoq va tezkor fikrlovchi" },
  { id: "intiluvchan",      title: "Intiluvchan",       emoji: "🔥", min_tanga: 80,   color: "#64748B", description: "Har kuni o'z ustida ishlovchi o'quvchi" },
  { id: "tafakkur_sohibi",  title: "Tafakkur Sohibi",   emoji: "🧠", min_tanga: 150,  color: "#22D3EE", description: "Profilda maxsus kumush ramka" },
  { id: "ilgor",            title: "Ilg'or",            emoji: "⚡", min_tanga: 250,  color: "#34D399", description: "Reyting jadvalida maxsus nishon" },
  { id: "alloma",           title: "Alloma",            emoji: "📚", min_tanga: 400,  color: "#14B8A6", description: "Kitobsevar va chuqur bilim egasi" },
  { id: "zafarli",          title: "Zafarli",           emoji: "🏅", min_tanga: 600,  color: "#3B82F6", description: "Bellashuv va olimpiadalar ishtirokchisi", special: "olimpiada" },
  { id: "ustoz_daraja",     title: "Ustoz Daraja",      emoji: "🎓", min_tanga: 900,  color: "#6366F1", description: "Profil atrofida nurli safir halqa" },
  { id: "sinf_yetakchisi",  title: "Sinf Yetakchisi",   emoji: "⭐", min_tanga: 1300, color: "#F59E0B", description: "Sinfning eng faol va namunali a'zosi" },
  { id: "maktab_akademigi", title: "Maktab Akademigi",  emoji: "🏛️", min_tanga: 2000, color: "#EAB308", description: "Maktab shon-sharaf zaliga kiritilgan" },
  { id: "tuman_chempioni",  title: "Tuman Chempioni",   emoji: "🏆", min_tanga: 3000, color: "#E11D48", description: "Tuman miqyosidagi g'oliblik maqomi", special: "tuman" },
  { id: "olimp_choqqisi",   title: "Olimp Cho'qqisi",   emoji: "⛰️", min_tanga: 5000, color: "#A855F7", description: "Respublika darajasidagi yuksak natija" },
  { id: "buyuk_afsona",     title: "Buyuk Afsona",      emoji: "👑", min_tanga: 8000, color: "#F43F5E", description: "Eng oliy maqom — platforma faxri" },
];

export function getUnvon(totalTanga: number, hasOlimp = false): Unvon {
  let best = UNVONLAR[0]!;
  for (const u of UNVONLAR) {
    if (u.special === "olimpiada" && !hasOlimp) continue;
    if (totalTanga >= u.min_tanga) best = u;
    else break;
  }
  return best;
}

// Kunlik 5 ta dars bahosining o'rtachasi bo'yicha tanga
export const GRADE_COINS_PER_DAY = `
  SELECT student_login AS login,
         CASE WHEN SUM(grade) >= 22.5 THEN 15
              WHEN SUM(grade) >= 20   THEN 10
              WHEN SUM(grade) >= 17.5 THEN 6
              WHEN SUM(grade) >= 15   THEN 3
              ELSE 0 END AS coins
    FROM grades
   GROUP BY student_login, DATE(created_at AT TIME ZONE 'Asia/Tashkent')`;

export interface Balance { grade: number; bonus: number; spent: number; total: number }

export async function getBalance(login: string, db: Db = query): Promise<Balance> {
  const [row] = await db<{ grade: number; bonus: number; spent: number }>(
    `SELECT (SELECT COALESCE(SUM(coins), 0)::int  FROM (${GRADE_COINS_PER_DAY}) d WHERE d.login = $1) AS grade,
            (SELECT COALESCE(SUM(amount), 0)::int FROM tanga_logs     WHERE user_login = $1) AS bonus,
            (SELECT COALESCE(SUM(cost), 0)::int   FROM shop_purchases WHERE user_login = $1) AS spent`,
    [login]
  );
  const { grade, bonus, spent } = row!;
  return { grade, bonus, spent, total: grade + bonus - spent };
}

/**
 * Bitta foydalanuvchining tanga amallarini navbat bilan bajaradi.
 * Tugma ikki marta tez bosilsa ham tanga ikki marta yechilmaydi yoki berilmaydi.
 */
export function withWallet<R>(login: string, fn: (db: Db) => Promise<R>): Promise<R> {
  return inTransaction(async (db) => {
    await db("SELECT pg_advisory_xact_lock(hashtext($1))", [`tanga:${login}`]);
    return fn(db);
  });
}

export async function addCoins(db: Db, login: string, amount: number, reason: string, source: string, school: number | null): Promise<void> {
  await db("INSERT INTO tanga_logs (user_login, amount, reason, source, maktab_id) VALUES ($1, $2, $3, $4, $5)",
    [login, amount, reason, source, school ?? 3]);
}

export async function spendCoins(db: Db, login: string, itemId: string, itemName: string, cost: number, school: number | null): Promise<void> {
  await db("INSERT INTO shop_purchases (user_login, item_id, item_name, cost, maktab_id) VALUES ($1, $2, $3, $4, $5)",
    [login, itemId, itemName, cost, school ?? 3]);
}
