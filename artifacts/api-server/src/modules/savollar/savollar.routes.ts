// Savollar banki: tekshirilgan namuna savollar. Faqat JSON fayllarda, bazaga yozilmaydi.
// Javoblar bilan birga ketadi, shuning uchun faqat xodimlarga ochiq.
import { Router, type IRouter } from "express";
import { requireRole } from "../auth/session.js";
import { STAFF_ROLES } from "../monitoring/monitoring.js";
import monitoring from "./monitoring.json" with { type: "json" };
import olimpiada from "./olimpiada.json" with { type: "json" };
import zakovat from "./zakovat.json" with { type: "json" };

const router: IRouter = Router();

/** `hisob` va `manba` faqat tekshiruv skripti va muharrir uchun kerak */
const tozala = (qator: object[]) => qator.map((s) => {
  const { hisob: _hisob, manba: _manba, ...qolgani } = s as Record<string, unknown>;
  return qolgani;
});
const BANK: Record<string, unknown[]> = { monitoring: tozala(monitoring), olimpiada: tozala(olimpiada), zakovat: tozala(zakovat) };

router.get("/savollar-banki/:tur", requireRole(...STAFF_ROLES, "mudir"), (req, res): void => {
  const tur = String(req.params["tur"]);
  if (!Object.hasOwn(BANK, tur)) { res.status(404).json({ error: "Topilmadi" }); return; }
  res.setHeader("Cache-Control", "private, no-store");
  res.json(BANK[tur]);
});

export default router;
