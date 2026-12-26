// BSB va CHSB bo'yicha baholash: maktab yoqadi, o'qituvchi ish qo'shib ball qo'yadi, o'quvchi natijasini ko'radi.
// Besh ballik baholar (grades) va tanga hisobiga tegilmaydi.
import { Router, type IRouter } from "express";
import { z } from "zod";
import { KUNDALIK_MAKTABLARI } from "../../bot/taklif.js";
import { query, queryOne } from "../../lib/db.js";
import { fanRu } from "../../lib/fanlar-ru.js";
import { logger } from "../../lib/logger.js";
import { notifyUser } from "../../lib/notify.js";
import { Refusal } from "../../lib/reply-error.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { oquvchiTili, tilda, type Til } from "../../lib/til.js";
import { MANAGE, allow, chosenSchool, isManager, nameOf, type AuthUser } from "../faceid/access.js";
import { DATE_RE } from "../faceid/clock.js";
import { Yuklama, emaktabdan } from "./emaktab.js";
import { ISH_NOMI, MAX, ballar, bolaMezoni, chorakOf, choraklik, mezonDan, mezonli, natija, toliq, type Tur } from "./hisob.js";
import { tayyor } from "./schema.js";

const router: IRouter = Router();
const USTOZ = [...MANAGE, "teacher", "sinf_rahbari", "boshlangich_oqituvchi"];
const YIGINDI = ["bsb", "loyiha"]; // birgalikda 50 ball

const Chorak = z.coerce.number().int().min(1).max(4);
const Sana = z.string().regex(DATE_RE).refine((d) => !Number.isNaN(Date.parse(d)));
const YangiIsh = z.object({ sinf: z.string().trim().min(1).max(40), fan: z.string().trim().min(1).max(80), chorak: Chorak, tur: z.enum(["fb", "bsb", "loyiha", "chsb"]), max: z.number().int().min(1).max(50), sana: Sana });
const Ballar = z.record(z.string(), z.number().int().min(0).max(50).nullable());

function oqi<T>(shakl: z.ZodType<T, z.ZodTypeDef, unknown>, v: unknown, xato: string): T {
  const r = shakl.safeParse(v);
  if (!r.success) throw new Refusal(400, xato);
  return r.data;
}
const joriyYil = () => chorakOf(uzDateStr()).yil;

/** Shu sinfda shu fandan dars beradimi (jadval yoki biriktirilgan fan) */
async function darsBeradi(u: AuthUser, mid: number, sinf: string, fan: string): Promise<boolean> {
  return !!await queryOne(
    `SELECT 1 FROM classes c WHERE c.maktab_id = $1 AND c.name = $2 AND (
       EXISTS (SELECT 1 FROM timetable t WHERE t.class_id = c.id AND t.subject = $3 AND t.teacher_id::text = $4)
       OR EXISTS (SELECT 1 FROM teacher_subjects s WHERE s.class_id = c.id AND s.subject = $3 AND s.teacher_id::text = $4))`, [mid, sinf, fan, String(u["id"] ?? "")]);
}

interface IshQatori { id: string; class_name: string; fan: string; tur: Tur; max: number; yil: number; chorak: number }
/** O'zgartirish: ishni qo'shgan o'qituvchi, shu fandan dars beradigan o'qituvchi yoki rahbariyat */
async function ishniTop(u: AuthUser, id: unknown): Promise<IshQatori & { mid: number }> {
  await tayyor;
  const mid = chosenSchool(u);
  const i = await queryOne<IshQatori & { ustoz_login: string }>(
    `SELECT id, class_name, fan, tur, max_ball::int AS max, yil::int AS yil, chorak::int AS chorak, ustoz_login FROM mezon_ishlar WHERE id::text = $1 AND maktab_id = $2 AND ochirildi IS NULL`, [String(id), mid]);
  if (!i) throw new Refusal(404, "Ish topilmadi. Sahifani yangilang");
  if (!isManager(u) && i.ustoz_login !== u.login && !(await darsBeradi(u, mid, i.class_name, i.fan))) throw new Refusal(403, "Bu ishni boshqa o'qituvchi qo'shgan");
  return { ...i, mid };
}

