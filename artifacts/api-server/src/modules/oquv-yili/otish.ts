// O'quv yili almashishi: 11-sinf arxivga, 9-sinfdan kollejga chiqadiganlar arxivga, qolgan hamma bir sinf yuqoriga.
// Sinf yozuvi (id) o'zgarmaydi, faqat nomi: rahbari, surati va Telegram guruhi sinf bilan birga ko'chadi.
import { inTransaction, query, queryOne, type Db } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";
import { uzToday } from "../../lib/tatil.js";
import { arxivla, tayyor as arxivTayyor, tikla } from "../arxiv/ombor.js";
import { bekorQil, eskiTokenlarniYop, qaytaOch } from "../auth/session.js";

// migrations/046_oquv_yili.sql bilan bir xil
export const tayyor = arxivTayyor.then(() => query(`
CREATE TABLE IF NOT EXISTS oquv_yili_otish (
  maktab_id   INT         NOT NULL,
  oquv_yili   INT         NOT NULL,
  vaqt        TIMESTAMPTZ NOT NULL,
  kim         TEXT        NOT NULL DEFAULT '',
  hisob       JSONB       NOT NULL DEFAULT '{}',
  nusxa       JSONB       NOT NULL DEFAULT '{}',
  qaytarildi  TIMESTAMPTZ,
  PRIMARY KEY (maktab_id, oquv_yili)
);
-- 9-sinfdan keyin kollej yoki litseyga chiqadigan o'quvchilar
CREATE TABLE IF NOT EXISTS kollej_belgi (
  user_id     UUID        PRIMARY KEY,
  oquv_yili   INT         NOT NULL,
  kim         TEXT        NOT NULL DEFAULT '',
  vaqt        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`)).then(async () => {
  for (const r of await query<{ maktab_id: number; ms: number }>("SELECT maktab_id, (EXTRACT(EPOCH FROM MAX(GREATEST(vaqt, qaytarildi))) * 1000)::float8 AS ms FROM oquv_yili_otish GROUP BY 1")) eskiTokenlarniYop(r.maktab_id, r.ms);
}).catch((err) => logger.error({ err }, "o'quv yili jadvallarini yaratishda xato"));

export const KOLLEJ = "9-sinf bitiruvchisi, kollej yoki litseyga chiqdi";
export const BITIRUVCHI = "11-sinf bitiruvchisi";

/** Navbatdagi (yoki hozirgina boshlangan) o'quv yili: 2027 — 2027–2028. Oktabrdan keyingi yilniki ko'rsatiladi. */
export const yangiYil = (bugun = uzToday()): number => Number(bugun.slice(0, 4)) + (Number(bugun.slice(5, 7)) >= 10 ? 1 : 0);
export const avtoSana = (yil: number): string => `${yil}-08-01`;
/** Shu kundan keyin qo'shilgan o'quvchi va sinf yangi o'quv yiliniki: joyida qoladi */
const yozBoshi = (yil: number): string => `${yil}-06-01`;

export const daraja = (nom: string): number => Number(/^\s*(\d{1,2})/.exec(nom)?.[1] ?? 0);
/** 10-A dan 11-A. 11-sinfga va raqamsiz nomga null */
const keyingi = (nom: string): string | null => { const d = daraja(nom); return d >= 1 && d <= 10 ? nom.replace(/\d{1,2}/, String(d + 1)) : null; };

interface Oquvchi { id: string; full_name: string; class_name: string; yangi: boolean; kollej: boolean }
interface Sinf { id: string; name: string; yangi: boolean }

async function holat(db: Db, mid: number, yil: number) {
  const oquvchilar = await db<Oquvchi>(
    `SELECT u.id::text AS id, u.full_name, u.class_name, u.registration_date >= $2::date AS yangi, k.user_id IS NOT NULL AS kollej
       FROM users u LEFT JOIN kollej_belgi k ON k.user_id = u.id AND k.oquv_yili = $3 WHERE u.maktab_id = $1 ORDER BY u.class_name, u.full_name`, [mid, yozBoshi(yil), yil]);
  const sinflar = await db<Sinf>("SELECT id::text AS id, name, created_at >= $2::date AS yangi FROM classes WHERE maktab_id = $1 AND name <> ''", [mid, yozBoshi(yil)]);
  const eski = oquvchilar.filter((o) => !o.yangi);
  return {
    sinflar, yangilar: oquvchilar.filter((o) => o.yangi),
    bitiruvchi: eski.filter((o) => daraja(o.class_name) === 11),
    kollej: eski.filter((o) => daraja(o.class_name) === 9 && o.kollej),
    kochadi: eski.filter((o) => keyingi(o.class_name) && !(daraja(o.class_name) === 9 && o.kollej)),
  };
}

