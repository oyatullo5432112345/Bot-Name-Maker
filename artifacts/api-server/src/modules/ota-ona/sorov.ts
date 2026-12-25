// Ota-ona umumiy QR kod orqali ulanadi: farzandini ismi bilan topadi, sinf rahbari yoki rahbariyat tasdiqlaydi.
// Tasdiqlanmaguncha bola haqida hech narsa ko'rinmaydi.
import { InlineKeyboard } from "grammy";
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { ismKaliti } from "../../lib/ism.js";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";
import { esc, isRealTelegramId, sendToChat } from "../../lib/tg-shared.js";
import { oquvchiTili, tilda } from "../../lib/til.js";
import { mgmtRecipients } from "../faceid/recipients.js";
import { tayyor as oilaTayyor } from "../oila/ombor.js";
import { IS_HEAD } from "../staff/class-teacher.js";
import { telefonMatni } from "../tuman/rahbarlar.js";
import { tayyor as havolaTayyor } from "./schema.js";

// migrations/059_ota_ona_sorov.sql bilan bir xil
export const tayyor = Promise.all([havolaTayyor, oilaTayyor]).then(() => query(`
CREATE TABLE IF NOT EXISTS ota_ona_sorovlar (
  id           UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  telegram_id  BIGINT      NOT NULL,
  login        TEXT        NOT NULL,
  ism          TEXT        NOT NULL DEFAULT '',
  username     TEXT        NOT NULL DEFAULT '',
  telefon      TEXT        NOT NULL DEFAULT '',
  kim          TEXT        NOT NULL CHECK (kim IN ('ota', 'ona', 'yaqin')),
  holat        TEXT        NOT NULL DEFAULT 'kutilmoqda' CHECK (holat IN ('kutilmoqda', 'tasdiqlandi', 'rad')),
  qaror_kim    TEXT        NOT NULL DEFAULT '',
  qaror_vaqti  TIMESTAMPTZ,
  yuborildi    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS ota_ona_sorov_bitta ON ota_ona_sorovlar (telegram_id, login) WHERE holat = 'kutilmoqda';
CREATE INDEX IF NOT EXISTS ota_ona_sorov_bola ON ota_ona_sorovlar (login, holat);
`)).catch((err) => logger.error({ err }, "ota_ona_sorovlar jadvalini yaratishda xato"));

export const KIM = { ota: "Otasi", ona: "Onasi", yaqin: "Boshqa yaqini" } as const;
export const KIM_RU: Record<Kim, string> = { ota: "Отец", ona: "Мать", yaqin: "Другой родственник" };
export type Kim = keyof typeof KIM;

/** Bitta harf farq qilsa ham bir xil so'z: "Karimov" va "Karimof" */
function yaqin(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const x = a.slice(i), y = b.slice(i);
  return x.slice(1) === y.slice(1) || x.slice(1) === y || x === y.slice(1);
}

export interface Topilgan { login: string; full_name: string }
/** Familya va ism. Otasining ismi ko'rsatilmaydi: QR hammaga ochiq */
export const qisqaIsm = (full: string) => full.trim().split(/\s+/).slice(0, 2).join(" ");

/** Sinfdan yozilgan ism bo'yicha qidiradi. Familya ham, ism ham mos kelishi shart; ro'yxat hech qachon berilmaydi */
export async function bolaQidir(sinfId: string, matn: string): Promise<Topilgan[]> {
  const soz = ismKaliti(matn).filter(Boolean);
  if (soz.length < 2) return [];
  const bolalar = await query<Topilgan>("SELECT u.login, u.full_name FROM users u JOIN classes c ON c.name = u.class_name AND c.maktab_id = u.maktab_id WHERE c.id::text = $1", [sinfId]);
  const mos = (teng: (a: string, b: string) => boolean) => bolalar.filter((b) => {
    const [f = "", i = "", ...qolgan] = ismKaliti(b.full_name), [x, y, ...ota] = soz as [string, string, ...string[]];
    const tartib = (teng(x, f) && teng(y, i)) || (teng(x, i) && teng(y, f));
    return tartib && ota.every((o) => qolgan.length === 0 || qolgan.some((q) => teng(o, q)));
  });
  const aniq = mos((a, b) => a === b);
  return aniq.length ? aniq : mos(yaqin);
}

interface Yuboruvchi { telegram_id: number; ism: string; username: string; telefon: string }

