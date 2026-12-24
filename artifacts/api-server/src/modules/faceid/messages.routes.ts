// Davomat xabarlarini qo'lda yuborish (pauzada bo'lsa 409).
import { Router, type IRouter } from "express";
import { remindAbsent } from "./absent-reminder.js";
import { MANAGE, allow, schoolForMessages } from "./access.js";
import { uzTime } from "./clock.js";
import { sendGroupSummary, sendUnexcused } from "./morning-messages.js";
import { WHOLE_SCHOOL, startedClasses } from "../timetable/shifts.js";

const router: IRouter = Router();

/** Tugma bilan yuborilganda: darsi hali boshlanmagan smena "kelmagan" bo'lib chiqmaydi */
const runNow = async (mid: number) => ({ ...WHOLE_SCHOOL, classes: await startedClasses(mid, uzTime()) });

// POST /faceid/notify-absent — sinf rahbarlariga "kelmaganlar" ro'yxati
router.post("/faceid/notify-absent", allow(MANAGE, async (u) => ({ ok: true, ...(await remindAbsent(await schoolForMessages(u))) })));

// POST /faceid/group-summary — bugungi ro'yxatni sinf guruhlariga hozir yuborish
router.post("/faceid/group-summary", allow(MANAGE, async (u) => {
  const mid = await schoolForMessages(u);
  return { ok: true, ...(await sendGroupSummary(mid, await runNow(mid))) };
}));

// POST /faceid/notify-unexcused — sababsizlar ro'yxatini o'qituvchi va rahbariyatga hozir yuborish
router.post("/faceid/notify-unexcused", allow(MANAGE, async (u) => {
  const mid = await schoolForMessages(u);
  return { ok: true, ...(await sendUnexcused(mid, await runNow(mid))) };
}));

export default router;