/** Nima o'zgarishini hech narsani o'zgartirmasdan ko'rsatadi */
export async function korib(mid: number, yil: number) {
  await tayyor;
  const h = await holat(query, mid, yil);
  const soni = (nom: string) => h.kochadi.filter((o) => o.class_name === nom).length;
  return {
    sinflar: h.sinflar.filter((s) => !s.yangi && keyingi(s.name)).map((s) => ({ eski: s.name, yangi: keyingi(s.name)!, soni: soni(s.name) }))
      .sort((a, b) => daraja(b.eski) - daraja(a.eski) || a.eski.localeCompare(b.eski)),
    kochadi: h.kochadi.length, bitiruvchi: h.bitiruvchi.length, yangi: h.yangilar.length,
    kollej: h.kollej.map((o) => ({ full_name: o.full_name, sinf: o.class_name })),
  };
}

export async function otkaz(mid: number, yil: number, kim: string): Promise<{ kochdi: number; bitirdi: number; kollej: number }> {
  await tayyor;
  const vaqt = new Date();
  const natija = await inTransaction(async (db) => {
    // Bitta maktab bir yilda faqat bir marta ko'tariladi
    const [q] = await db(
      `INSERT INTO oquv_yili_otish (maktab_id, oquv_yili, vaqt, kim) VALUES ($1, $2, $3, $4)
       ON CONFLICT (maktab_id, oquv_yili) DO UPDATE SET vaqt = EXCLUDED.vaqt, kim = EXCLUDED.kim, qaytarildi = NULL WHERE oquv_yili_otish.qaytarildi IS NOT NULL RETURNING 1`, [mid, yil, vaqt, kim]);
    if (!q) throw new Refusal(409, `${yil}–${yil + 1} o'quv yiliga allaqachon o'tilgan`);
    const h = await holat(db, mid, yil);
    const nusxa = (sql: string) => db<{ j: unknown }>(`SELECT COALESCE(jsonb_agg(to_jsonb(x)), '[]') AS j FROM (${sql}) x`, [mid]).then((r) => r[0]!.j);
    const oldingi = {
      sinflar: await nusxa("SELECT * FROM classes WHERE maktab_id = $1"),
      jadval: await nusxa("SELECT t.* FROM timetable t JOIN classes c ON c.id = t.class_id WHERE c.maktab_id = $1"),
      fanlar: await nusxa("SELECT s.* FROM teacher_subjects s JOIN classes c ON c.id = s.class_id WHERE c.maktab_id = $1"),
      guruhlar: await nusxa("SELECT g.chat_id, g.class_id FROM tg_chats g JOIN classes c ON c.id = g.class_id WHERE c.maktab_id = $1"),
      rahbarlar: await nusxa("SELECT s.id, s.class_id FROM staff s JOIN classes c ON c.id = s.class_id WHERE c.maktab_id = $1"),
      kochgan: h.kochadi.map((o) => ({ id: o.id, eski: o.class_name, yangi: keyingi(o.class_name) })),
      arxiv: [...h.bitiruvchi, ...h.kollej].map((o) => o.id),
    };

    const sana = uzToday();
    const arx = (l: Oquvchi[], izoh: string) => arxivla(db, "oquvchi", l.map((o) => o.id), { holat: "bitirgan", sana, izoh, kim, oquv_yili: yil - 1 });
    await arx(h.bitiruvchi, BITIRUVCHI);
    await arx(h.kollej, KOLLEJ);

    await db(`UPDATE users u SET class_name = m.yangi FROM jsonb_to_recordset($1::jsonb) AS m(id uuid, yangi text) WHERE u.id = m.id`, [JSON.stringify(oldingi.kochgan)]);

    // Eski dars jadvali yangi yilga yaramaydi: nusxasi yuqorida saqlandi, bot noto'g'ri jadval yubormasin
    await db("DELETE FROM timetable t USING classes c WHERE c.id = t.class_id AND c.maktab_id = $1", [mid]);
    const eskilar = h.sinflar.filter((s) => !s.yangi);
    const kotar = eskilar.flatMap((s) => { const nom = keyingi(s.name); return nom ? [{ id: s.id, nom }] : []; });
    const nomlar = new Set(kotar.map((s) => s.nom));
    // 11-sinflar va shu nomda oldindan ochib qo'yilgan bo'sh joylar o'rnini ko'tarilgan sinf oladi
    const ketadi = [...eskilar.filter((s) => daraja(s.name) === 11), ...h.sinflar.filter((s) => s.yangi && nomlar.has(s.name))].map((s) => s.id);
    await db("DELETE FROM classes WHERE id::text = ANY($1)", [ketadi]);
    await db("UPDATE classes SET name = '~' || id WHERE id::text = ANY($1)", [kotar.map((s) => s.id)]);
    await db("UPDATE classes c SET name = m.nom FROM jsonb_to_recordset($1::jsonb) AS m(id uuid, nom text) WHERE c.id = m.id", [JSON.stringify(kotar)]);
    // Yangi qo'shilgan o'quvchilar turgan sinf nomi bo'shab qolgan bo'lsa (masalan 5-A) yangisi ochiladi
    const ochilgan = await db<{ name: string }>(
      `INSERT INTO classes (name, maktab_id) SELECT DISTINCT u.class_name, $1::int FROM users u WHERE u.maktab_id = $1 AND u.class_name <> ''
          AND NOT EXISTS (SELECT 1 FROM classes c WHERE c.maktab_id = $1 AND c.name = u.class_name) RETURNING name`, [mid]);

    const hisob = { kochdi: h.kochadi.length, bitirdi: h.bitiruvchi.length, kollej: h.kollej.length };
    await db("UPDATE oquv_yili_otish SET hisob = $3, nusxa = $4 WHERE maktab_id = $1 AND oquv_yili = $2",
      [mid, yil, JSON.stringify(hisob), JSON.stringify({ ...oldingi, ochilgan: ochilgan.map((s) => s.name) })]);
    return { hisob, arxiv: oldingi.arxiv };
  });
  bekorQil(natija.arxiv);
  eskiTokenlarniYop(mid, vaqt.getTime()); // eski kirishda eski sinf nomi yozilgan
  return natija.hisob;
}