/** Eng yuqori ball me'yori: kundalik 10, CHSB 40 va bitta, BSB bilan loyiha birga 50 */
async function meyor(mid: number, v: { sinf: string; fan: string; yil: number; chorak: number; tur: Tur; max: number }, ozi: string | null): Promise<void> {
  if (v.tur === "fb") { if (v.max !== MAX.fb) throw new Refusal(400, "Kundalik baho 10 ballik bo'ladi"); return; }
  if (v.tur === "chsb" && v.max !== MAX.chsb) throw new Refusal(400, "CHSB 40 ballik bo'ladi");
  const bor = (await queryOne<{ n: number; yig: number }>(
    `SELECT COUNT(*)::int AS n, COALESCE(SUM(max_ball), 0)::int AS yig FROM mezon_ishlar WHERE maktab_id = $1 AND class_name = $2 AND fan = $3 AND yil = $4 AND chorak = $5 AND tur = ANY($6) AND ochirildi IS NULL AND ($7::text IS NULL OR id::text <> $7)`,
    [mid, v.sinf, v.fan, v.yil, v.chorak, v.tur === "chsb" ? ["chsb"] : YIGINDI, ozi]))!;
  if (v.tur === "chsb") { if (bor.n) throw new Refusal(409, "Bu chorakda CHSB bor. O'sha qatorni oching"); return; }
  if (bor.yig + v.max > MAX.bsb) throw new Refusal(409, `BSB va loyiha ishlari birga 50 balldan oshmaydi. Hozir ${bor.yig} ball band, ${MAX.bsb - bor.yig} ball qoldi`);
}

// GET /mezon/holat — maktabda yoqilganmi va hozir qaysi chorak
router.get("/mezon/holat", allow([...USTOZ, "student"], async (u) => {
  const hozir = chorakOf(uzDateStr());
  if (u.role === "student") {
    const o = await queryOne<{ maktab_id: number; class_name: string }>("SELECT maktab_id, class_name FROM users WHERE login = $1", [u.login]);
    const dan = o ? await mezonDan(o.maktab_id) : null;
    return { ...hozir, dan, yoqilgan: mezonli(dan, o?.class_name), video: !!o && KUNDALIK_MAKTABLARI.includes(o.maktab_id) };
  }
  const dan = await mezonDan(chosenSchool(u));
  return { ...hozir, dan, yoqilgan: dan !== null };
}));

// PATCH /mezon/sozlama { dan } — null: o'chiq, aks holda shu sinfdan boshlab. Qo'yilgan ballar saqlanib qoladi
router.patch("/mezon/sozlama", allow(MANAGE, async (u, req) => {
  const { dan } = oqi(z.object({ dan: z.number().int().min(1).max(11).nullable() }), req.body, "Sinfni to'g'ri tanlang");
  await tayyor;
  await query("UPDATE maktablar SET mezon_dan = $2 WHERE id = $1", [chosenSchool(u), dan]);
  return { ok: true };
}, "Baholash tizimini maktab rahbariyati tanlaydi"));

// GET /mezon/maktablar — admin: qaysi maktab qaysi tizimda
router.get("/mezon/maktablar", allow(["admin"], async () => {
  await tayyor;
  return query("SELECT id, nom, mezon_dan::int AS dan FROM maktablar WHERE deleted_at IS NULL ORDER BY id");
}, "Faqat tuman admini"));

// PATCH /mezon/maktablar { idlar, dan } — admin bir nechta maktabga birdan belgilaydi
router.patch("/mezon/maktablar", allow(["admin"], async (_u, req) => {
  const v = oqi(z.object({ idlar: z.array(z.number().int()).min(1).max(500), dan: z.number().int().min(1).max(11).nullable() }), req.body, "Maktablarni tanlang");
  await tayyor;
  const r = await query("UPDATE maktablar SET mezon_dan = $2 WHERE id = ANY($1) AND deleted_at IS NULL RETURNING id", [v.idlar, v.dan]);
  return { soni: r.length };
}, "Faqat tuman admini"));

// GET /mezon/fanlar?sinf= — jadvaldagi va shu yil ball qo'yilgan fanlar
router.get("/mezon/fanlar", allow(USTOZ, async (u, req) => {
  const { sinf } = oqi(YangiIsh.pick({ sinf: true }), req.query, "Sinfni tanlang");
  await tayyor;
  return (await query<{ fan: string }>(
    `SELECT DISTINCT fan FROM (
       SELECT t.subject AS fan FROM classes c JOIN (SELECT class_id, subject FROM timetable UNION ALL SELECT class_id, subject FROM teacher_subjects) t ON t.class_id = c.id WHERE c.maktab_id = $1 AND c.name = $2
       UNION ALL SELECT fan FROM mezon_ishlar WHERE maktab_id = $1 AND class_name = $2 AND yil = $3 AND ochirildi IS NULL) x
      WHERE fan <> '' ORDER BY fan`, [chosenSchool(u), sinf, joriyYil()])).map((f) => f.fan);
}));

