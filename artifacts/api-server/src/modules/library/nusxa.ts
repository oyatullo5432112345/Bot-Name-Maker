// Qog'oz kitoblar: qaysi maktabda nechta nusxa bor va nechtasi bo'sh, katalogga takrorlamasdan qo'shish.
import { query, type Db } from "../../lib/db.js";
import { FOND } from "./fond.js";
import { cleanQuestions } from "./library.js";
import { nusxaTayyor } from "./schema.js";

/** Ariza shuncha kun kuchda turadi, keyin kitob boshqalarga bo'shaydi */
export const ARIZA_KUNI = 5;
/** Kuchda turgan ariza (a: elib_arizalar) */
export const KUTADI = `a.holat = 'kutilmoqda' AND a.yuborildi > NOW() - INTERVAL '${ARIZA_KUNI} days'`;

export interface Nusxa { maktab_id: number; nom: string; soni: number; bosh: number }

/** Kitob bo'yicha maktablardagi nusxalar. Bo'sh: qo'lda ham, arizada ham bo'lmagani */
export async function nusxalar(): Promise<Map<string, Nusxa[]>> {
  await nusxaTayyor;
  const rows = await query<Nusxa & { book_id: string }>(
    `SELECT n.book_id, n.maktab_id, m.nom, n.soni, GREATEST(0, n.soni - COALESCE(q.c, 0) - COALESCE(k.c, 0))::int AS bosh
       FROM elib_nusxalar n JOIN maktablar m ON m.id = n.maktab_id AND m.deleted_at IS NULL
       LEFT JOIN (SELECT book_id, nusxa_maktab, COUNT(*) AS c FROM elib_borrows WHERE returned_at IS NULL AND nusxa_maktab IS NOT NULL GROUP BY 1, 2) q
              ON q.book_id = n.book_id AND q.nusxa_maktab = n.maktab_id
       LEFT JOIN (SELECT a.book_id, a.maktab_id, COUNT(*) AS c FROM elib_arizalar a WHERE ${KUTADI} GROUP BY 1, 2) k
              ON k.book_id = n.book_id AND k.maktab_id = n.maktab_id
      WHERE n.soni > 0 ORDER BY m.id`);
  const m = new Map<string, Nusxa[]>();
  for (const { book_id, ...n } of rows) m.set(book_id, [...(m.get(book_id) ?? []), n]);
  return m;
}

/** Nusxalar qatorini qulflab, bo'sh nusxa sonini beradi. chetla: hisobga olinmaydigan ariza */
export async function boshNusxa(db: Db, bookId: string, maktab: number, chetla = ""): Promise<number> {
  const [n] = await db<{ soni: number }>("SELECT soni FROM elib_nusxalar WHERE book_id = $1 AND maktab_id = $2 FOR UPDATE", [bookId, maktab]);
  if (!n) return 0;
  const [b] = await db<{ band: number }>(
    `SELECT ((SELECT COUNT(*) FROM elib_borrows WHERE book_id = $1 AND nusxa_maktab = $2 AND returned_at IS NULL)
           + (SELECT COUNT(*) FROM elib_arizalar a WHERE a.book_id = $1 AND a.maktab_id = $2 AND ${KUTADI} AND a.id::text <> $3))::int AS band`, [bookId, maktab, chetla]);
  return n.soni - b!.band;
}

export const nusxaYoz = (db: Db, bookId: string, maktab: number, soni: number) =>
  db(`INSERT INTO elib_nusxalar (book_id, maktab_id, soni) VALUES ($1, $2, $3)
      ON CONFLICT (book_id, maktab_id) DO UPDATE SET soni = EXCLUDED.soni, yangilandi = NOW()`, [bookId, maktab, soni]);

const kalit = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");

/** Nomi (yozilgan bo'lsa, muallifi ham) bir xil kitob: "A. Qodiriy" va "Abdulla Qodiriy" bitta odam deb olinadi */
export function mosKitob<T extends { title: string; author: string }>(royxat: T[], title: string, author: string): T | undefined {
  const nom = kalit(title), sozlar = (a: string) => a.toLowerCase().replace(/[^\p{L}\p{N}\s.]/gu, "").split(/[\s.]+/).filter(Boolean);
  const oxirgi = (a: string) => sozlar(a).filter((s) => s.length > 1).at(-1) ?? "";
  const nomdosh = royxat.filter((k) => kalit(k.title) === nom);
  if (!author.trim()) return nomdosh.length === 1 ? nomdosh[0] : undefined;
  return nomdosh.find((k) => kalit(k.author) === kalit(author)) ?? nomdosh.find((k) => oxirgi(k.author) !== "" && oxirgi(k.author) === oxirgi(author));
}

export interface YangiKitob {
  title: string; author: string; cover_url?: string; pdf_url?: string; audio_url?: string; excerpt?: string; description?: string; janr?: string; questions?: unknown[];
}

/** Qog'oz kitob katalogda bo'lsa, ikkinchi marta yozilmaydi: o'sha kitobning raqami qaytadi */
export async function kitobQosh(db: Db, d: YangiKitob, login: string, maktab: number | null, yangi = false): Promise<{ id: string; bor: boolean }> {
  await db("SELECT pg_advisory_xact_lock(hashtext('elib-katalog'))");
  if (!yangi) {
    const bor = mosKitob([...(await db<{ id: string; title: string; author: string }>("SELECT id, title, author FROM elib_books ORDER BY created_at")), ...FOND], d.title, d.author);
    if (bor) {
      if (d.cover_url) await db("UPDATE elib_books SET cover_url = $2 WHERE id = $1 AND cover_url = ''", [bor.id, d.cover_url]);
      return { id: bor.id, bor: true };
    }
  }
  const [k] = await db<{ id: string }>(
    `INSERT INTO elib_books (title, author, cover_url, pdf_url, audio_url, excerpt, description, questions, added_by, maktab_id, janr)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11) RETURNING id`,
    [d.title, d.author, d.cover_url ?? "", d.pdf_url ?? "", d.audio_url ?? "", d.excerpt ?? "", d.description ?? "", JSON.stringify(cleanQuestions(d.questions)), login, maktab, d.janr ?? ""]);
  return { id: k!.id, bor: false };
}
