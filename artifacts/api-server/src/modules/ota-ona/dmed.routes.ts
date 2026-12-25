// Ota-ona sahifasidan DMED'ga ulanish. Login va parol faqat vazirlik saytida yoziladi, bizga kelmaydi.
import crypto from "node:crypto";
import { Router, type IRouter, type Request, type Response } from "express";
import { queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { siteUrl } from "../../lib/site-url.js";
import { DMED_YOQILGAN, kirishManzili, muhrla, muhrniOch } from "./dmed-ulanish.js";
import { dmedUla, dmedUz } from "./dmed.js";
import { bolaniTop, kalitdanId, type Bola } from "./kalit.js";

const router: IRouter = Router();
const YOL = "/api/ota-ona/dmed", COOKIE = "dmed_kirish", DAQIQA = 15;
interface Safar { kalit: string; state: string; tasdiq: string; tugaydi: number }

const cookie = (res: Response, qiymat: string, soniya: number) =>
  res.cookie(COOKIE, qiymat, { httpOnly: true, sameSite: "lax", secure: siteUrl().startsWith("https://"), path: YOL, maxAge: soniya * 1000 });
const cookieOqi = (req: Request) => (req.headers.cookie ?? "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1) ?? "";

// POST /ota-ona/dmed/boshla → { url }: vazirlikning kirish sahifasi
router.post("/ota-ona/dmed/boshla", async (req, res): Promise<void> => {
  try {
    const bola = await bolaniTop(req);
    if (!DMED_YOQILGAN) throw new Refusal(404, "DMED hali ulanmagan");
    if (isRateLimited(`dmed:${bola.login}`, 10, 60 * 60_000)) throw new Refusal(429, "Juda ko'p urinish. Bir soatdan keyin qayta urinib ko'ring.");
    const s: Safar = { kalit: String(req.headers["x-ota-ona"]), state: crypto.randomBytes(24).toString("base64url"), tasdiq: crypto.randomBytes(48).toString("base64url"), tugaydi: Date.now() + DAQIQA * 60_000 };
    cookie(res, muhrla(s), DAQIQA * 60);
    res.set("Cache-Control", "no-store").json({ url: kirishManzili(s.state, s.tasdiq) });
  } catch (err) { replyError(res, err); }
});

// GET /ota-ona/dmed/qayt?code&state — vazirlik saytidan qaytish. Faqat shu telefonda boshlangan kirish qabul qilinadi
router.get("/ota-ona/dmed/qayt", async (req, res): Promise<void> => {
  const s = muhrniOch<Safar>(cookieOqi(req)), { code, state } = req.query;
  const bizniki = !!s && s.tugaydi > Date.now() && typeof state === "string" && state === s.state;
  const qayt = (natija: string) => { cookie(res, "", 0); res.set({ "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" }).redirect(303, `/ota-ona?dmed=${natija}${bizniki ? `#${s.kalit}` : ""}`); };
  if (!bizniki) return qayt("eskirgan");
  if (typeof code !== "string" || !code) return qayt("rad");
  try {
    const id = kalitdanId(s.kalit);
    const bola = id && await queryOne<Bola>("SELECT u.login, u.full_name, COALESCE(u.class_name, '') AS class_name, u.maktab_id, '' AS maktab FROM ota_ona_havolalar h JOIN users u ON u.login = h.login WHERE h.id = $1 AND h.bekor IS NULL", [id]);
    if (!bola) return qayt("eskirgan");
    await dmedUla(bola, code, s.tasdiq);
    qayt("ok");
  } catch (err) {
    if (err instanceof Refusal) return qayt("boshqa");
    logger.warn({ err }, "DMED'ga ulanishda xato");
    qayt("xato");
  }
});

// POST /ota-ona/dmed/uz — ruxsatni bekor qilish
router.post("/ota-ona/dmed/uz", async (req, res): Promise<void> => {
  try {
    await dmedUz((await bolaniTop(req)).login);
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

export default router;
