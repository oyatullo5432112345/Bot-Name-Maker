// Excel ro'yxat: tahlil (preview), qo'shish va to'ldirish (commit), yuklangan fayllar tarixi.
// Faqat 5–11 sinflar. Bor o'quvchi takror qo'shilmaydi: yetishmagan ma'lumoti to'ldiriladi, sinfi o'zgargan bo'lsa ko'chiriladi.
// Maktab aniq tanlangan bo'lishi shart (fallback yo'q), boshqa maktabga aralashmasin.

import crypto from "node:crypto";
import { Router, type IRouter, type Request, type RequestHandler } from "express";
import { query, queryOne } from "../../lib/db.js";
import { ismKaliti, ismTozala } from "../../lib/ism.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { getAuthUser, hashPassword, requireManager, schoolOf } from "../auth/session.js";
import { genUniqueLoginId } from "../auth/login-id.js";
import { royxatTayyor } from "./royxat.js";

const router: IRouter = Router();

const MIN_GRADE = 5;
const MAX_GRADE = 11;
const MAX_ROWS = 1000;

type Holat = "new" | "update" | "exists" | "rejected";
interface Qator { class_name: string; full_name: string; birth_date: string; gender: string; ketgan: string }
interface Bor { login: string; class_name: string; full_name: string; birthday: string | null; jins: string }
export interface Analyzed extends Qator { index: number; status: Holat; reason: string; login?: string; ozgarish?: Partial<Omit<Bor, "login">> }

const amal = (fn: (req: Request, mid: number, u: Record<string, unknown>) => Promise<unknown>): RequestHandler => async (req, res) => {
  try {
    await royxatTayyor;
    const u = getAuthUser(req.headers.authorization)!;
    const mid = schoolOf(u);
    if (mid === null) throw new Refusal(400, "Maktab tanlanmagan. Avval Maktablar bo'limida maktabni 'ko'rish' rejimiga o'tkazing");
    res.json(await fn(req, mid, u));
  } catch (err) { replyError(res, err); }
};

/** "02.07.2015" yoki "2015-07-02" ni bazaga yoziladigan ko'rinishga keltiradi. Noto'g'ri bo'lsa bo'sh */
export function sana(v: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v) ?? /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(v);
  if (!m) return "";
  const iso = m[1]!.length === 4 ? v : `${m[3]}-${m[2]}-${m[1]}`;
  const d = new Date(`${iso}T00:00:00Z`);
  const yil = Number(iso.slice(0, 4));
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(iso) && yil >= 1995 && yil <= new Date().getFullYear() - 3 ? iso : "";
}

function gradeOf(cls: string): number | null {
  const m = /^(\d{1,2})-/.exec(cls);
  return m ? Number(m[1]) : null;
}

function readRows(body: unknown): Qator[] {
  const rows = (body as { rows?: unknown } | undefined)?.rows;
  if (!Array.isArray(rows) || rows.length === 0 || rows.length > MAX_ROWS) throw new Refusal(400, `Qatorlar bo'sh yoki ${MAX_ROWS} tadan oshmasin`);
  const matn = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 150);
  return (rows as Record<string, unknown>[]).map((r) => ({
    class_name: matn(r?.["class_name"]), full_name: ismTozala(matn(r?.["full_name"])), birth_date: sana(matn(r?.["birth_date"])),
    gender: ["Erkak", "Ayol"].find((j) => j === r?.["gender"]) ?? "", ketgan: matn(r?.["ketgan"]),
  }));
}

function countOf(rows: Analyzed[]) {
  const soni = (h: Holat) => rows.filter((r) => r.status === h).length;
  return { new: soni("new"), update: soni("update"), exists: soni("exists"), rejected: soni("rejected") };
}

const kunKorinish = (iso: string) => iso.split("-").reverse().join(".");