/** Oldingi o'quv yiliga qaytaradi: sinflar, o'quvchilar, bitiruvchilar va dars jadvali eski holiga keladi */
export async function qaytar(mid: number, yil: number): Promise<void> {
  await tayyor;
  const vaqt = new Date();
  try {
    const ids = await inTransaction(async (db) => {
      const [o] = await db<{ vaqt: Date; nusxa: { kochgan: unknown[]; arxiv: string[]; sinflar: { id: string; name: string }[]; ochilgan: string[] } }>(
        "UPDATE oquv_yili_otish SET qaytarildi = $3 WHERE maktab_id = $1 AND oquv_yili = $2 AND qaytarildi IS NULL RETURNING vaqt, nusxa", [mid, yil, vaqt]);
      if (!o) throw new Refusal(404, "Qaytariladigan narsa yo'q");
      const [kochgan] = await db<{ manba: string; qabul: string }>("SELECT manba, qabul FROM sinf_kochirish WHERE maktab_id = $1 AND qaytarildi IS NULL AND vaqt > $2 ORDER BY vaqt DESC LIMIT 1", [mid, o.vaqt]);
      if (kochgan) throw new Refusal(409, `Avval Sinflar sahifasida ${kochgan.manba} sinfini ${kochgan.qabul} dan ortga qaytaring`);
      const { nusxa: n } = o, j = JSON.stringify(n);
      const arxivda = await db<{ id: string }>("SELECT id::text AS id FROM arxiv WHERE id::text = ANY($1) AND tiklandi IS NULL", [n.arxiv]);
      for (const a of arxivda) await tikla(db, a.id);
      await db("UPDATE users u SET class_name = m.eski FROM jsonb_to_recordset($1::jsonb->'kochgan') AS m(id uuid, eski text, yangi text) WHERE u.id = m.id AND u.class_name = m.yangi", [j]);
      await db("DELETE FROM classes WHERE maktab_id = $1 AND name = ANY($2) AND name = ANY($3)", [mid, n.ochilgan, n.sinflar.map((s) => s.name)]);
      await db("UPDATE classes SET name = '~' || id WHERE id::text = ANY($1)", [n.sinflar.map((s) => s.id)]);
      await db(`UPDATE classes c SET name = m.name FROM jsonb_populate_recordset(NULL::classes, $1::jsonb->'sinflar') m WHERE c.id = m.id`, [j]);
      await db(`INSERT INTO classes (id, name, teacher_id, created_at, maktab_id, smena, til)
        SELECT m.id, m.name, (SELECT s.id FROM staff s WHERE s.id = m.teacher_id), m.created_at, m.maktab_id, m.smena, m.til
          FROM jsonb_populate_recordset(NULL::classes, $1::jsonb->'sinflar') m WHERE NOT EXISTS (SELECT 1 FROM classes c WHERE c.id = m.id)`, [j]);
      await db(`INSERT INTO timetable (id, class_id, day_of_week, period, subject, teacher_id, created_at, maktab_id)
        SELECT m.id, m.class_id, m.day_of_week, m.period, m.subject, (SELECT s.id FROM staff s WHERE s.id = m.teacher_id), m.created_at, m.maktab_id
          FROM jsonb_populate_recordset(NULL::timetable, $1::jsonb->'jadval') m ON CONFLICT DO NOTHING`, [j]);
      await db(`INSERT INTO teacher_subjects (id, teacher_id, subject, class_id, created_at, maktab_id)
        SELECT m.id, m.teacher_id, m.subject, m.class_id, m.created_at, m.maktab_id FROM jsonb_populate_recordset(NULL::teacher_subjects, $1::jsonb->'fanlar') m
         WHERE EXISTS (SELECT 1 FROM staff s WHERE s.id = m.teacher_id) ON CONFLICT DO NOTHING`, [j]);
      await db("UPDATE tg_chats g SET class_id = m.class_id FROM jsonb_to_recordset($1::jsonb->'guruhlar') AS m(chat_id bigint, class_id uuid) WHERE g.chat_id = m.chat_id AND g.class_id IS NULL", [j]);
      await db("UPDATE staff s SET class_id = m.class_id FROM jsonb_to_recordset($1::jsonb->'rahbarlar') AS m(id uuid, class_id uuid) WHERE s.id = m.id AND s.class_id IS NULL", [j]);
      return n.arxiv;
    });
    ids.forEach(qaytaOch);
    eskiTokenlarniYop(mid, vaqt.getTime());
  } catch (err) {
    if ((err as { code?: string }).code === "23505") throw new Refusal(409, "Yangi yil uchun sinflar ochilgan, endi ortga qaytarib bo'lmaydi");
    throw err;
  }
}

