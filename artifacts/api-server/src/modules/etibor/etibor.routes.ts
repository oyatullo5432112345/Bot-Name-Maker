// E'tibor kerak bo'lgan o'quvchilar: sinf rahbari o'z sinfini, rahbariyat butun maktabni ko'radi.
import { Router, type IRouter, type Request, type RequestHandler } from "express";
import { query, queryOne } from "../../lib/db.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { requireAuth } from "../auth/session.js";
import { boshqaradi, kim } from "../varaqa/ombor.js";
import { etiborRoyxati, tayyor } from "./hisob.js";

const router: IRouter = Router();
const amal = (fn: (req: Request) => Promise<unknown>): RequestHandler => async (req, res) => {
  try { res.setHeader("Cache-Control", "no-store"); res.json(await fn(req)); } catch (err) { replyError(res, err); }
};

router.get("/etibor", requireAuth, amal(async (req) => {
  const h = await boshqaradi(kim(req));
  return { sinf: h.sinf, oquvchilar: await etiborRoyxati(h.mid, h.sinf) };
}));

router.post("/etibor/gaplashdim", requireAuth, amal(async (req) => {
  await tayyor;
  const k = kim(req), h = await boshqaradi(k), b = (req.body ?? {}) as { login?: unknown; izoh?: unknown };
  const o = await queryOne<{ login: string }>("SELECT login FROM users WHERE login = $1 AND maktab_id = $2 AND ($3::text IS NULL OR class_name = $3)", [String(b.login ?? ""), h.mid, h.sinf]);
  if (!o) throw new Refusal(404, "O'quvchi topilmadi");
  await query("INSERT INTO etibor_ish (login, maktab_id, kim, izoh) VALUES ($1, $2, $3, $4)", [o.login, h.mid, k.ism, String(b.izoh ?? "").trim().slice(0, 300)]);
  return { ok: true };
}));

export default router;