const TAFSILOT = `s.id::text AS id, s.telegram_id::float8 AS telegram_id, s.login, s.ism, s.username, s.telefon, s.kim, s.holat, s.qaror_kim,
  to_char(s.yuborildi AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS yuborildi, u.full_name AS bola, u.class_name AS sinf, u.maktab_id, c.id::text AS sinf_id,
  (SELECT o.full_name FROM users o WHERE o.telegram_id = s.telegram_id LIMIT 1) AS oquvchi_akkaunti,
  (s.telefon <> '' AND (RIGHT(regexp_replace(COALESCE(u.phone_number, ''), '\\D', '', 'g'), 9) = RIGHT(s.telefon, 9)
    OR EXISTS (SELECT 1 FROM oila_azolari men JOIN oila_azolari a ON a.oila = men.oila AND a.ochirildi IS NULL
                WHERE men.shaxs = u.id AND men.ochirildi IS NULL AND RIGHT(regexp_replace(a.telefon, '\\D', '', 'g'), 9) = RIGHT(s.telefon, 9)))) AS raqam_mos`;
const MANBA = "ota_ona_sorovlar s JOIN users u ON u.login = s.login LEFT JOIN classes c ON c.name = u.class_name AND c.maktab_id = u.maktab_id";
export interface Sorov {
  id: string; telegram_id: number; login: string; ism: string; username: string; telefon: string; kim: Kim; holat: "kutilmoqda" | "tasdiqlandi" | "rad";
  qaror_kim: string; yuborildi: string; bola: string; sinf: string; maktab_id: number; sinf_id: string | null; oquvchi_akkaunti: string | null; raqam_mos: boolean;
}

/** Javob kutayotganlar. sinfId bo'lmasa, maktabning hammasi */
export async function kutayotganlar(mid: number, sinfId: string | null): Promise<Sorov[]> {
  await tayyor;
  return query<Sorov>(`SELECT ${TAFSILOT} FROM ${MANBA} WHERE s.holat = 'kutilmoqda' AND u.maktab_id = $1 AND ($2::text IS NULL OR c.id::text = $2) ORDER BY s.yuborildi LIMIT 200`, [mid, sinfId]);
}

export async function sorovYubor(y: Yuboruvchi, login: string, kim: Kim): Promise<void> {
  await tayyor;
  const id = await inTransaction(async (tx) => {
    await tx("SELECT pg_advisory_xact_lock(hashtext('ota-ona-sorov:' || $1))", [login]);
    const [n] = await tx<{ ulangan: boolean; kutadi: boolean; rad: number; kunlik: number; bolaga: number }>(
      `SELECT EXISTS (SELECT 1 FROM ota_ona_telegram t JOIN ota_ona_havolalar h ON h.id = t.havola_id AND h.bekor IS NULL WHERE t.telegram_id = $1 AND h.login = $2) AS ulangan,
              COALESCE(bool_or(login = $2 AND telegram_id = $1 AND holat = 'kutilmoqda'), FALSE) AS kutadi,
              COUNT(*) FILTER (WHERE login = $2 AND telegram_id = $1 AND holat = 'rad' AND yuborildi > NOW() - INTERVAL '30 days')::int AS rad,
              COUNT(*) FILTER (WHERE telegram_id = $1 AND yuborildi > NOW() - INTERVAL '1 day')::int AS kunlik,
              COUNT(*) FILTER (WHERE login = $2 AND holat = 'kutilmoqda')::int AS bolaga
         FROM ota_ona_sorovlar WHERE telegram_id = $1 OR login = $2`, [y.telegram_id, login]);
    if (n!.ulangan) throw new Refusal(409, "Siz bu farzandingizga allaqachon ulangansiz.");
    if (n!.kutadi) throw new Refusal(409, "So'rovingiz yuborilgan, maktab javobini kuting.");
    if (n!.rad >= 2) throw new Refusal(403, "So'rovingiz rad etilgan. Sinf rahbari bilan gaplashing.");
    if (n!.kunlik >= 5 || n!.bolaga >= 5) throw new Refusal(429, "Juda ko'p so'rov yuborildi. Sinf rahbari bilan gaplashing.");
    const [r] = await tx<{ id: string }>("INSERT INTO ota_ona_sorovlar (telegram_id, login, ism, username, telefon, kim) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id::text AS id",
      [y.telegram_id, login, y.ism.slice(0, 120), y.username, y.telefon, kim]);
    return r!.id;
  });
  void tasdiqSora(id).catch((err) => logger.warn({ err }, "Ota-ona so'rovi haqida xabar ketmadi"));
}

export const sorovMatni = (s: Sorov): string => `👨‍👩‍👧 <b>Ota-ona botga ulanmoqchi</b>\n\n👤 Bola: <b>${esc(s.bola)}</b>, ${esc(s.sinf)}\n🙋 ${KIM[s.kim]}: ${esc(s.ism)}${s.username ? ` (@${esc(s.username)})` : ""}\n📱 ${telefonMatni(s.telefon)}` +
  (s.raqam_mos ? "\n✅ Bu raqam bolaning ma'lumotlarida bor" : "") + (s.oquvchi_akkaunti ? `\n⚠️ Bu Telegramdan ${esc(s.oquvchi_akkaunti)} o'quvchi bo'lib kirgan` : "");