/** Qatorlarni bazadagi o'quvchilar bilan solishtiradi */
async function analyze(input: Qator[], mid: number): Promise<{ rows: Analyzed[]; newClasses: string[] }> {
  const bor = (await query<Bor>(
    "SELECT login, class_name, full_name, birthday::text AS birthday, jins FROM users WHERE maktab_id = $1", [mid]))
    .map((o) => ({ ...o, kalit: ismKaliti(o.full_name) }));
  const toliq = new Map<string, typeof bor>(), qisqa = new Map<string, typeof bor>();
  const qosh = (m: Map<string, typeof bor>, k: string, o: (typeof bor)[number]) => { const r = m.get(k); if (r) r.push(o); else m.set(k, [o]); };
  for (const o of bor) { qosh(toliq, o.kalit.join(" "), o); qosh(qisqa, `${o.class_name}|${o.kalit.slice(0, 2).join(" ")}`, o); }
  const faylda = new Map<string, number>(); // sinfda bir xil familya va ism nechta
  for (const r of input) { const k = `${r.class_name}|${ismKaliti(r.full_name).slice(0, 2).join(" ")}`; faylda.set(k, (faylda.get(k) ?? 0) + 1); }

  const existingClasses = new Set((await query<{ name: string }>("SELECT name FROM classes WHERE maktab_id = $1", [mid])).map((c) => c.name));
  const seen = new Set<string>(), band = new Set<string>(), newClasses = new Set<string>();

  /** Shu qator bazadagi kim: avval sinfidagi to'liq ism, keyin sinfidagi yagona familya-ism, oxirida boshqa sinfdagi to'liq ism */
  function top(r: Qator, k: string[]): (typeof bor)[number] | null {
    const ayni = toliq.get(k.join(" ")) ?? [];
    const sinfida = ayni.find((o) => o.class_name === r.class_name && !band.has(o.login));
    if (sinfida) return sinfida;
    const q = `${r.class_name}|${k.slice(0, 2).join(" ")}`;
    const yaqin = qisqa.get(q) ?? [];
    if (k.length >= 2 && yaqin.length === 1 && faylda.get(q) === 1 && !band.has(yaqin[0]!.login) && (k.length === 2 || yaqin[0]!.kalit.length === 2)) return yaqin[0]!;
    // Otasining ismi bilan to'liq mos va maktabda yagona bo'lsa, o'sha o'quvchi sinfini almashtirgan
    return k.length >= 3 && ayni.length === 1 && !band.has(ayni[0]!.login) ? ayni[0]! : null;
  }

  const rows = input.map((r, index): Analyzed => {
    const base = { index, ...r };
    if (!r.class_name || !r.full_name) return { ...base, status: "rejected", reason: "Sinf yoki ism bo'sh" };
    const g = gradeOf(r.class_name);
    if (g === null || g < MIN_GRADE || g > MAX_GRADE) return { ...base, status: "rejected", reason: `Platformada faqat ${MIN_GRADE}–${MAX_GRADE} sinflar` };
    if (r.ketgan) return { ...base, status: "rejected", reason: `Maktabdan chiqqan: ${r.ketgan}` };

    const kalit = ismKaliti(r.full_name);
    const key = `${r.class_name}|${kalit.join(" ")}|${r.birth_date}`;
    if (seen.has(key)) return { ...base, status: "exists", reason: "Fayl ichida takrorlangan" };
    seen.add(key);

    const o = top(r, kalit);
    if (o) {
      band.add(o.login);
      const oz: NonNullable<Analyzed["ozgarish"]> = {}, izoh: string[] = [];
      if (o.class_name !== r.class_name) { oz.class_name = r.class_name; izoh.push(`sinfi ${o.class_name} dan ${r.class_name} ga`); }
      const toza = r.full_name.split(" ").length > o.full_name.trim().split(/\s+/).length ? r.full_name : ismTozala(o.full_name);
      if (toza !== o.full_name) { oz.full_name = toza; izoh.push("ism yozuvi"); }
      if (r.birth_date && r.birth_date !== o.birthday) { oz.birthday = r.birth_date; izoh.push(`tug'ilgan sana ${kunKorinish(r.birth_date)}`); }
      if (r.gender && r.gender !== o.jins) { oz.jins = r.gender; izoh.push("jinsi"); }
      if (oz.class_name && !existingClasses.has(r.class_name)) newClasses.add(r.class_name);
      return izoh.length ? { ...base, status: "update", reason: izoh.join(", "), login: o.login, ozgarish: oz } : { ...base, status: "exists", reason: "Hammasi joyida" };
    }
    const izoh: string[] = [];
    if (!existingClasses.has(r.class_name)) { newClasses.add(r.class_name); izoh.push("yangi sinf ochiladi"); }
    const oxshash = bor.find((x) => x.class_name !== r.class_name && x.kalit.slice(0, 2).join(" ") === kalit.slice(0, 2).join(" "));
    if (oxshash) izoh.push(`${oxshash.class_name} da ham ${oxshash.full_name} bor`);
    return { ...base, status: "new", reason: izoh.join(", ") };
  });

  return { rows, newClasses: Array.from(newClasses).sort((a, b) => a.localeCompare(b, "uz", { numeric: true })) };
}

// Login: ismdan + tasodifiy raqam, users/staff ichida band bo'lmasin
async function makeLogin(fullName: string): Promise<string> {
  const first = (fullName.trim().split(/\s+/)[0] ?? "user").toLowerCase().replace(/[^a-z]/g, "") || "user";
  let login = `${first}${Math.floor(100 + Math.random() * 900)}`;
  for (let i = 0; i < 25; i++) {
    const taken = await queryOne(
      "SELECT 1 AS x FROM users WHERE LOWER(login) = LOWER($1) UNION SELECT 1 FROM staff WHERE LOWER(login) = LOWER($1)",
      [login],
    );
    if (!taken) return login;
    login = `${first}${Math.floor(100 + Math.random() * 900)}`;
  }
  return `${first}${Date.now()}`;
}

