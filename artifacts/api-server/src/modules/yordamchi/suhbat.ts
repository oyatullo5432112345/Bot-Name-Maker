// Savolga platformaning o'zi javob beradi, savol ham, javob ham suhbatda saqlanadi. Odam qanoatlanmasa, tugma bilan adminga o'tadi. Sayt ham, bot ham shundan foydalanadi.
import { query, queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import type { Til } from "../../lib/til.js";
import { addSupportMessage, supportTayyor } from "../announcements/support.js";
import { TAKROR } from "./bilim.js";
import { savolgaJavob, type Topildi } from "./topish.js";

export interface Shaxs { id: string; name: string; role: string }

const yoz = (p: Shaxs, matn: string, javob: boolean, mavzu: string) => query(
  `INSERT INTO support_messages (user_id, user_name, user_role, message, is_from_admin, is_read, yordamchi, mavzu) VALUES ($1, $2, $3, $4, $5, TRUE, TRUE, $6)`,
  [p.id, p.name, p.role, matn, javob, mavzu]);

/** Suhbat hozir admin bilanmi: javob kutilyapti yoki admin oxirgi bir kunda yozgan */
export async function adminBilanmi(id: string): Promise<boolean> {
  await supportTayyor;
  const r = await queryOne<{ admin: boolean }>(
    `SELECT NOT yordamchi AND (NOT is_from_admin OR created_at > NOW() - INTERVAL '1 day') AS admin
       FROM support_messages WHERE user_id = $1 AND mavzu <> 'xavfli' ORDER BY created_at DESC LIMIT 1`, [id]);
  return !!r?.admin;
}

export async function yordamchiJavob(p: Shaxs, savol: string, til: Til = "uz"): Promise<Topildi> {
  await supportTayyor;
  const j = savolgaJavob(savol, p.role, til);
  if (j.xavfli) {
    // Bu xabar odamga boradi, javob esa darrov ko'rinadi
    await addSupportMessage(p.id, p.name, p.role, savol, false);
    await addSupportMessage(p.id, p.name, p.role, j.matn, true, "xavfli");
    return j;
  }
  const oldin = await queryOne<{ mavzu: string }>(
    "SELECT mavzu FROM support_messages WHERE user_id = $1 AND yordamchi AND is_from_admin AND created_at > NOW() - INTERVAL '1 hour' ORDER BY created_at DESC LIMIT 1", [p.id]);
  if (oldin?.mavzu === j.mavzu && !["topilmadi", "salom", "rahmat"].includes(j.mavzu)) { j.matn = TAKROR[j.til]; delete j.yol; }
  await yoz(p, savol, false, "");
  await yoz(p, j.matn, true, j.mavzu);
  return j;
}

/** "Admin bilan bog'lanish" bosilganda adminga boradigan matn: oxirgi savoli. Savol yozmagan bo'lsa null */
export async function oxirgiSavol(id: string): Promise<string | null> {
  await supportTayyor;
  const r = await queryOne<{ message: string }>(
    "SELECT message FROM support_messages WHERE user_id = $1 AND yordamchi AND NOT is_from_admin ORDER BY created_at DESC LIMIT 1", [id]);
  return r ? `Admin javob bersin: ${r.message}` : null;
}

/** Admin uchun: platforma javob bergan savollar, 30 kunlik */
export async function avtoSavollar(holat: string) {
  await supportTayyor;
  const HAMMASI = `SELECT q.id, q.user_name, q.user_role, q.message AS savol, q.created_at, j.message AS javob, j.mavzu, COALESCE(k.mavzu = 'adminga', FALSE) AS adminga
      FROM support_messages q
      JOIN LATERAL (SELECT message, mavzu, created_at FROM support_messages j WHERE j.user_id = q.user_id AND j.yordamchi AND j.is_from_admin AND j.created_at >= q.created_at ORDER BY j.created_at LIMIT 1) j ON TRUE
      LEFT JOIN LATERAL (SELECT mavzu FROM support_messages k WHERE k.user_id = q.user_id AND k.created_at > j.created_at ORDER BY k.created_at LIMIT 1) k ON TRUE
     WHERE q.yordamchi AND NOT q.is_from_admin AND q.created_at > NOW() - INTERVAL '30 days' AND j.mavzu NOT IN ('salom', 'rahmat')`;
  const [savollar, soni] = await Promise.all([
    query(`SELECT id, user_name, user_role, savol, javob, mavzu, adminga, ${isoUtc("created_at")} AS vaqt FROM (${HAMMASI}) h
            WHERE $1 = '' OR ($1 = 'topilmadi' AND mavzu = 'topilmadi') OR ($1 = 'adminga' AND adminga) ORDER BY h.created_at DESC LIMIT 200`, [holat]),
    queryOne(`SELECT COUNT(*)::int AS jami, COUNT(*) FILTER (WHERE mavzu = 'topilmadi')::int AS topilmadi, COUNT(*) FILTER (WHERE adminga)::int AS adminga FROM (${HAMMASI}) h`),
  ]);
  return { savollar, soni };
}
