// Kundalik.com bo'limi: o'quvchining haftalik kundaligi va yillik baholari, sinfning chorak jadvali. Faqat o'qiydi.
import { Router, type IRouter } from "express";
import { z } from "zod";
import { query, queryOne } from "../../lib/db.js";
import { fanKaliti } from "../../lib/fanlar-ru.js";
import { SHIFT_SQL, shiftTimesFor } from "../../lib/period-times.js";
import { Refusal } from "../../lib/reply-error.js";
import { holidaysBetween } from "../../lib/tatil.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { namunami } from "../admin/namuna.js";
import { CLASS_ROLES, MANAGE, allow, chosenSchool, isManager } from "../faceid/access.js";
import { DATE_RE, addDays } from "../faceid/clock.js";
import { tayyor as vazifaTayyor } from "../uy-vazifa/schema.js";
import { ballar, chorakOf, choraklik, mezonDan, natija, toliq, type Tur } from "./hisob.js";
import { tayyor } from "./schema.js";

const router: IRouter = Router();

interface KunBahosi { fan: string; sana: string; tur: Tur | "besh"; ball: number; max: number }

// GET /mezon/kundalik?sana= — shu kun turgan hafta: darslar, uy vazifasi va o'sha kungi baholar
router.get("/mezon/kundalik", allow(["student"], async (u, req) => {
  const bugun = uzDateStr(), sana = String(req.query["sana"] ?? bugun);
  if (!DATE_RE.test(sana) || Number.isNaN(Date.parse(sana))) throw new Refusal(400, "Sana noto'g'ri");
  const o = namunami(u) ? { maktab_id: Number(u["maktab_id"]), class_name: String(u.class_name ?? "") }
    : await queryOne<{ maktab_id: number; class_name: string }>("SELECT maktab_id, COALESCE(class_name, '') AS class_name FROM users WHERE login = $1", [u.login]);
  if (!o) throw new Refusal(404, "O'quvchi topilmadi");
  await Promise.all([tayyor, vazifaTayyor]);
  const dushanba = addDays(sana, -((new Date(sana).getUTCDay() + 6) % 7)), shanba = addDays(dushanba, 5);
  const [jadval, vazifalar, baholar, tatil] = await Promise.all([
    query<{ kun: number; dars: number; fan: string; ustoz: string; smena: number }>(
      `SELECT t.day_of_week AS kun, t.period AS dars, t.subject AS fan, COALESCE(s.full_name, '') AS ustoz, ${SHIFT_SQL} AS smena
         FROM timetable t JOIN classes c ON c.id = t.class_id LEFT JOIN maktablar m ON m.id = c.maktab_id LEFT JOIN staff s ON s.id = t.teacher_id
        WHERE c.maktab_id = $1 AND c.name = $2 ORDER BY t.day_of_week, t.period`, [o.maktab_id, o.class_name]),
    query<{ fan: string; matn: string; sana: string }>(
      `SELECT fan, matn, to_char(muddat, 'YYYY-MM-DD') AS sana FROM uy_vazifalar WHERE maktab_id = $1 AND class_name = $2 AND ochirildi IS NULL AND muddat BETWEEN $3::date AND $4::date ORDER BY yaratildi`,
      [o.maktab_id, o.class_name, dushanba, shanba]),
    query<KunBahosi>(
      `SELECT i.fan, to_char(i.sana, 'YYYY-MM-DD') AS sana, i.tur, b.ball::int AS ball, i.max_ball::int AS max FROM mezon_ballar b JOIN mezon_ishlar i ON i.id = b.ish_id
        WHERE b.login = $1 AND i.ochirildi IS NULL AND i.sana BETWEEN $2::date AND $3::date
       UNION ALL
       SELECT subject, to_char(created_at AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD'), 'besh', grade::int, 5 FROM grades
        WHERE student_login = $1 AND (created_at AT TIME ZONE 'Asia/Tashkent')::date BETWEEN $2::date AND $3::date`, [u.login, dushanba, shanba]),
    holidaysBetween(o.maktab_id, dushanba, shanba),
  ]);
  const vaqtlar = jadval.length ? await shiftTimesFor(o.maktab_id, jadval[0]!.smena) : {};
  return {
    bugun, dushanba,
    kunlar: Array.from({ length: 6 }, (_, n) => {
      const kun = addDays(dushanba, n), b = baholar.filter((x) => x.sana === kun), v = vazifalar.filter((x) => x.sana === kun);
      // Bir fandan kuniga ikki soat bo'lsa, baho va vazifa birinchisida chiqadi
      const olindi = new Set<string>(), ol = <T extends { fan: string }>(l: T[], fan: string) => l.filter((x) => fanKaliti(x.fan) === fanKaliti(fan));
      const qism = (fan: string) => {
        const k = fanKaliti(fan);
        if (olindi.has(k)) return { vazifa: [], baholar: [] };
        olindi.add(k);
        return { vazifa: ol(v, fan).map((x) => x.matn), baholar: ol(b, fan).map(({ tur, ball, max }) => ({ tur, ball, max })) };
      };
      const darslar = tatil.has(kun) ? [] : jadval.filter((d) => d.kun === n + 1).map((d) => ({ dars: d.dars as number | null, fan: d.fan, ustoz: d.ustoz, vaqt: vaqtlar[d.dars] ?? "", ...qism(d.fan) }));
      // Jadvalda yo'q fandan qo'yilgan baho ham yo'qolmasin
      for (const fan of [...b, ...v].map((x) => x.fan)) if (!olindi.has(fanKaliti(fan))) darslar.push({ dars: null, fan, ustoz: "", vaqt: "", ...qism(fan) });
      return { sana: kun, tatil: tatil.has(kun), darslar };
    }),
  };
}));

