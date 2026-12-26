// Bosh admin boshqa odamning yoki namuna rolning sahifasini ochadi. Login, ID va parol qaytarilmaydi.
import { Router, type IRouter, type Request } from "express";
import { logger } from "../../lib/logger.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { staffById, staffPayload, studentById, studentByLogin, studentPayload } from "../auth/account.js";
import { createToken, getAuthUser } from "../auth/session.js";
import { rahbarlar, rahbarPayload, TUMAN_ROL } from "../tuman/rahbarlar.js";
import { namunaPayload } from "./namuna.js";
import { KORISH_MS, korishda } from "./korish.js";

const router: IRouter = Router();

function adminmi(req: Request): Record<string, unknown> {
  const u = getAuthUser(req.headers.authorization);
  if (!u) throw new Refusal(401, "Avtorizatsiya talab etiladi");
  if (u["role"] !== "admin" || korishda(u)) throw new Refusal(403, "Faqat bosh administrator");
  return u;
}

// POST /admin/nomidan { id } yoki { oquvchi: login } — bir soatlik, faqat ko'radigan token
router.post("/admin/nomidan", async (req, res): Promise<void> => {
  try {
    const admin = adminmi(req);
    const id = String(req.body?.id ?? ""), login = String(req.body?.oquvchi ?? "");
    const oquvchi = login ? await studentByLogin(login) : await studentById(id);
    const xodim = oquvchi ? null : await staffById(id);
    if (xodim?.role === "admin") throw new Refusal(403, "Admin sahifasi ochilmaydi");
    const rahbar = oquvchi || xodim ? null : (await rahbarlar()).find((r) => r.id === id);
    const kim = oquvchi ? await studentPayload(oquvchi) : xodim ? await staffPayload(xodim) : rahbar ? rahbarPayload(rahbar) : null;
    if (!kim) throw new Refusal(404, "Bu odamning platformada hisobi yo'q");
    logger.info({ admin: admin["id"], kim: kim.id, rol: kim.role }, "Admin foydalanuvchi sahifasini ochdi");
    res.set("Cache-Control", "no-store").json({ token: createToken({ ...kim, _korish: true }, KORISH_MS) });
  } catch (err) { replyError(res, err); }
});

// POST /admin/rol { rol } — haqiqiy odamsiz namuna profil, bir soatlik va faqat ko'radi
router.post("/admin/rol", async (req, res): Promise<void> => {
  try {
    const admin = adminmi(req);
    const kim = await namunaPayload(String(req.body?.rol ?? ""), Number(admin["_viewMaktab"]) || null);
    res.set("Cache-Control", "no-store").json({ token: createToken({ ...kim, _korish: true, _rol: req.body.rol }, KORISH_MS) });
  } catch (err) { replyError(res, err); }
});

export default router;
