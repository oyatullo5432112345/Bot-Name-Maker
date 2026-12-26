// Namuna profillar: bosh admin platformani istalgan rol ko'zi bilan ko'radi, haqiqiy odamning sahifasi ochilmaydi.
// Bazaga hech narsa yozilmaydi: profil faqat bir soatlik, faqat ko'radigan token ichida yashaydi.
import { query, queryOne } from "../../lib/db.js";
import { Refusal } from "../../lib/reply-error.js";
import { TUMAN_ROL } from "../tuman/rahbarlar.js";

const NOMLAR: Record<string, string> = {
  student: "O'quvchi", ota_ona: "O'quvchi", teacher: "O'qituvchi", sinf_rahbari: "Sinf rahbari", boshlangich_oqituvchi: "Boshlang'ich o'qituvchi",
  kutubxonachi: "Kutubxonachi", zavuch: "O'quv ishlari mudiri", zam_direktor: "MMTB", director: "Direktor", mudir: "Mudir", [TUMAN_ROL]: "Tuman rahbari",
};
const SINFLI = ["student", "ota_ona", "sinf_rahbari", "boshlangich_oqituvchi"];
const FANLI = ["teacher", "sinf_rahbari", "boshlangich_oqituvchi"];

const BOSHI = "00000000-0000-4000-8000-0000000000";
export const namunami = (u: Record<string, unknown> | null | undefined): boolean => !!u && "_korish" in u && String(u["id"]).startsWith(BOSHI);
/** Namuna sinf rahbarining sinfi: bazada bunday xodim yo'q, sinfi tokenda turadi */
export const namunaSinf = (u: Record<string, unknown> | null | undefined): { id: string; name: string } | null =>
  namunami(u) && u!["role"] !== "student" && u!["class_id"] ? { id: String(u!["class_id"]), name: String(u!["class_name"]) } : null;

interface Sinf { id: string; name: string }
const raqam = (nom: string) => parseInt(nom, 10) || 99;

export async function namunaPayload(rol: string, tanlangan: number | null) {
  const nom = NOMLAR[rol];
  if (!nom || !Object.hasOwn(NOMLAR, rol)) throw new Refusal(400, "Bunday rol yo'q");
  const id = BOSHI + String(Object.keys(NOMLAR).indexOf(rol) + 1).padStart(2, "0");
  const umumiy = { id, full_name: `Namuna ${nom}`, telegram_id: null, pro_expires_at: null };
  if (rol === TUMAN_ROL) return { ...umumiy, role: rol, login: `tuman:${id}`, class_name: null, class_id: null, maktab_id: null };

  // Admin tepada maktab tanlagan bo'lsa o'sha, bo'lmasa o'quvchisi eng ko'p maktab
  const mid = (await queryOne<{ id: number }>(
    `SELECT m.id FROM maktablar m WHERE m.deleted_at IS NULL AND ($1::int IS NULL OR m.id = $1)
      ORDER BY (SELECT COUNT(*) FROM users u WHERE u.maktab_id = m.id) DESC, m.id LIMIT 1`, [tanlangan]))?.id;
  if (!mid) throw new Refusal(409, "Avval maktab qo'shing");
  let sinf: Sinf | null = null;
  if (SINFLI.includes(rol)) {
    const boshlangich = rol === "boshlangich_oqituvchi";
    const mos = (await query<Sinf>(
      `SELECT c.id::text AS id, c.name FROM classes c WHERE c.maktab_id = $1 AND c.name <> ''
        ORDER BY (SELECT COUNT(*) FROM users u WHERE u.maktab_id = c.maktab_id AND u.class_name = c.name) DESC, c.name`, [mid]));
    sinf = mos.find((s) => boshlangich === raqam(s.name) <= 4) ?? mos[0] ?? null;
    if (!sinf) throw new Refusal(409, "Bu maktabda sinf yo'q");
  }
  const fan = FANLI.includes(rol) ? await queryOne<{ subject: string }>(
    `SELECT t.subject FROM timetable t JOIN classes c ON c.id = t.class_id WHERE c.maktab_id = $1 AND ($2::text IS NULL OR c.id::text = $2)
      GROUP BY t.subject ORDER BY COUNT(*) DESC, t.subject LIMIT 1`, [mid, sinf?.id ?? null]) : null;
  return {
    ...umumiy, role: rol === "ota_ona" ? "student" : rol, login: `namuna:${rol}`, class_name: sinf?.name ?? null, class_id: sinf?.id ?? null, maktab_id: mid,
    ...(FANLI.includes(rol) ? { subjects: [fan?.subject ?? "Matematika"], can_teach: true } : {}), ...(rol === "ota_ona" ? { _otaOna: true } : {}),
  };
}
