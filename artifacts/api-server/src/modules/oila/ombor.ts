// Oilalar ombori: a'zolar, birlashtirish va qarindoshlarni ismidan topish.
import { query, type Db } from "../../lib/db.js";
import { ismKaliti, ismTozala } from "../../lib/ism.js";
import { logger } from "../../lib/logger.js";
import { tayyor as arxivTayyor } from "../arxiv/ombor.js";

// migrations/047_oila.sql bilan bir xil
export const tayyor = arxivTayyor.then(() => query(`
CREATE TABLE IF NOT EXISTS oila_azolari (
  id         UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  oila       UUID        NOT NULL,
  tur        TEXT        NOT NULL CHECK (tur IN ('oquvchi', 'xodim', 'tashqi')),
  shaxs      UUID,
  ism        TEXT        NOT NULL DEFAULT '',
  telefon    TEXT        NOT NULL DEFAULT '',
  aloqa      TEXT        NOT NULL DEFAULT '',
  kim        TEXT        NOT NULL DEFAULT '',
  qoshildi   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ochirildi  TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS oila_shaxs ON oila_azolari (shaxs) WHERE ochirildi IS NULL AND shaxs IS NOT NULL;
CREATE INDEX IF NOT EXISTS oila_raqam ON oila_azolari (oila) WHERE ochirildi IS NULL;
-- "Qarindosh emas" deyilgan takliflar qayta chiqmaydi
CREATE TABLE IF NOT EXISTS oila_rad (
  kalit  TEXT        PRIMARY KEY,
  kim    TEXT        NOT NULL DEFAULT '',
  vaqt   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`)).catch((err) => logger.error({ err }, "oila jadvallarini yaratishda xato"));

export const ALOQALAR = ["Ota", "Ona", "Farzand", "Aka", "Opa", "Uka", "Singil", "Bobo", "Buvi", "Vasiy", "Qarindosh"];
export type ShaxsTuri = "oquvchi" | "xodim";
export interface Shaxs { tur: ShaxsTuri; id: string; aloqa: string }

export interface Azo { id: string; tur: ShaxsTuri | "tashqi"; shaxs: string | null; ism: string; izoh: string; telefon: string; aloqa: string; faol: boolean; login: string | null }
/** Shu odamning oilasi (o'zi ham ichida). Oilasi bo'lmasa bo'sh */
export async function oilasi(shaxs: string): Promise<Azo[]> {
  await tayyor;
  return query<Azo>(
    `SELECT a.id::text AS id, a.tur, a.shaxs::text AS shaxs, COALESCE(u.full_name, s.full_name, x.full_name, a.ism) AS ism,
            COALESCE(u.class_name, x.sinf, '') AS izoh, COALESCE(NULLIF(a.telefon, ''), u.phone_number, '') AS telefon, a.aloqa,
            (u.id IS NOT NULL OR s.id IS NOT NULL OR a.tur = 'tashqi') AS faol, u.login
       FROM oila_azolari a LEFT JOIN users u ON a.tur = 'oquvchi' AND u.id = a.shaxs LEFT JOIN staff s ON a.tur = 'xodim' AND s.id = a.shaxs
       LEFT JOIN arxiv x ON x.id = a.shaxs AND x.tiklandi IS NULL
      WHERE a.ochirildi IS NULL AND a.oila = (SELECT oila FROM oila_azolari WHERE shaxs::text = $1 AND ochirildi IS NULL)
      ORDER BY (a.tur = 'oquvchi'), a.qoshildi, 4`, [shaxs]);
}

/** Hammasini bitta oilaga yig'adi; oldin alohida oilalarda bo'lsa ular birlashadi. Oila raqamini qaytaradi */
export async function birlashtir(db: Db, odamlar: Shaxs[], kim: string): Promise<string> {
  const ids = odamlar.map((o) => o.id);
  await db("SELECT pg_advisory_xact_lock(hashtext('oila'))"); // ikki kishi bir vaqtda qo'shsa oila ikkiga bo'linmasin
  const bor = await db<{ oila: string }>("SELECT DISTINCT oila::text AS oila FROM oila_azolari WHERE shaxs::text = ANY($1) AND ochirildi IS NULL", [ids]);
  const oila = bor[0]?.oila ?? (await db<{ id: string }>("SELECT gen_random_uuid()::text AS id"))[0]!.id;
  if (bor.length > 1) await db("UPDATE oila_azolari SET oila = $1 WHERE oila::text = ANY($2) AND ochirildi IS NULL", [oila, bor.map((b) => b.oila)]);
  for (const o of odamlar) {
    await db("INSERT INTO oila_azolari (oila, tur, shaxs, aloqa, kim) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (shaxs) WHERE ochirildi IS NULL AND shaxs IS NOT NULL DO NOTHING",
      [oila, o.tur, o.id, o.aloqa, kim]);
  }
  return oila;
}

