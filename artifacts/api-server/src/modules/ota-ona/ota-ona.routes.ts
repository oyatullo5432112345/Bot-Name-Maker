// Ota-ona sahifasi: bitta bolaning davomati, baholari, vazifalari va dars jadvali. Kirish havola kaliti bilan.
// Login va ID raqam hech qachon qaytarilmaydi.
import { Router, type IRouter } from "express";
import { query } from "../../lib/db.js";
import { SHIFT_SQL, shiftTimesFor } from "../../lib/period-times.js";
import { replyError } from "../../lib/reply-error.js";
import { botNomi } from "../../lib/telegram-api.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { addDays } from "../faceid/clock.js";
import { sinfVazifalari } from "../uy-vazifa/vazifalar.js";
import { bolaMezoni, chorakOf, mezonDan, mezonli } from "../mezon/hisob.js";
import { bolaArizalari } from "./ariza.js";
import { holati } from "../tolov/hisob.js";
import { dmedHolati } from "./dmed.js";
import { bolaDavomati } from "./davomat.js";
import { bolaniTop, oilaHavolalari } from "./kalit.js";

const router: IRouter = Router();
const DAVOMAT_KUN = 30;
const BAHO_KUN = 90;

router.get("/ota-ona", async (req, res): Promise<void> => {
  try {
    const bola = await bolaniTop(req);
    const bugun = uzDateStr();
    const { yil, chorak } = chorakOf(bugun);
    const [davomat, baholar, darslar, vazifalar, arizalar, oila, dmed, tolov, mezon] = await Promise.all([
      bolaDavomati(bola, addDays(bugun, -DAVOMAT_KUN), bugun),
      query<{ fan: string; baho: number; izoh: string; ustoz: string; sana: string }>(
        `SELECT subject AS fan, grade AS baho, COALESCE(comment, '') AS izoh, COALESCE(teacher_name, '') AS ustoz,
                to_char(created_at AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD') AS sana
           FROM grades WHERE student_login = $1 AND created_at >= NOW() - make_interval(days => $2)
          ORDER BY created_at DESC LIMIT 200`, [bola.login, BAHO_KUN]),
      query<{ kun: number; dars: number; fan: string; ustoz: string; smena: number }>(
        `SELECT t.day_of_week AS kun, t.period AS dars, t.subject AS fan, COALESCE(s.full_name, '') AS ustoz, ${SHIFT_SQL} AS smena
           FROM timetable t JOIN classes c ON c.id = t.class_id LEFT JOIN maktablar m ON m.id = c.maktab_id LEFT JOIN staff s ON s.id = t.teacher_id
          WHERE c.maktab_id = $1 AND c.name = $2 ORDER BY t.day_of_week, t.period`, [bola.maktab_id, bola.class_name]),
      sinfVazifalari(bola),
      bolaArizalari(bola.login),
      oilaHavolalari(bola.login),
      dmedHolati(bola.login),
      holati(bola.login),
      mezonDan(bola.maktab_id).then(async (dan) => (mezonli(dan, bola.class_name) ? { chorak, fanlar: await bolaMezoni(bola.login, yil, chorak) } : null)),
    ]);
    const vaqtlar = darslar.length ? await shiftTimesFor(bola.maktab_id, darslar[0]!.smena) : {};
    res.set("Cache-Control", "no-store").set("X-Robots-Tag", "noindex").json({
      ism: bola.full_name, sinf: bola.class_name, maktab: bola.maktab, bugun,
      davomat: davomat.map((d) => ({ sana: d.date, holat: d.state, keldi: d.arrived, ketdi: d.left })),
      // To'lov muddati tugasa ham davomat va ariza doim ochiq: bola maktabga yetib borganini ota-ona bilishi kerak
      ...(tolov.yopiq ? { baholar: [], mezon: null } : { baholar, mezon }), arizalar, oila, dmed, tolov, bot: botNomi(),
      vazifalar: tolov.yopiq ? [] : vazifalar.map(({ id: _, ...v }) => v),
      jadval: tolov.yopiq ? [] : darslar.map(({ smena: _, ...d }) => ({ ...d, vaqt: vaqtlar[d.dars] ?? "" })),
    });
  } catch (err) { replyError(res, err); }
});

export default router;