// GET /mezon/jurnal?sinf=&fan=&chorak= — login qaytmaydi
router.get("/mezon/jurnal", allow(USTOZ, async (u, req) => {
  const q = oqi(YangiIsh.pick({ sinf: true, fan: true, chorak: true }), req.query, "Sinf, fan va chorakni tanlang");
  await tayyor;
  const mid = chosenSchool(u), yil = joriyYil();
  const dars = isManager(u) || await darsBeradi(u, mid, q.sinf, q.fan), hammasi = dars || (!!u.class_name && u.class_name === q.sinf);
  const [ishlar, oquvchilar] = await Promise.all([
    query<{ id: string; tur: Tur; max: number; sana: string; ustoz: string; ozi: boolean }>(
      `SELECT id, tur, max_ball::int AS max, to_char(sana, 'YYYY-MM-DD') AS sana, ustoz_ism AS ustoz, ustoz_login = $6 AS ozi FROM mezon_ishlar
        WHERE maktab_id = $1 AND class_name = $2 AND fan = $3 AND yil = $4 AND chorak = $5 AND ochirildi IS NULL AND ($7 OR ustoz_login = $6) ORDER BY sana, yaratildi`,
      [mid, q.sinf, q.fan, yil, q.chorak, u.login, hammasi]),
    query<{ id: string; login: string; ism: string }>("SELECT id::text AS id, login, full_name AS ism FROM users WHERE maktab_id = $1 AND class_name = $2 ORDER BY full_name", [mid, q.sinf]),
  ]);
  const bor = new Set(ishlar.map((i) => i.id));
  const loginlar = oquvchilar.map((o) => o.login), jurnaldan = hammasi ? await choraklik(loginlar, yil, q.chorak, q.fan) : [];
  const qoyilgan = (await ballar(loginlar, yil, q.chorak, q.fan)).filter((b) => hammasi || bor.has(b.id));
  return {
    ishlar: ishlar.map(({ ozi, ...i }) => ({ ...i, tahrir: dars || ozi })),
    oquvchilar: oquvchilar.map(({ login, ...o }) => {
      const l = qoyilgan.filter((b) => b.login === login);
      return { ...o, ballar: Object.fromEntries(l.filter((b) => bor.has(b.id)).map((b) => [b.id, b.ball])), natija: toliq(natija(l), jurnaldan.find((c) => c.login === login)) };
    }),
  };
}));

router.post("/mezon/ish", allow(USTOZ, async (u, req) => {
  const v = oqi(YangiIsh, req.body, "Sinf, fan, sana va ballni to'ldiring");
  await tayyor;
  const mid = chosenSchool(u), yil = joriyYil();
  if (!mezonli(await mezonDan(mid), v.sinf)) throw new Refusal(409, "Bu sinf 5 ballik tizimda baholanadi");
  if (!await queryOne("SELECT 1 FROM classes WHERE maktab_id = $1 AND name = $2", [mid, v.sinf])) throw new Refusal(404, "Bunday sinf yo'q");
  if (v.sana > uzDateStr()) throw new Refusal(400, "Sana kelajakda bo'lmasin");
  await meyor(mid, { ...v, yil }, null);
  return queryOne(
    `INSERT INTO mezon_ishlar (maktab_id, class_name, fan, yil, chorak, tur, max_ball, sana, ustoz_login, ustoz_ism) VALUES ($1, $2, $3, $4, $5, $6, $7, $8::date, $9, $10) RETURNING id`,
    [mid, v.sinf, v.fan, yil, v.chorak, v.tur, v.max, v.sana, u.login, nameOf(u)]);
}));