// GET /mezon/yillik — o'quvchining hamma choraklardagi bahosi va qoldirgan darslari
router.get("/mezon/yillik", allow(["student"], async (u) => {
  const { yil } = chorakOf(uzDateStr());
  const choraklar = await Promise.all([1, 2, 3, 4].map(async (c) => ({ q: await ballar([u.login], yil, c), k: await choraklik([u.login], yil, c) })));
  const fanlar = [...new Set(choraklar.flatMap(({ q, k }) => [...q, ...k].map((x) => x.fan)))].sort((a, b) => a.localeCompare(b, "uz"));
  return { yil, fanlar: fanlar.map((fan) => ({ fan, choraklar: choraklar.map(({ q, k }) => {
    const n = toliq(natija(q.filter((x) => x.fan === fan)), k.find((x) => x.fan === fan));
    return { baho: n?.baho ?? null, qoldirgan: n?.qoldirgan ?? null };
  }) })) };
}));

// GET /mezon/sinf?sinf=&chorak= — sinfning hamma fandan chorak bahosi va qoldirgan darslari. Login qaytmaydi
router.get("/mezon/sinf", allow([...MANAGE, "teacher", ...CLASS_ROLES], async (u, req) => {
  const v = z.object({ sinf: z.string().trim().min(1).max(40), chorak: z.coerce.number().int().min(1).max(4) }).safeParse(req.query);
  if (!v.success) throw new Refusal(400, "Sinf va chorakni tanlang");
  const { sinf, chorak } = v.data, mid = chosenSchool(u), { yil } = chorakOf(uzDateStr());
  // Rahbariyat va sinf rahbari hammasini, fan o'qituvchisi faqat o'z fanlarini ko'radi
  const hammasi = isManager(u) || (!!u.class_name && u.class_name === sinf);
  const ozi = hammasi ? [] : (await query<{ fan: string }>(
    `SELECT DISTINCT t.subject AS fan FROM classes c JOIN (SELECT class_id, subject, teacher_id FROM timetable UNION ALL SELECT class_id, subject, teacher_id FROM teacher_subjects) t ON t.class_id = c.id
      WHERE c.maktab_id = $1 AND c.name = $2 AND t.teacher_id::text = $3`, [mid, sinf, String(u["id"] ?? "")])).map((f) => f.fan);
  if (!hammasi && !ozi.length) throw new Refusal(403, "Bu sinfda dars bermaysiz");
  const oquvchilar = await query<{ id: string; login: string; ism: string }>("SELECT id::text AS id, login, full_name AS ism FROM users WHERE maktab_id = $1 AND class_name = $2 ORDER BY full_name", [mid, sinf]);
  const loginlar = oquvchilar.map((o) => o.login), korinadi = (x: { fan: string }) => hammasi || ozi.includes(x.fan);
  const [q, k] = await Promise.all([ballar(loginlar, yil, chorak), choraklik(loginlar, yil, chorak)]);
  const b = q.filter(korinadi), c = k.filter(korinadi), fanlar = [...new Set([...b, ...c].map((x) => x.fan))].sort((x, y) => x.localeCompare(y, "uz"));
  return { fanlar, oquvchilar: oquvchilar.map(({ id, ism, login }) => {
    const bb = b.filter((x) => x.login === login), cc = c.filter((x) => x.login === login), baholar: Record<string, { baho: number | null; fb: number | null }> = {};
    for (const fan of fanlar) {
      const n = toliq(natija(bb.filter((x) => x.fan === fan)), cc.find((x) => x.fan === fan));
      if (n && (n.baho !== null || n.fb !== null)) baholar[fan] = { baho: n.baho, fb: n.fb };
    }
    const yig = (kalit: "sababsiz" | "sababli" | "kech" | "boshqa") => cc.reduce((a, x) => a + x[kalit], 0);
    return { id, ism, baholar, sababsiz: yig("sababsiz"), sababli: yig("sababli"), kech: yig("kech"), boshqa: yig("boshqa") };
  }) };
}));

