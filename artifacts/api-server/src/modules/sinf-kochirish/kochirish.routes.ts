// Sinfni boshqa sinfga qo'shish, o'quvchilarni ko'chirish va ortga qaytarish. Faqat rahbariyat, o'z maktabida.
import { Router, type IRouter, type Request, type RequestHandler } from "express";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { getAuthUser, requireManager, schoolOf } from "../auth/session.js";
import { kim } from "../varaqa/ombor.js";
import { kochir, qaytar, tarix } from "./kochirish.js";

const router: IRouter = Router();
const amal = (fn: (req: Request, mid: number) => Promise<unknown>): RequestHandler => async (req, res) => {
  try {
    const mid = schoolOf(getAuthUser(req.headers.authorization));
    if (mid === null) throw new Refusal(400, "Avval maktabni tanlang");
    res.json(await fn(req, mid));
  } catch (err) { replyError(res, err); }
};

router.get("/sinf-kochirish", requireManager, amal((_req, mid) => tarix(mid)));
router.post("/sinf-kochirish", requireManager, amal((req, mid) => {
  const b = (req.body ?? {}) as { manba?: unknown; qabul?: unknown; loginlar?: unknown };
  return kochir(mid, String(b.manba ?? ""), String(b.qabul ?? ""), Array.isArray(b.loginlar) ? b.loginlar.map(String) : null, kim(req).ism);
}));
router.post("/sinf-kochirish/:id/qaytar", requireManager, amal(async (req, mid) => { await qaytar(mid, String(req.params["id"])); return { ok: true }; }));

export default router;