/** Sinf rahbariga; uning Telegrami bo'lmasa rahbariyatga, u ham bo'lmasa bosh adminga */
async function tasdiqSora(id: string): Promise<void> {
  const s = await queryOne<Sorov>(`SELECT ${TAFSILOT} FROM ${MANBA} WHERE s.id::text = $1`, [id]);
  if (!s) return;
  const rahbar = (await query<{ telegram_id: number }>(`SELECT s.telegram_id FROM classes c JOIN staff s ON ${IS_HEAD} WHERE c.id::text = $1`, [s.sinf_id])).map((r) => r.telegram_id).filter(isRealTelegramId);
  const boshliq = rahbar.length ? rahbar : await mgmtRecipients(s.maktab_id);
  const kimga = [...new Set(boshliq.length ? boshliq : [Number(process.env["ADMIN_ID"] ?? 0)].filter(isRealTelegramId))];
  const reply_markup = new InlineKeyboard().text("✅ Tasdiqlash", `ul:h:${id}`).text("❌ Rad etish", `ul:y:${id}`);
  for (const k of kimga) await sendToChat(k, `${sorovMatni(s)}\n\nTanisangiz tasdiqlang. Tanimasangiz, avval shu raqamga qo'ng'iroq qiling: tasdiqlansa, bola maktabga qachon kelib-ketgani unga boradi.`, { reply_markup });
}

/** Tasdiqlash yoki rad etish. ruxsat — shu maktab va sinf uchun haqqi bormi */
export async function sorovQarori(id: string, tasdiq: boolean, kim: string, ruxsat: (s: Sorov) => boolean): Promise<Sorov> {
  await tayyor;
  const s = await inTransaction(async (tx) => {
    const [s] = await tx<Sorov>(`SELECT ${TAFSILOT} FROM ${MANBA} WHERE s.id::text = $1 FOR UPDATE OF s`, [id]);
    if (!s || !ruxsat(s)) throw new Refusal(404, "So'rov topilmadi");
    if (s.holat !== "kutilmoqda") throw new Refusal(409, `${s.holat === "rad" ? "Rad etilgan" : "Tasdiqlangan"}: ${s.qaror_kim}`);
    await tx("UPDATE ota_ona_sorovlar SET holat = $2, qaror_kim = $3, qaror_vaqti = NOW(), telefon = CASE WHEN $4 THEN telefon ELSE '' END WHERE id::text = $1", [id, tasdiq ? "tasdiqlandi" : "rad", kim, tasdiq]);
    if (tasdiq) {
      const [h] = await tx<{ id: string }>("INSERT INTO ota_ona_havolalar (login, yaratdi) VALUES ($1, $2) ON CONFLICT (login) WHERE bekor IS NULL DO UPDATE SET login = EXCLUDED.login RETURNING id", [s.login, kim]);
      await tx("INSERT INTO ota_ona_telegram (telegram_id, havola_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [s.telegram_id, h!.id]);
    }
    return s;
  });
  void otaOnagaJavob(s, tasdiq).catch((err) => logger.warn({ err }, "Ota-onaga javob ketmadi"));
  return s;
}

async function otaOnagaJavob(s: Sorov, tasdiq: boolean): Promise<void> {
  const L = tilda(await oquvchiTili(s.login));
  await (tasdiq
    ? sendToChat(s.telegram_id, L(`✅ <b>Ulandingiz: ${esc(qisqaIsm(s.bola))}</b>, ${esc(s.sinf)}\n\nEndi shu yerga keladi:\n🏫 maktabga kelgani va ketgani (Face ID)\n📊 har shanba hafta xulosasi: davomat, baholar, uy vazifasi\n\nFarzandingiz kelolmasa, shu yerdan ariza yuborasiz.`,
      `✅ <b>Вы подключены: ${esc(qisqaIsm(s.bola))}</b>, ${esc(s.sinf)}\n\nТеперь сюда приходит:\n🏫 когда ребёнок пришёл в школу и ушёл (Face ID)\n📊 каждую субботу итоги недели: посещаемость, оценки, домашнее задание\n\nЕсли ребёнок не сможет прийти, отправьте заявление отсюда.`),
      { reply_markup: new InlineKeyboard().text(L("📊 Shu hafta", "📊 Эта неделя"), "oa:hafta").text(L("✍️ Yangi ariza", "✍️ Заявление"), "oa:yangi").row().text(L("➕ Yana farzand qo'shish", "➕ Добавить ребёнка"), "ul:yana") })
    : sendToChat(s.telegram_id, L(`❌ So'rovingiz tasdiqlanmadi: ${esc(qisqaIsm(s.bola))}, ${esc(s.sinf)}.\n\nSinf rahbari bilan gaplashing.`, `❌ Запрос не подтверждён: ${esc(qisqaIsm(s.bola))}, ${esc(s.sinf)}.\n\nПоговорите с классным руководителем.`)));
}