// POST /api/bulk/preview { rows }: faqat tahlil, hech narsa yozilmaydi
router.post("/bulk/preview", requireManager, amal(async (req, mid) => {
  const { rows, newClasses } = await analyze(readRows(req.body), mid);
  return { rows: rows.map(({ login: _l, ozgarish: _o, ...r }) => r), new_classes: newClasses, counts: countOf(rows) };
}));

// POST /api/bulk/commit { rows, fayl }: qayta tahlil qilib, yangilarini qo'shadi va borlarini to'ldiradi
router.post("/bulk/commit", requireManager, amal(async (req, mid, u) => {
  const input = readRows(req.body);
  const { rows: analyzed, newClasses } = await analyze(input, mid);

  const classes_created: string[] = [];
  for (const cn of newClasses) {
    const r = await queryOne<{ name: string }>(
      `INSERT INTO classes (name, maktab_id) SELECT $1, $2
        WHERE NOT EXISTS (SELECT 1 FROM classes WHERE name = $1 AND maktab_id = $2) RETURNING name`, [cn, mid]);
    if (r) classes_created.push(cn);
  }

  const errors: { full_name: string; error: string }[] = [];
  let updated = 0;
  for (const a of analyzed) {
    if (a.status !== "update") continue;
    try {
      const { class_name = null, full_name = null, birthday = null, jins = null } = a.ozgarish!;
      await query(
        `UPDATE users SET class_name = COALESCE($3, class_name), full_name = COALESCE($4, full_name), birthday = COALESCE($5::date, birthday), jins = COALESCE($6, jins)
          WHERE login = $1 AND maktab_id = $2`, [a.login, mid, class_name, full_name, birthday, jins]);
      updated++;
    } catch (err) { errors.push({ full_name: a.full_name, error: (err as Error).message }); }
  }

  // O'quvchi faqat ID bilan kiradi va kodni o'zi yaratadi: parol hech kimga ma'lum bo'lmagan tasodifiy qiymat
  const parol = await hashPassword(crypto.randomBytes(24).toString("hex"));
  const created: { full_name: string; class_name: string; login_id: string }[] = [];
  const boshi = Date.now();
  for (const a of analyzed) {
    if (a.status !== "new") continue;
    try {
      const login = await makeLogin(a.full_name);
      const login_id = await genUniqueLoginId(mid, "student");
      await query(
        `INSERT INTO users (telegram_id, full_name, phone_number, class_name, login, password, login_id, maktab_id, registration_date, birthday, jins)
         VALUES ($1, $2, '', $3, $4, $5, $6, $7, NOW(), $8, $9)`,
        [boshi + a.index, a.full_name, a.class_name, login, parol, login_id, mid, a.birth_date || null, a.gender]);
      created.push({ full_name: a.full_name, class_name: a.class_name, login_id });
    } catch (err) { errors.push({ full_name: a.full_name, error: (err as Error).message }); }
  }

  const counts = countOf(analyzed);
  await query("INSERT INTO yuklangan_royxatlar (maktab_id, fayl, kim, qatorlar, natija) VALUES ($1, $2, $3, $4, $5)", [
    mid, String((req.body as { fayl?: unknown }).fayl ?? "").slice(0, 120), String(u["full_name"] ?? ""), JSON.stringify(input),
    JSON.stringify({ qoshildi: created.length, toldirildi: updated, bor: counts.exists, rad: counts.rejected }),
  ]);
  return { classes_created, created, updated, errors, counts };
}));

// GET /api/bulk/tarix: shu maktabga yuklangan ro'yxatlar
router.get("/bulk/tarix", requireManager, amal((_req, mid) => query(
  `SELECT id::text AS id, fayl, kim, natija, jsonb_array_length(qatorlar) AS qator, to_char(yuklandi AT TIME ZONE 'Asia/Tashkent', 'DD.MM.YYYY HH24:MI') AS vaqt
     FROM yuklangan_royxatlar WHERE maktab_id = $1 ORDER BY yuklandi DESC LIMIT 30`, [mid])));

router.get("/bulk/tarix/:id", requireManager, amal(async (req, mid) => {
  const r = await queryOne<{ qatorlar: Qator[] }>("SELECT qatorlar FROM yuklangan_royxatlar WHERE id::text = $1 AND maktab_id = $2", [req.params["id"], mid]);
  if (!r) throw new Refusal(404, "Ro'yxat topilmadi");
  return r.qatorlar;
}));

export default router;
