// Xalq ta'limi bo'limi rahbari: kim shu rolda, Telegrami qanday ulanadi. Bekor qilingani darhol kirolmaydi.
import { query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";
import { isoUtc } from "../../lib/iso-utc.js";

export const TUMAN_ROL = "tuman_rahbari";
export const TUMAN_LAVOZIM = "Toshloq tumani xalq ta'limi bo'limi rahbari";
const KUTISH_KUN = 7; // shuncha kun /start bosgan ulanmagan odamga raqamini tasdiqlash tugmasi ko'rinadi

// Jadval server ishga tushganda tekshiriladi (idempotent). migrations/041_tuman_rahbari.sql bilan bir xil.
export const tayyor = query(`
CREATE TABLE IF NOT EXISTS tuman_rahbarlari (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name    TEXT        NOT NULL,
  telefon      TEXT        NOT NULL,
  telegram_id  BIGINT,
  qoshildi     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ulandi       TIMESTAMPTZ,
  bekor        TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS tuman_rahbar_telefon ON tuman_rahbarlari (telefon) WHERE bekor IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS tuman_rahbar_telegram ON tuman_rahbarlari (telegram_id) WHERE bekor IS NULL;
`).catch((err) => logger.error({ err }, "Tuman rahbarlari jadvalini yaratishda xato"));

export interface Rahbar { id: string; full_name: string; telefon: string; telegram_id: number | null; qoshildi: string; ulandi: string | null }

// Har so'rovda tekshiriladi, shuning uchun qisqa muddat xotirada turadi
const KESH_MS = 15_000;
let kesh: { at: number; list: Rahbar[] } | null = null;

export async function rahbarlar(yangi = false): Promise<Rahbar[]> {
  if (!yangi && kesh && Date.now() - kesh.at < KESH_MS) return kesh.list;
  await tayyor;
  const list = await query<Rahbar>(
    `SELECT id::text AS id, full_name, telefon, telegram_id, ${isoUtc("qoshildi")} AS qoshildi, ${isoUtc("ulandi")} AS ulandi
       FROM tuman_rahbarlari WHERE bekor IS NULL ORDER BY tuman_rahbarlari.qoshildi`);
  kesh = { at: Date.now(), list };
  return list;
}

export const rahbarTelegram = async (tgId: number): Promise<Rahbar | null> => (await rahbarlar()).find((r) => r.telegram_id === tgId) ?? null;
export const rahbarFaol = async (id: string): Promise<boolean> => (await rahbarlar()).some((r) => r.id === id);
/** Yaqinda qo'shilgan, lekin hali botda raqamini tasdiqlamagan rahbar bormi */
export const kutilayotganBor = async (): Promise<boolean> =>
  (await rahbarlar()).some((r) => r.telegram_id === null && Date.now() - Date.parse(r.qoshildi) < KUTISH_KUN * 86_400_000);

/** "+998 90 123-45-67", "90 123 45 67" → 998901234567. Raqamga o'xshamasa null */
export function telefonRaqami(matn: string): string | null {
  const d = matn.replace(/\D/g, "");
  if (!/^\s*\+?[\d\s()-]+$/.test(matn)) return null;
  if (d.length === 9) return `998${d}`;
  return d.length >= 11 && d.length <= 15 ? d : null;
}
export const telefonMatni = (d: string): string => d.replace(/^998(\d\d)(\d{3})(\d\d)(\d\d)$/, "998 $1 $2 $3 $4").replace(/^/, "+");

const adminId = () => Number(process.env["ADMIN_ID"] ?? "0");
const ADMIN_XATO = "Bu sizning admin akkauntingiz. Unda admin huquqi qoladi, rahbarning o'z raqamini kiriting";

/** `tgId` — admin kontaktni botga ulashgan bo'lsa ma'lum bo'ladi: rahbar raqamini tasdiqlamaydi, /start o'zi yetadi */
export async function rahbarQosh(ism: string, telefon: string, tgId: number | null = null): Promise<Rahbar> {
  const full_name = ism.replace(/\s+/g, " ").trim();
  if (full_name.length < 3 || full_name.length > 80) throw new Refusal(400, "Ism-familiyani to'liq yozing");
  const raqam = telefonRaqami(telefon);
  if (!raqam) throw new Refusal(400, "Telefon raqamini to'liq yozing. Masalan: +998 90 123 45 67");
  if (tgId !== null && tgId === adminId()) throw new Refusal(400, ADMIN_XATO);
  await tayyor;
  const [r] = await query<{ id: string }>(
    `INSERT INTO tuman_rahbarlari (full_name, telefon, telegram_id, ulandi)
     VALUES ($1, $2, $3::bigint, CASE WHEN $3::bigint IS NULL THEN NULL ELSE NOW() END)
     ON CONFLICT DO NOTHING RETURNING id::text AS id`, [full_name, raqam, tgId]);
  if (!r) throw new Refusal(409, "Bu raqam allaqachon qo'shilgan");
  return (await rahbarlar(true)).find((x) => x.id === r.id)!;
}

export async function rahbarBekor(id: string): Promise<void> {
  await tayyor;
  const r = await queryOne("UPDATE tuman_rahbarlari SET bekor = NOW() WHERE id::text = $1 AND bekor IS NULL RETURNING id", [id]);
  kesh = null;
  if (!r) throw new Refusal(404, "Bu odam ro'yxatda yo'q");
}

/** Odam botda o'z raqamini yubordi: ro'yxatdagi hali ulanmagan rahbarniki bo'lsa, Telegrami ulanadi */
export async function rahbarUla(telefon: string, tgId: number): Promise<Rahbar | null> {
  const raqam = telefonRaqami(telefon);
  if (!raqam || tgId === adminId()) return null;
  await tayyor;
  const r = await queryOne<{ id: string }>(
    `UPDATE tuman_rahbarlari SET telegram_id = $2, ulandi = NOW()
      WHERE telefon = $1 AND bekor IS NULL AND telegram_id IS NULL
        AND NOT EXISTS (SELECT 1 FROM tuman_rahbarlari b WHERE b.telegram_id = $2 AND b.bekor IS NULL)
      RETURNING id::text AS id`, [raqam, tgId]);
  return r ? (await rahbarlar(true)).find((x) => x.id === r.id) ?? null : null;
}

export const rahbarPayload = (r: Rahbar) => ({
  id: r.id, role: TUMAN_ROL, full_name: r.full_name, login: `tuman:${r.id}`,
  class_name: null, class_id: null, telegram_id: r.telegram_id, maktab_id: null,
});
