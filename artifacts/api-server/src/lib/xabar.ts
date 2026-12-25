// Guruhlarga ketadigan rasmiy xabarlarning yagona ko'rinishi: stiker, sarlavha (maktab, sinf, sana), ko'rsatkichlar, ro'yxatlar.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { InputFile } from "grammy";
import { queryOne } from "./db.js";
import { logger } from "./logger.js";
import { DAY_NAMES_UZ, esc, sendToChat, tgApi, uzDateStr } from "./tg-shared.js";

export type Stiker = "davomat" | "darslar" | "kun-yakuni" | "jadval" | "reyting" | "tabrik" | "ulandi" | "elon";

const OYLAR = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
const BIR_XABAR = 3600; // Telegram chegarasi 4096
const UZUN = 12; // shundan ko'p qator yig'ilgan holda chiqadi, bosilsa ochiladi

/** "2026-12-25" → "25-dekabr 2026, juma" */
export function sanaMatni(d: string): string {
  const [y, m, k] = d.split("-").map(Number) as [number, number, number];
  return `${k}-${OYLAR[m - 1]} ${y}, ${DAY_NAMES_UZ[new Date(Date.UTC(y, m - 1, k)).getUTCDay()]!.toLowerCase()}`;
}

export async function maktabNomi(mid: number): Promise<string> {
  const r = await queryOne<{ nom: string }>("SELECT nom FROM maktablar WHERE id = $1", [mid]).catch(() => null);
  return r?.nom?.trim() || `${mid}-maktab`;
}

interface Bosh { maktab: string; sinf?: string; nom: string; sana?: string; vaqt?: string; smena?: string }
/** Matn qismi yoki sarlavhali raqamlangan ro'yxat. Hammasi tayyor HTML */
type Qism = string | { nom: string; qatorlar: string[] };

/** Ko'rsatkichlar bloki */
export const korsatkichlar = (qatorlar: string[]): string => `<blockquote>${qatorlar.join("\n")}</blockquote>`;
export const foiz = (n: number, jami: number): string => (jami ? ` (${Math.round((n / jami) * 100)}%)` : "");

/** Xabar matni. Uzun ro'yxat bir nechta xabarga bo'linadi, hech kim tushib qolmaydi */
export function rasmiyXabar(b: Bosh, qismlar: Qism[], izoh?: string): string[] {
  const bosh = `🏫 ${esc(b.maktab)}${b.sinf ? `, <b>${esc(b.sinf)}</b> sinf` : ""}\n<b>${esc(b.nom)}${esc(b.smena ?? "")}</b>\n🗓 ${sanaMatni(b.sana ?? uzDateStr())}${b.vaqt ? `, soat ${b.vaqt}` : ""}`;
  const out: string[] = [];
  let cur = bosh;
  const qosh = (q: string) => {
    if (cur.length + q.length + 2 > BIR_XABAR) { out.push(cur); cur = q; } else cur += `\n\n${q}`;
  };
  for (const q of qismlar) {
    if (typeof q === "string") { if (q) qosh(q); continue; }
    if (!q.qatorlar.length) continue;
    // Ro'yxat sig'adigan bo'laklarga ajratiladi
    let i = 0;
    while (i < q.qatorlar.length) {
      const boshi = i;
      const qator: string[] = [];
      let uzunlik = 0;
      while (i < q.qatorlar.length && (!qator.length || uzunlik < BIR_XABAR - 600)) {
        const x = `${i + 1}. ${q.qatorlar[i]!}`;
        qator.push(x); uzunlik += x.length + 1; i++;
      }
      qosh(`<b>${q.nom}: ${q.qatorlar.length}</b>${boshi ? " (davomi)" : ""}\n<blockquote${qator.length > UZUN ? " expandable" : ""}>${qator.join("\n")}</blockquote>`);
    }
  }
  if (izoh) qosh(`<i>${izoh}</i>`);
  return [...out, cur];
}

const fayl = (nom: Stiker) => path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/bot/stikerlar", `${nom}.webp`); // dist/ ichidan
const idlar = new Map<Stiker, string>(); // Telegram bergan fayl raqami: har safar qayta yuklanmaydi

/** Bezak: ovozsiz boradi, ketmasa ham xabarning o'zi kelaveradi */
async function stikerYubor(chatId: number, nom: Stiker): Promise<void> {
  if (!tgApi) return;
  try {
    const m = await tgApi.sendSticker(chatId, idlar.get(nom) ?? new InputFile(fayl(nom)), { disable_notification: true });
    if (m.sticker?.file_id) idlar.set(nom, m.sticker.file_id);
  } catch (err) {
    idlar.delete(nom);
    logger.warn({ err, chatId }, "Stiker yuborilmadi");
  }
}

/** Guruhga stiker va xabar. Tugmalar oxirgi bo'lakda. Hamma bo'lak ketsa true */
export async function rasmiyYubor(chatId: number, stiker: Stiker | null, bolaklar: string[], extra: Record<string, unknown> = {}): Promise<boolean> {
  if (stiker) await stikerYubor(chatId, stiker);
  for (const [i, x] of bolaklar.entries()) {
    if (!(await sendToChat(chatId, x, i === bolaklar.length - 1 ? extra : {}))) return false;
  }
  return true;
}
