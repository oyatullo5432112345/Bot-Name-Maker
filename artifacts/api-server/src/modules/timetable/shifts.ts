// Maktab smenalari: nechta, qachon boshlanadi va tugaydi. Smena vaqtini hamma joy shu yerdan oladi.
import { query, queryOne } from "../../lib/db.js";
import { getSettings, type FaceSettings } from "../faceid/settings.js";

export interface Shift { start: string; end: string | null }
export interface SchoolShifts { two: boolean; first: Shift; second: Shift | null }

const SECOND_START = "13:00";

/**
 * Vaqt manbasi: maktab belgilagan smena vaqti → Face ID sozlamasi → 2-smena uchun 13:00.
 * 2-smenaning tugashi belgilanmagan bo'lsa null: uni maktab rahbariyati dars jadvaliga qarab qo'yadi.
 */
export async function schoolShifts(mid: number | null): Promise<SchoolShifts> {
  const [m, face] = await Promise.all([
    // to_jsonb: 024-migratsiya hali ishga tushmagan bazada ham xato bermaydi
    queryOne<{ two: boolean; s1: string | null; e1: string | null; s2: string | null; e2: string | null }>(
      `SELECT COALESCE(ikki_smena, FALSE) AS two,
              to_jsonb(m)->>'smena1_boshi' AS s1, to_jsonb(m)->>'smena1_oxiri' AS e1,
              to_jsonb(m)->>'smena2_boshi' AS s2, to_jsonb(m)->>'smena2_oxiri' AS e2
         FROM maktablar m WHERE id = $1`, [mid]),
    getSettings(mid, 1),
  ]);
  // Bir smenali maktabda smena sozlamasi emas, maktabning umumiy sozlamasi ishlaydi
  const one = m?.two ? face : await getSettings(mid);
  const first: Shift = { start: m?.s1 || one.late_after, end: m?.e1 || one.default_end };
  if (!m?.two) return { two: false, first, second: null };

  const [saved] = await query<{ data: Partial<FaceSettings> }>(
    "SELECT data FROM face_settings_school WHERE maktab_id = $1 AND smena = 2", [mid]);
  const start2 = saved?.data?.late_after;
  // Ba'zi maktabda 2-smena sozlamasiga 1-smenaning vaqti saqlanib qolgan — u hisobga olinmaydi
  const real = !!start2 && start2 > first.start;
  const start = m.s2 || (real ? start2 : SECOND_START);
  const end = m.e2 || (real ? saved?.data?.default_end : null) || null;
  return { two: true, first, second: { start, end: end && end > start ? end : null } };
}