// Faqat sana va eng yuqori ball o'zgaradi
router.put("/mezon/ish/:id", allow(USTOZ, async (u, req) => {
  const v = oqi(YangiIsh.pick({ max: true, sana: true }), req.body, "Sana va ballni to'ldiring"), i = await ishniTop(u, req.params["id"]);
  if (v.sana > uzDateStr()) throw new Refusal(400, "Sana kelajakda bo'lmasin");
  await meyor(i.mid, { ...i, sinf: i.class_name, max: v.max }, i.id);
  const eng = (await queryOne<{ b: number }>("SELECT COALESCE(MAX(ball), 0)::int AS b FROM mezon_ballar WHERE ish_id = $1", [i.id]))!.b;
  if (eng > v.max) throw new Refusal(409, `Bu ishda ${eng} ball olgan o'quvchi bor, undan past qilib bo'lmaydi`);
  await query("UPDATE mezon_ishlar SET max_ball = $2, sana = $3::date WHERE id = $1", [i.id, v.max, v.sana]);
  return { ok: true };
}));

// Yozuv bazada qoladi, faqat hisobga olinmaydi
router.delete("/mezon/ish/:id", allow(USTOZ, async (u, req) => {
  const { id } = await ishniTop(u, req.params["id"]);
  await query("UPDATE mezon_ishlar SET ochirildi = NOW() WHERE id = $1", [id]);
  return { ok: true };
}));

const xabar = (i: IshQatori, ball: number, ustoz: string, til: Til): string => {
  const L = tilda(til);
  return `📝 *${L("Yangi ball", "Новый балл")}*\n\n📚 ${L("Fan", "Предмет")}: ${L(i.fan, fanRu(i.fan))}\n🔢 ${ISH_NOMI[til][i.tur]}: *${ball}* / ${i.max}${ustoz ? `\n👤 ${L("O'qituvchi", "Учитель")}: ${ustoz}` : ""}`;
};

// PUT /mezon/ish/:id/ballar { ballar: { o'quvchi id: ball yoki null } } — null ballni olib tashlaydi
router.put("/mezon/ish/:id/ballar", allow(USTOZ, async (u, req) => {
  const { ballar: b } = oqi(z.object({ ballar: Ballar }), req.body, "Ballar noto'g'ri yozilgan"), i = await ishniTop(u, req.params["id"]);
  if (Object.values(b).some((x) => x !== null && (x > i.max || (i.tur === "fb" && x < 1)))) throw new Refusal(400, i.tur === "fb" ? "Kundalik baho 1 dan 10 gacha bo'ladi" : `Ball 0 dan ${i.max} gacha bo'ladi`);
  const oquvchilar = await query<{ id: string; login: string; telegram_id: number | null }>(
    "SELECT id::text AS id, login, telegram_id FROM users WHERE maktab_id = $1 AND class_name = $2 AND id::text = ANY($3)", [i.mid, i.class_name, Object.keys(b)]);
  const qoy = oquvchilar.filter((o) => b[o.id] !== null), ol = oquvchilar.filter((o) => b[o.id] === null);
  if (ol.length) await query("DELETE FROM mezon_ballar WHERE ish_id = $1 AND login = ANY($2)", [i.id, ol.map((o) => o.login)]);
  const ozgardi = new Set((qoy.length ? await query<{ login: string }>(
    `INSERT INTO mezon_ballar (ish_id, login, ball) SELECT $1, * FROM unnest($2::text[], $3::int[])
     ON CONFLICT (ish_id, login) DO UPDATE SET ball = EXCLUDED.ball, qoyildi = NOW() WHERE mezon_ballar.ball <> EXCLUDED.ball RETURNING login`,
    [i.id, qoy.map((o) => o.login), qoy.map((o) => b[o.id])]) : []).map((r) => r.login));
  void (async () => {
    for (const o of qoy) if (o.telegram_id && ozgardi.has(o.login)) await notifyUser(o.telegram_id, xabar(i, b[o.id]!, nameOf(u), await oquvchiTili(o.login)));
  })().catch((err) => logger.warn({ err }, "ball xabari yuborilmadi"));
  return { saqlandi: oquvchilar.length };
}));

// POST /mezon/emaktab { saqla, jurnallar, mosliklar } — saqla: false bo'lsa faqat nima qo'shilishini aytadi
router.post("/mezon/emaktab", allow(USTOZ, async (u, req) => emaktabdan(u, oqi(Yuklama, req.body, "Fayl o'qilmadi. eMaktab'dan qayta yuklab oling"))));

// GET /mezon/ozim?chorak= — o'quvchining o'z natijasi
router.get("/mezon/ozim", allow(["student"], async (u, req) => {
  const hozir = chorakOf(uzDateStr());
  return { fanlar: await bolaMezoni(u.login, hozir.yil, oqi(Chorak.default(hozir.chorak), req.query["chorak"], "Chorakni tanlang")) };
}));

export default router;
