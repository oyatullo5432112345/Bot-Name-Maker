// Sertifikat: faqat o'z roli bo'yicha hamma modulni tugatgan odamga bitta beriladi.
import { lotin } from "../../lib/ism.js";
import { randomBytes } from "node:crypto";
import { inTransaction, query, queryOne, type Db } from "../../lib/db.js";
import { sertifikatRasmi } from "../../lib/certificate-generator.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { MODULLAR } from "./modullar.js";
import { tekshirManzili } from "./tekshir.routes.js";
import type { CourseRole } from "./course.js";

export interface Oluvchi { login: string; fullName: string; school: number | null; course: CourseRole }

/** Roli bo'yicha tugatilgan modullar IDsi */
export async function tugatilgan(login: string, rol: CourseRole, db: Db = query): Promise<string[]> {
  const rows = await db<{ modul_id: string }>("SELECT modul_id FROM kurs_modul_sertifikatlar WHERE login = $1 AND modul_id = ANY($2)", [login, MODULLAR[rol].map((m) => m.id)]);
  return rows.map((r) => r.modul_id);
}

/** Hamma modul tugagan bo'lsa sertifikatni yozadi (bir marta). Tugamagan bo'lsa hech narsa qilmaydi */
export async function sertifikatBer(db: Db, u: Oluvchi): Promise<void> {
  if ((await tugatilgan(u.login, u.course, db)).length < MODULLAR[u.course].length) return;
  await db(
    `INSERT INTO kurs_sertifikatlar (login, kurs_rol, ism, maktab_id, kod) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (login, kurs_rol) DO NOTHING`,
    [u.login, u.course, u.fullName, u.school ?? 3, randomBytes(5).toString("hex").toUpperCase()]);
}

const olgani = (u: Oluvchi) => queryOne<{ kod: string; berilgan: string }>(
  `SELECT kod, ${isoUtc("berilgan")} AS berilgan FROM kurs_sertifikatlar WHERE login = $1 AND kurs_rol = $2`, [u.login, u.course]);

/**
 * Olingan sertifikat. Modullari tugamagan odamga eski (umumiy test bo'yicha olingan) sertifikati ham ko'rsatilmaydi:
 * rasmda "hamma modulini tugatdi" deb yozilgan. Yozuvi bazada qoladi, modullar tugagach yana ko'rinadi.
 * Bu tartibdan oldin hamma modulni tugatganlarga sertifikat shu yerda yoziladi.
 */
export async function sertifikat(u: Oluvchi): Promise<{ kod: string; berilgan: string } | null> {
  if ((await tugatilgan(u.login, u.course)).length < MODULLAR[u.course].length) return null;
  const bor = await olgani(u);
  if (bor) return bor;
  await inTransaction((db) => sertifikatBer(db, u));
  return (await olgani(u)) ?? null;
}

export async function sertifikatFayli(u: Oluvchi): Promise<{ kod: string; rasm: Buffer } | null> {
  if (!(await sertifikat(u))) return null;
  const s = await queryOne<{ ism: string; sana: string; kod: string; maktab: string | null; tuman: string | null }>(
    `SELECT c.ism, c.kod, m.nom AS maktab, m.tuman, to_char(c.berilgan AT TIME ZONE 'Asia/Tashkent', 'DD.MM.YYYY') AS sana
       FROM kurs_sertifikatlar c LEFT JOIN maktablar m ON m.id = c.maktab_id WHERE c.login = $1 AND c.kurs_rol = $2`, [u.login, u.course]);
  if (!s) return null;
  const rasm = await sertifikatRasmi({
    ism: s.ism, rol: u.course, sana: s.sana, maktab: s.maktab ?? "Ta'lim platformasi", tuman: s.tuman && lotin(s.tuman),
    modullar: MODULLAR[u.course].map((m) => m.nom), kod: s.kod, tekshir: tekshirManzili(s.kod),
  });
  return { kod: s.kod, rasm };
}
