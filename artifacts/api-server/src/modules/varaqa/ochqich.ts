// Hujjatlarni ochish kaliti: yuz (bosh adminda parol) bir marta tekshirilgach 30 daqiqa ishlaydi va faqat shu odamga tegishli.
import crypto from "node:crypto";
import { queryOne } from "../../lib/db.js";
import { Refusal } from "../../lib/reply-error.js";
import { distance, isDescriptor } from "../faceid/descriptors.js";

export const MUDDAT_MS = 30 * 60_000;
const KALIT = crypto.randomBytes(32); // server qayta ishga tushsa hamma kalit bekor bo'ladi, yuz qayta ko'rsatiladi
const imzo = (s: string) => crypto.createHmac("sha256", KALIT).update(s).digest("base64url");
const teng = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** `nima` uchun `gacha` vaqtgacha amal qiladigan kalit */
export const kalitBer = (nima: string, gacha: number) => `${gacha}.${imzo(`${nima}|${gacha}`)}`;
export function kalitVaqti(nima: string, kalit: unknown): number | null {
  const [vaqt = "", belgi = ""] = typeof kalit === "string" ? kalit.split(".") : [];
  const gacha = Number(vaqt);
  return gacha > Date.now() && teng(belgi, imzo(`${nima}|${vaqt}`)) ? gacha : null;
}

const YAQIN = 0.52, UZOQ = 0.65, HARAKAT = 0.12;

export async function yuzNamunalari(login: string): Promise<number[][]> {
  const r = await queryOne<{ descriptors: unknown }>("SELECT descriptors FROM face_profiles WHERE student_login = $1 AND consent", [login]);
  return Array.isArray(r?.descriptors) ? r.descriptors.filter(isDescriptor) : [];
}

/** Kelgan kadrlar aynan shu odamnikimi. Kadrlar bir-biridan farq qilishi kerak: qimirlamagan surat o'tmaydi. */
export async function yuzTekshir(login: string, kadrlar: unknown): Promise<void> {
  const ds = Array.isArray(kadrlar) ? kadrlar.slice(0, 6).filter(isDescriptor) : [];
  if (ds.length < 3) throw new Refusal(400, "Yuz to'liq ko'rinmadi, qayta urinib ko'ring");
  const bor = await yuzNamunalari(login);
  if (!bor.length) throw new Refusal(409, "Yuzingiz hali Face ID ga kiritilmagan");
  if (Math.max(...ds.flatMap((a, i) => ds.slice(i + 1).map((b) => distance(a, b)))) < HARAKAT)
    throw new Refusal(400, "Boshingizni biroz burib, qayta urinib ko'ring");
  const chegara = Math.min(YAQIN, (await queryOne<{ t: number | null }>("SELECT (data->>'threshold')::float8 AS t FROM face_settings WHERE id = 1").catch(() => null))?.t ?? YAQIN);
  const uzoqlik = ds.map((d) => Math.min(...bor.map((b) => distance(b, d)))).sort((a, b) => a - b);
  if (uzoqlik[1]! >= chegara || uzoqlik.at(-1)! >= UZOQ) throw new Refusal(403, "Yuz mos kelmadi. Yorug'roq joyda qayta urinib ko'ring");
}