export interface Taklif { kalit: string; sabab: string; azolar: { tur: ShaxsTuri; id: string; ism: string; izoh: string; aloqa: string }[] }
/** Karimov va Karimova bir xil */
const urug = (familiya: string): string => familiya.replace(/(ov|ev)a$/, "$1").replace(/^(.*in)a$/, "$1");

/**
 * Bir maktabdagi ehtimoliy qarindoshlar: familiyasi va otasining ismi bir xil o'quvchilar, telefoni bir xillar,
 * hamda ismi va familiyasi shu otaga mos keladigan xodim. Faqat taklif: tasdiqlanmaguncha hech narsa bog'lanmaydi.
 */
export async function takliflar(mid: number): Promise<Taklif[]> {
  await tayyor;
  const [oquvchilar, xodimlar, bor, rad] = await Promise.all([
    query<{ id: string; full_name: string; class_name: string; tel: string }>(
      "SELECT id::text AS id, full_name, class_name, right(regexp_replace(phone_number, '\\D', '', 'g'), 9) AS tel FROM users WHERE maktab_id = $1 ORDER BY class_name, full_name", [mid]),
    query<{ id: string; full_name: string }>("SELECT id::text AS id, full_name FROM staff WHERE maktab_id = $1 AND role <> 'admin'", [mid]),
    query<{ shaxs: string; oila: string }>("SELECT shaxs::text AS shaxs, oila::text AS oila FROM oila_azolari WHERE ochirildi IS NULL AND shaxs IS NOT NULL"),
    query<{ kalit: string }>("SELECT kalit FROM oila_rad"),
  ]);
  const oila = new Map(bor.map((b) => [b.shaxs, b.oila])), radlar = new Set(rad.map((r) => r.kalit));
  const guruh = new Map<string, { sabab: string; azolar: Taklif["azolar"] }>();
  const qosh = (k: string, sabab: string, a: Taklif["azolar"][number]) => {
    const g = guruh.get(k) ?? { sabab, azolar: [] };
    g.azolar.push(a); guruh.set(k, g);
  };
  for (const o of oquvchilar) {
    const w = ismKaliti(o.full_name), a = { tur: "oquvchi" as const, id: o.id, ism: o.full_name, izoh: o.class_name, aloqa: "Farzand" };
    if (w.length === 3 && / (o'g'li|qizi)$/.test(ismTozala(o.full_name))) qosh(`${urug(w[0]!)} ${w[2]}`, "Familiyasi va otasining ismi bir xil", a);
    if (o.tel.length === 9) qosh(`tel ${o.tel}`, "Telefon raqami bir xil", a);
  }
  for (const x of xodimlar) {
    const w = ismKaliti(x.full_name);
    const g = w.length >= 2 && guruh.get(`${urug(w[0]!)} ${w[1]}`);
    if (g) { g.sabab = "Ismi va familiyasi otasinikiga mos"; g.azolar.unshift({ tur: "xodim", id: x.id, ism: x.full_name, izoh: "Xodim", aloqa: "Ota" }); }
  }
  const natija: Taklif[] = [], korilgan = new Set<string>();
  for (const { sabab, azolar } of guruh.values()) {
    if (azolar.length < 2 || azolar.length > 8) continue; // juda ko'p bo'lsa umumiy ism yoki maktab telefoni
    const kalit = azolar.map((a) => a.id).sort().join(",");
    const oilalar = new Set(azolar.map((a) => oila.get(a.id) ?? a.id));
    if (oilalar.size === 1 || radlar.has(kalit) || korilgan.has(kalit)) continue;
    korilgan.add(kalit);
    natija.push({ kalit, sabab, azolar });
  }
  return natija;
}
