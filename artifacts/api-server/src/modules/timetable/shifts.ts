// Maktab smenalari: nechta, qachon boshlanadi va tugaydi. Smena vaqtini hamma joy shu yerdan oladi.
import { query, queryOne } from "../../lib/db.js";
import { plusMin } from "../faceid/clock.js";
import { getSettings, type FaceSettings } from "../faceid/settings.js";

/** own — boshlanishini maktabning o'zi belgilagan (aks holda Face ID sozlamasidan yoki standart) */
export interface Shift { start: string; end: string | null; own: boolean }
export interface SchoolShifts { two: boolean; first: Shift; second: Shift | null }

const SECOND_START = "13:00";

/**
 * Vaqt manbasi: maktab belgilagan smena vaqti → Face ID sozlamasi → 2-smena uchun 13:00.
 * 2-smenaning tugashi belgilanmagan bo'lsa null: uni maktab rahbariyati dars jadvaliga qarab qo'yadi.
 */
export async function schoolShifts(mid: number | null): Promise<SchoolShifts> {
  // to_jsonb: 024-migratsiya hali ishga tushmagan bazada ham xato bermaydi
  const m = await queryOne<{ two: boolean; s1: string | null; e1: string | null; s2: string | null; e2: string | null }>(
    `SELECT COALESCE(ikki_smena, FALSE) AS two,
            to_jsonb(m)->>'smena1_boshi' AS s1, to_jsonb(m)->>'smena1_oxiri' AS e1,
            to_jsonb(m)->>'smena2_boshi' AS s2, to_jsonb(m)->>'smena2_oxiri' AS e2
       FROM maktablar m WHERE id = $1`, [mid]);
  // Bir smenali maktabda smena sozlamasi emas, maktabning umumiy sozlamasi ishlaydi
  const face = await getSettings(mid, m?.two ? 1 : 0);
  if (!m?.two) return { two: false, first: { start: face.late_after, end: face.default_end, own: false }, second: null };
  const first: Shift = { start: m.s1 || face.late_after, end: m.e1 || face.default_end, own: !!m.s1 };

  const [saved] = await query<{ data: Partial<FaceSettings> }>(
    "SELECT data FROM face_settings_school WHERE maktab_id = $1 AND smena = 2", [mid]);
  const start2 = saved?.data?.late_after;
  // Ba'zi maktabda 2-smena sozlamasiga 1-smenaning vaqti saqlanib qolgan — u hisobga olinmaydi
  const real = !!start2 && start2 > first.start;
  const start = m.s2 || (real ? start2 : SECOND_START);
  const end = m.e2 || (real ? saved?.data?.default_end : null) || null;
  return { two: true, first, second: { start, end: end && end > start ? end : null, own: !!m.s2 } };
}

/** Sinf → smena. 0 — belgilanmagan: 1-smena deb hisoblanadi, sozlamasi maktabning umumiysi. */
export async function classShifts(mid: number): Promise<Map<string, number>> {
  const rows = await query<{ name: string; smena: number | null }>("SELECT name, smena FROM classes WHERE maktab_id = $1", [mid]);
  return new Map(rows.map((r) => [r.name, r.smena === 1 || r.smena === 2 ? r.smena : 0]));
}

const AFTER_END_MIN = 60; // smena tugagach Face ID yana shuncha ochiq turadi
const NO_END_CLOSE = "19:00"; // 2-smenaning tugashi hali belgilanmagan bo'lsa

/** Face ID sozlamasi, smenaning haqiqiy vaqtlari bilan. Bir smenali maktabda getSettings bilan bir xil. */
export async function shiftSettings(mid: number | null, shift: number): Promise<FaceSettings> {
  const [s, shifts] = await Promise.all([getSettings(mid, shift), schoolShifts(mid)]);
  if (!shifts.second) return s;
  if (shift !== 2) return shifts.first.own ? { ...s, late_after: shifts.first.start, default_end: shifts.first.end ?? s.default_end } : s;
  const { start, end } = shifts.second;
  // Sozlamadagi yopilish vaqti smena tugashidan keyin bo'lsagina to'g'ri: 14:30 standart 1-smenaniki
  const minClose = end ? plusMin(end, 1) : NO_END_CLOSE;
  return {
    ...s, late_after: start, default_end: end ?? "",
    open_from: s.open_from < start ? s.open_from : plusMin(start, -AFTER_END_MIN),
    close_after: s.close_after >= minClose ? s.close_after : end ? plusMin(end, AFTER_END_MIN) : NO_END_CLOSE,
  };
}

/** Kunlik davomat ishlari bitta smena uchun: kimlar va qachon */
export interface ShiftRun {
  /** null — butun maktab */
  classes: string[] | null;
  /** Xabar sarlavhasiga: "" yoki " · 2-smena" */
  label: string;
  arrivedAt: string; summaryAt: string; departAt: string;
  /** Kunning oxirgi smenasi: shundan keyin hisobot hujjati ketadi */
  last: boolean;
}
export const WHOLE_SCHOOL: ShiftRun = {
  classes: null, label: "", arrivedAt: "08:00", summaryAt: "10:00", departAt: "14:30", last: true,
};
const SUMMARY_AFTER_MIN = 120;

/** 2-smenada sinfi bor maktabda kun ikkiga bo'linadi, qolganlarida bitta (avvalgidek) */
export async function shiftRuns(mid: number): Promise<ShiftRun[]> {
  const [shifts, classes] = await Promise.all([schoolShifts(mid), classShifts(mid)]);
  const second = [...classes].filter(([, s]) => s === 2).map(([name]) => name);
  const { first } = shifts;
  // Rahbariyat 1-smena vaqtini o'zi belgilagan bo'lsa, xulosa vaqtlari ham shunga suriladi
  const whole: ShiftRun = !first.own ? WHOLE_SCHOOL : {
    ...WHOLE_SCHOOL, arrivedAt: first.start, summaryAt: plusMin(first.start, SUMMARY_AFTER_MIN),
    departAt: first.end && first.end >= WHOLE_SCHOOL.departAt ? plusMin(first.end, AFTER_END_MIN) : WHOLE_SCHOOL.departAt,
  };
  if (!shifts.second || !second.length) return [whole];

  const names = await query<{ class_name: string }>(
    "SELECT DISTINCT class_name FROM users WHERE maktab_id = $1 AND class_name <> ''", [mid]);
  const s2 = await shiftSettings(mid, 2);
  const { start } = shifts.second;
  return [
    { ...whole, classes: names.map((n) => n.class_name).filter((n) => classes.get(n) !== 2), label: " · 1-smena", last: false },
    {
      classes: second, label: " · 2-smena", last: true,
      arrivedAt: start, summaryAt: plusMin(start, SUMMARY_AFTER_MIN), departAt: s2.close_after,
    },
  ];
}

/** Hozirgacha darsi boshlangan sinflar (null — hammasi): tugma bosilganda kelishi kerak bo'lmaganlar yozilmaydi */
export async function startedClasses(mid: number, now: string): Promise<string[] | null> {
  const runs = await shiftRuns(mid);
  return runs.length < 2 || now >= runs[1]!.arrivedAt ? null : runs[0]!.classes;
}
