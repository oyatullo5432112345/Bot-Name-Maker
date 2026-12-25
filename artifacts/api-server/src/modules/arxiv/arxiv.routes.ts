// Arxiv: ketgan xodimlar va o'quvchilar ro'yxati, qaytarish. Faqat rahbariyat, har kim o'z maktabini ko'radi.
import { Router, type IRouter, type Request } from "express";
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { bekorQil, getAuthUser, qaytaOch, requireManager, schoolOf } from "../auth/session.js";
import { arxivla, tayyor, tikla, type Tur } from "./ombor.js";

const router: IRouter = Router();

/** Ro'yxatdan chiqarish so'rovidagi sana va sabab bilan arxivga o'tkazadi */
export async function arxivgaOtkaz(tur: Tur, ids: string[], req: Request): Promise<void> {
  await tayyor;
  const b = (req.body ?? {}) as { sana?: unknown; izoh?: unknown };
  const bugun = uzDateStr();
  const sana = typeof b.sana === "string" && b.sana ? b.sana : bugun;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(sana) || Number.isNaN(Date.parse(sana)) || !new Date(sana).toISOString().startsWith(sana) || sana > bugun || sana < "1990") throw new Refusal(400, "Sana noto'g'ri");
  const kim = String(getAuthUser(req.headers.authorization)?.["full_name"] ?? "");
  const izoh = String(b.izoh ?? "").trim().slice(0, 200), oy = Number(sana.slice(5, 7));
  bekorQil(await inTransaction(async (db) => {
    const r = await arxivla(db, tur, ids, { holat: "ketgan", sana, izoh, kim });
    // 9-sinfni bitirib yozda yoki kuzda kollejga ketgan: 1-avgustdan keyin u 10-sinfda turgan bo'ladi, lekin 9-sinf bitiruvchisi
    if (tur === "oquvchi" && izoh === "Kollej yoki litseyga o'tdi" && oy >= 6) {
      await db(`UPDATE arxiv SET holat = 'bitirgan', oquv_yili = $2, izoh = '9-sinf bitiruvchisi, kollej yoki litseyga chiqdi', sinf = regexp_replace(sinf, '^\\s*10', '9')
                 WHERE id::text = ANY($1) AND sinf ~ '^\\s*(9|10)(\\D|$)'`, [ids, Number(sana.slice(0, 4)) - 1]);
    }
    return r;
  }));
}

router.get("/arxiv", requireManager, async (req, res): Promise<void> => {
  try {
    await tayyor;
    const mid = schoolOf(getAuthUser(req.headers.authorization));
    res.json(await query(
      `SELECT a.id::text AS id, a.tur, a.holat, a.full_name, a.sinf, a.oquv_yili, a.sana, a.izoh, COALESCE(a.qator->>'role', '') AS lavozim,
              CASE WHEN $1::int IS NULL THEN m.nom ELSE '' END AS maktab,
              (SELECT COUNT(*)::int FROM hujjatlar h WHERE h.ega_id = a.id AND h.ochirildi IS NULL) AS hujjat
         FROM arxiv a LEFT JOIN maktablar m ON m.id = a.maktab_id
        WHERE a.tiklandi IS NULL AND ($1::int IS NULL OR a.maktab_id = $1) ORDER BY a.sana DESC, a.sinf, a.full_name`, [mid]));
  } catch (err) { replyError(res, err); }
});

router.post("/arxiv/:id/tikla", requireManager, async (req, res): Promise<void> => {
  try {
    await tayyor;
    const id = String(req.params["id"]), mid = schoolOf(getAuthUser(req.headers.authorization));
    const a = await queryOne<{ tur: Tur; maktab_id: number; sinf: string }>("SELECT tur, maktab_id, sinf FROM arxiv WHERE id::text = $1 AND tiklandi IS NULL AND ($2::int IS NULL OR maktab_id = $2)", [id, mid]);
    if (!a) throw new Refusal(404, "Arxivda topilmadi");
    const sinf = String((req.body as { sinf?: unknown } | undefined)?.sinf ?? "") || a.sinf;
    if (a.tur === "oquvchi" && !(await queryOne("SELECT 1 FROM classes WHERE maktab_id = $1 AND name = $2", [a.maktab_id, sinf]))) throw new Refusal(400, "Qaysi sinfga qaytarilishini tanlang");
    const r = await inTransaction((db) => tikla(db, id, sinf));
    qaytaOch(id);
    res.json(r);
  } catch (err) { replyError(res, err); }
});

export default router;