/** Har kuni tekshiriladi: 1-avgustdan 30-sentabrgacha hali o'tmagan maktablar o'zi o'tadi (server o'chiq bo'lib qolsa ertasiga). */
export async function avtoOtkaz(): Promise<string[]> {
  await tayyor;
  const bugun = uzToday(), yil = yangiYil(bugun);
  if (bugun < avtoSana(yil) || bugun > `${yil}-09-30`) return [];
  const maktablar = await query<{ id: number; nom: string }>(
    "SELECT id, nom FROM maktablar m WHERE deleted_at IS NULL AND NOT EXISTS (SELECT 1 FROM oquv_yili_otish o WHERE o.maktab_id = m.id AND o.oquv_yili = $1) ORDER BY id", [yil]);
  const xabar: string[] = [];
  for (const m of maktablar) {
    try {
      const h = await otkaz(m.id, yil, "Avtomat");
      if (h.kochdi || h.bitirdi) xabar.push(`${m.nom}: ${h.kochdi} o'quvchi yangi sinfda, ${h.bitirdi} bitiruvchi arxivda${h.kollej ? `, ${h.kollej} kishi kollej yoki litseyga` : ""}`);
    } catch (err) {
      logger.error({ err, mid: m.id }, "o'quv yiliga o'tkazishda xato");
      xabar.push(`${m.nom}: o'tmadi, ertaga qayta uriniladi`);
    }
  }
  return xabar;
}

export const otgan = (mid: number, yil: number) => queryOne<{ vaqt: string; kim: string; hisob: { kochdi: number; bitirdi: number; kollej: number } }>(
  "SELECT to_char(vaqt AT TIME ZONE 'Asia/Tashkent', 'DD.MM.YYYY') AS vaqt, kim, hisob FROM oquv_yili_otish WHERE maktab_id = $1 AND oquv_yili = $2 AND qaytarildi IS NULL", [mid, yil]);
