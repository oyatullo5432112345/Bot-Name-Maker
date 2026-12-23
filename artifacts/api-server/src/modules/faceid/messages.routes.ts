// Davomat xabarlarini qo'lda yuborish (pauzada bo'lsa 409).
import { Router, type IRouter } from "express";
import { remindAbsent } from "./absent-reminder.js";
import { MANAGE, allow, schoolForMessages } from "./access.js";
import { sendGroupSummary, sendUnexcused } from "./morning-messages.js";

const router: IRouter = Router();

// POST /faceid/notify-absent — sinf rahbarlariga "kelmaganlar" ro'yxati
router.post("/faceid/notify-absent", allow(MANAGE, async (u) => ({ ok: true, ...(await remindAbsent(await schoolForMessages(u))) })));

// POST /faceid/group-summary — bugungi ro'yxatni sinf guruhlariga hozir yuborish
router.post("/faceid/group-summary", allow(MANAGE, async (u) => ({ ok: true, ...(await sendGroupSummary(await schoolForMessages(u))) })));

// POST /faceid/notify-unexcused — sababsizlar ro'yxatini o'qituvchi va rahbariyatga hozir yuborish
router.post("/faceid/notify-unexcused", allow(MANAGE, async (u) => ({ ok: true, ...(await sendUnexcused(await schoolForMessages(u))) })));

export default router;
