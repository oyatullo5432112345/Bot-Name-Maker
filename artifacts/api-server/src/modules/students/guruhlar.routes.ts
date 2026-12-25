// Sinflar bo'limi: qaysi sinfning Telegram guruhi bor va unga ID ro'yxati yuborilganmi.
import { Router, type IRouter } from "express";
import { query, queryOne } from "../../lib/db.js";
import { botNomi } from "../../lib/telegram-api.js";
import { logger } from "../../lib/logger.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { getAuthUser, MANAGE_ROLES, requireRole, schoolOf } from "../auth/session.js";
import { guruhIdlarTayyor, idlarYubor, yuborildiAyt } from "./guruh-idlar.js";

const router: IRouter = Router();
const guard = requireRole(...MANAGE_ROLES);

// GET /classes/guruhlar
router.get("/classes/guruhlar", guard, async (req, res): Promise<void> => {
  try {
    await guruhIdlarTayyor;
    res.json(await query(
      `SELECT t.chat_id::text AS id, t.class_id, t.title AS nom,
              to_char(g.yuborildi AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD') AS yuborildi
         FROM tg_chats t JOIN classes c ON c.id = t.class_id LEFT JOIN guruh_idlar g ON g.chat_id = t.chat_id AND g.class_id = t.class_id
        WHERE t.purpose = 'class' AND ($1::int IS NULL OR c.maktab_id = $1) ORDER BY t.created_at`, [schoolOf(getAuthUser(req.headers.authorization)!)]));
  } catch (err) { replyError(res, err); }
});

// GET /classes/guruhlar/bot — guruh ulash havolasi uchun bot nomi
router.get("/classes/guruhlar/bot", guard, (_req, res) => { res.json({ bot: botNomi() }); });

// POST /classes/guruhlar/:id/idlar — ID ro'yxatini guruhga bir marta yuborish
router.post("/classes/guruhlar/:id/idlar", guard, async (req, res): Promise<void> => {
  try {
    const g = await queryOne<{ chat_id: number }>(
      `SELECT t.chat_id FROM tg_chats t JOIN classes c ON c.id = t.class_id
        WHERE t.chat_id::text = $1 AND t.purpose = 'class' AND ($2::int IS NULL OR c.maktab_id = $2)`, [req.params["id"], schoolOf(getAuthUser(req.headers.authorization)!)]);
    if (!g) throw new Refusal(404, "Guruh topilmadi");
    const r = await idlarYubor(Number(g.chat_id));
    res.json(r);
    void yuborildiAyt(Number(g.chat_id), r).catch((err) => logger.warn({ err }, "ID'lar yuborilgani haqida xabar ketmadi"));
  } catch (err) { replyError(res, err); }
});

export default router;
