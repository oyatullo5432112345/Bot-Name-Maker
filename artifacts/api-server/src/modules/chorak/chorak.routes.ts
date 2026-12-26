// Chorak hisoboti: bir sinfning baholari (fanlar bo'yicha o'rtacha) va davomati. Faqat o'qiydi.
import { Router, type IRouter } from "express";
import { query } from "../../lib/db.js";
import { toNewUzbekAlphabet as alifbo } from "../../lib/alifbo.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { schoolName } from "../faceid/recipients.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { guard, scopeOf } from "../auth/student-ids.routes.js";
import { DATE_RE, autoQuarterStart } from "../faceid/clock.js";
import { unexcusedHours } from "../faceid/hours.js";
import { periodLines } from "../faceid/own-attendance.routes.js";
import { XLSX_TYPE, sendFile } from "../faceid/reports.routes.js";
import { getSettings } from "../faceid/settings.js";
import { ballar, chorakOf, choraklik, mezonDan, mezonli, natija } from "../mezon/hisob.js";
import { chorakXlsx, type ChorakHisobot, type ChorakQator } from "./chorak-fayl.js";

const router: IRouter = Router();
const MAX_KUN = 190;
const yaxlit = (n: number) => Math.round(n * 10) / 10;

async function hisobot(mid: number, sinf: string, from: string, to: string): Promise<ChorakHisobot> {
  const oquvchilar = await query<{ login: string; full_name: string; class_name: string }>(
    "SELECT login, full_name, class_name FROM users WHERE maktab_id = $1 AND class_name = $2 ORDER BY full_name", [mid, sinf]);
  if (!oquvchilar.length) throw new Refusal(404, "Bu sinfda o'quvchi yo'q");
  const [maktab, kunlar, soatlar, baholar] = await Promise.all([
    schoolName(mid),
    periodLines(mid, oquvchilar, from, to),
    unexcusedHours(mid, from, to),
    query<{ login: string; fan: string; ortacha: number; soni: number }>(
      `SELECT student_login AS login, subject AS fan, AVG(grade)::float8 AS ortacha, COUNT(*)::int AS soni FROM grades
        WHERE student_login = ANY($1) AND (created_at AT TIME ZONE 'Asia/Tashkent')::date BETWEEN $2::date AND $3::date
        GROUP BY student_login, subject`, [oquvchilar.map((o) => o.login), from, to]),
  ]);
  const qator = new Map<string, ChorakQator>(oquvchilar.map((o) => [o.login,
    { ism: o.full_name, fanlar: {}, ortacha: null, keldi: 0, kech: 0, sababli: 0, sababsiz: 0, soat: soatlar.get(o.login) ?? 0 }]));
  for (const k of kunlar) {
    const q = qator.get(k.login)!;
    if (k.state === "kelgan" || k.state === "kech") q.keldi++;
    if (k.state === "kech") q.kech++;
    else if (k.state === "sababli") q.sababli++;
    else if (k.state === "kelmagan") q.sababsiz++;
  }
  for (const b of baholar) qator.get(b.login)!.fanlar[b.fan] = yaxlit(b.ortacha);
  for (const q of qator.values()) {
    const v = Object.values(q.fanlar); // har fan teng hisoblanadi
    if (v.length) q.ortacha = yaxlit(v.reduce((a, b) => a + b, 0) / v.length);
  }
  if (mezonli(await mezonDan(mid), sinf)) return mezonHisoboti({ maktab, sinf, from, to, fanlar: [], baholar_soni: 0, oquvchilar: [...qator.values()] }, qator);
  return {
    maktab, sinf, from, to, fanlar: [...new Set(baholar.map((b) => b.fan))].sort((a, b) => a.localeCompare(b, "uz")),
    baholar_soni: baholar.reduce((a, b) => a + b.soni, 0), oquvchilar: [...qator.values()],
  };
}

/** BSB va CHSB bilan baholanadigan sinf: fan ustunida 5 ballik o'rtacha emas, chorakning 100 ballik natijasi */
async function mezonHisoboti(h: ChorakHisobot, qator: Map<string, ChorakQator>): Promise<ChorakHisobot> {
  const { yil, chorak } = chorakOf(h.to), loginlar = [...qator.keys()];
  const [hammasi, jurnaldan] = await Promise.all([ballar(loginlar, yil, chorak), choraklik(loginlar, yil, chorak)]);
  const fanlar = [...new Set([...hammasi, ...jurnaldan.filter((c) => c.baho !== null)].map((b) => b.fan))].sort((a, b) => a.localeCompare(b, "uz"));
  for (const [login, q] of qator) {
    q.fanlar = {}; q.ortacha = null; q.tavsiya = {};
    for (const fan of fanlar) {
      const n = natija(hammasi.filter((b) => b.login === login && b.fan === fan)), baho = jurnaldan.find((c) => c.login === login && c.fan === fan)?.baho ?? n?.baho;
      if (n) q.fanlar[fan] = n.jami;
      if (baho) q.tavsiya[fan] = baho;
    }
    if (jurnaldan.length) {
      const l = jurnaldan.filter((c) => c.login === login), yig = (k: "sababsiz" | "sababli" | "kech" | "boshqa") => l.reduce((a, c) => a + c[k], 0);
      q.jurnal = { sababsiz: yig("sababsiz"), sababli: yig("sababli"), kech: yig("kech"), boshqa: yig("boshqa") };
    }
    const v = Object.values(q.tavsiya); // ballar har fanda har xil to'plangan, shuning uchun o'rtacha chorak bahosidan
    if (v.length) q.ortacha = yaxlit(v.reduce((a, b) => a + b, 0) / v.length);
  }
  return { ...h, mezon: chorak, fanlar, baholar_soni: hammasi.length };
}

// GET /chorak-hisoboti?class_name=&from=&to=&format=xlsx — sana berilmasa, shu chorak
router.get("/chorak-hisoboti", guard, async (req, res): Promise<void> => {
  try {
    const s = await scopeOf(req, res, req.query["class_name"]);
    if (!s) return;
    const bugun = uzDateStr(), sozlama = await getSettings(s.mid);
    const sana = (v: unknown, yoq: string) => {
      if (v === undefined || v === "") return yoq;
      if (!DATE_RE.test(String(v)) || Number.isNaN(Date.parse(String(v)))) throw new Refusal(400, "Sanalar noto'g'ri");
      return String(v);
    };
    const from = sana(req.query["from"], autoQuarterStart(bugun, sozlama.quarter_start));
    // Sozlamada eski chorakning tugash sanasi qolgan bo'lsa, u hisobga olinmaydi
    const chorakOxiri = DATE_RE.test(sozlama.quarter_end) && sozlama.quarter_end >= from ? sozlama.quarter_end : bugun, soralgan = sana(req.query["to"], chorakOxiri);
    const to = soralgan < bugun ? soralgan : bugun;
    if (from > to) throw new Refusal(400, "Boshlanish sanasi tugash sanasidan keyin yoki hali kelmagan");
    if ((Date.parse(to) - Date.parse(from)) / 86_400_000 > MAX_KUN) throw new Refusal(400, "Oraliq yarim yildan oshmasin");
    const h = await hisobot(s.mid, s.cls, from, to);
    res.set("Cache-Control", "no-store");
    if (req.query["format"] === "xlsx") sendFile(res, `chorak_${from}_${to}.xlsx`, XLSX_TYPE, chorakXlsx({ ...h, oquvchilar: h.oquvchilar.map((q) => ({ ...q, ism: alifbo(q.ism) })) }));
    else res.json(h);
  } catch (err) { replyError(res, err); }
});

export default router;