// GET /mezon/umumiy?chorak= — rahbariyatga: har sinfning o'rtachasi, davomati va yil bo'yi birorta ham bahosi yo'q o'quvchilar
router.get("/mezon/umumiy", allow([...MANAGE], async (u, req) => {
  const c = z.coerce.number().int().min(1).max(4).safeParse(req.query["chorak"]);
  if (!c.success) throw new Refusal(400, "Chorakni tanlang");
  const mid = chosenSchool(u), dan = await mezonDan(mid), { yil } = chorakOf(uzDateStr());
  if (dan === null) return { sinflar: [], bahosiz: [] };
  const l = await query<{ sinf: string; ism: string; baho_soni: number; baho: number; yaxshi: number; sababsiz: number; qoldirgan: number; ball_soni: number; ball: number; bor: boolean }>(
    `WITH o AS (SELECT login, full_name, class_name FROM users WHERE maktab_id = $1 AND COALESCE(substring(class_name FROM '^[0-9]+')::int, 0) >= $2),
          k AS (SELECT login, count(baho) AS n, sum(baho) AS s, count(*) FILTER (WHERE baho >= 4) AS y, sum(sababsiz) AS a, sum(sababsiz + sababli + boshqa) AS q FROM mezon_chorak WHERE yil = $3 AND chorak = $4 AND login IN (SELECT login FROM o) GROUP BY login),
          b AS (SELECT b.login, count(*) FILTER (WHERE i.chorak = $4 AND i.tur = 'fb') AS n, sum(b.ball) FILTER (WHERE i.chorak = $4 AND i.tur = 'fb') AS s FROM mezon_ballar b JOIN mezon_ishlar i ON i.id = b.ish_id WHERE i.yil = $3 AND i.ochirildi IS NULL AND b.login IN (SELECT login FROM o) GROUP BY b.login)
     SELECT o.class_name AS sinf, o.full_name AS ism, COALESCE(k.n, 0)::int AS baho_soni, COALESCE(k.s, 0)::int AS baho, COALESCE(k.y, 0)::int AS yaxshi, COALESCE(k.a, 0)::int AS sababsiz, COALESCE(k.q, 0)::int AS qoldirgan,
            COALESCE(b.n, 0)::int AS ball_soni, COALESCE(b.s, 0)::int AS ball,
            (b.login IS NOT NULL OR EXISTS (SELECT 1 FROM mezon_chorak x WHERE x.login = o.login AND x.yil = $3 AND x.baho IS NOT NULL)) AS bor
       FROM o LEFT JOIN k ON k.login = o.login LEFT JOIN b ON b.login = o.login ORDER BY o.full_name`, [mid, dan, yil, c.data]);
  const nomlar = [...new Set(l.map((x) => x.sinf))].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  return {
    sinflar: nomlar.map((sinf) => {
      const s = l.filter((x) => x.sinf === sinf), yig = (k: "baho_soni" | "baho" | "yaxshi" | "sababsiz" | "qoldirgan" | "ball_soni" | "ball") => s.reduce((a, x) => a + x[k], 0);
      return { sinf, oquvchi: s.length, baho_soni: yig("baho_soni"), baho: yig("baho"), yaxshi: yig("yaxshi"), ball_soni: yig("ball_soni"), ball: yig("ball"), sababsiz: yig("sababsiz"), qoldirgan: yig("qoldirgan") };
    }),
    // Hali hech narsa yuklanmagan maktabda hammani sanab chiqish befoyda
    bahosiz: l.some((x) => x.bor) ? nomlar.flatMap((sinf) => l.filter((x) => x.sinf === sinf && !x.bor).map(({ ism }) => ({ sinf, ism }))) : [],
  };
}));

export default router;
