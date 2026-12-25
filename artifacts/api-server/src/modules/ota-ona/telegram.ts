// Ota-onaning Telegrami ↔ farzandining havolasi. Havola almashtirilsa, ulanish ham ishlamay qoladi.
import { query, queryOne } from "../../lib/db.js";
import { tilTayyor, type Til } from "../../lib/til.js";
import { kalitdanId, type Bola } from "./kalit.js";
import { tayyor } from "./schema.js";

export type Farzand = Bola & { havola: string; til: Til };

const BOLA = "u.login, u.full_name, COALESCE(u.class_name, '') AS class_name, u.maktab_id, COALESCE(m.nom, '') AS maktab, COALESCE((SELECT c.til FROM classes c WHERE c.name = u.class_name AND c.maktab_id = u.maktab_id), 'uz') AS til";
const HAVOLA = "ota_ona_havolalar h JOIN users u ON u.login = h.login LEFT JOIN maktablar m ON m.id = u.maktab_id";

/** Shu Telegramga ulangan farzandlar */
export async function farzandlar(tgId: number): Promise<Farzand[]> {
  await Promise.all([tayyor, tilTayyor]);
  return query<Farzand>(
    `SELECT h.id AS havola, ${BOLA} FROM ota_ona_telegram t, ${HAVOLA}
      WHERE t.telegram_id = $1 AND h.id = t.havola_id AND h.bekor IS NULL ORDER BY u.full_name`, [tgId]);
}

/** Havola kaliti bilan ulaydi. Kalit yaroqsiz yoki almashtirilgan bo'lsa — null */
export async function farzandUla(tgId: number, kalit: string): Promise<Farzand | null> {
  await Promise.all([tayyor, tilTayyor]);
  const id = kalitdanId(kalit);
  const bola = id && await queryOne<Farzand>(`SELECT h.id AS havola, ${BOLA} FROM ${HAVOLA} WHERE h.id = $1 AND h.bekor IS NULL`, [id]);
  if (!bola) return null;
  await query("INSERT INTO ota_ona_telegram (telegram_id, havola_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [tgId, id]);
  return bola;
}

export async function otaOnaTelegramlari(login: string): Promise<{ ism: string; telegramlar: number[] }> {
  await tayyor;
  const r = await query<{ telegram_id: number; full_name: string }>(
    `SELECT t.telegram_id, u.full_name FROM ota_ona_havolalar h JOIN ota_ona_telegram t ON t.havola_id = h.id JOIN users u ON u.login = h.login
      WHERE h.login = $1 AND h.bekor IS NULL`, [login]);
  return { ism: r[0]?.full_name ?? "", telegramlar: r.map((x) => Number(x.telegram_id)) };
}
