// Kasallik hujjati: dorixona cheki yoki shifokor ma'lumotnomasining rasmi. Rasmdagi QR kod o'qiladi,
// chek bo'lsa sanasi va oldin ishlatilgani tekshiriladi. Tekshirib bo'lmagani odamga qoladi, tusmol qilinmaydi.
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import sharp from "sharp";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";

/** chek — soliq cheki, sanasi mos; takror — chek boshqa o'quvchida ham bor; qr — boshqa rasmiy QR; rasm — QR topilmadi; dmed — DMED ma'lumotnomasi (PDF) */
export type Tekshiruv = "" | "chek" | "takror" | "qr" | "rasm" | "dmed";
export interface Chek { url: string; kalit: string; sana: string }
export interface Hujjat { rasm: Buffer; qr: string; chek: Chek | null }

export const RASM_ENG = 8_000_000;

let tayyorlandi = false;
/** O'quvchi moduli internetdan emas, o'rnatilgan paketdan olinadi */
function zxing(): void {
  if (tayyorlandi) return;
  const b = readFileSync(createRequire(import.meta.url).resolve("zxing-wasm/reader/zxing_reader.wasm"));
  prepareZXingModule({ overrides: { wasmBinary: b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer } });
  tayyorlandi = true;
}

/** Soliq chekining QR manzili: https://ofd.soliq.uz/check?t=…&r=…&c=YYYYMMDDhhmmss&s=… */
export function chekOqi(matn: string): Chek | null {
  let u: URL;
  try { u = new URL(matn.trim()); } catch { return null; }
  if (u.hostname !== "ofd.soliq.uz") return null;
  const [t, r, c, s] = ["t", "r", "c", "s"].map((k) => u.searchParams.get(k) ?? "") as [string, string, string, string];
  if (!/^[A-Z0-9]{6,24}$/i.test(t) || !/^\d{1,12}$/.test(r) || !/^\d{14}$/.test(c) || !/^\d{4,20}$/.test(s)) return null;
  const sana = `${c.slice(0, 4)}-${c.slice(4, 6)}-${c.slice(6, 8)}`;
  if (Number.isNaN(Date.parse(sana)) || new Date(sana).toISOString().slice(0, 10) !== sana) return null;
  const yol = u.pathname === "/epi" ? "epi" : "check";
  return { url: `https://ofd.soliq.uz/${yol}?t=${t}&r=${r}&c=${c}&s=${s}`, kalit: `${t.toUpperCase()}:${r}:${s}`, sana };
}

/** Xodim bosib ochadigan havola faqat davlat va DMED saytlariga bo'ladi */
export function ishonchli(matn: string): string {
  try {
    const u = new URL(matn.trim());
    return u.protocol === "https:" && !u.username && /(^|\.)(dmed|ssv|soliq|gov)\.uz$/.test(u.hostname) ? u.href.slice(0, 500) : "";
  } catch { return ""; }
}

/** Rasmni saqlash uchun kichraytiradi (joylashuv ma'lumotlari ham o'chadi) va QR kodini o'qiydi */
export async function hujjatOqi(fayl: Buffer): Promise<Hujjat> {
  if (fayl.length > RASM_ENG) throw new Refusal(400, "Rasm juda katta. Kichikroq rasm yuboring");
  let katta: Buffer, rasm: Buffer;
  try {
    const asl = sharp(fayl, { limitInputPixels: 60_000_000 }).rotate();
    katta = await asl.clone().resize(2400, 2400, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#fff" }).jpeg({ quality: 92 }).toBuffer();
    rasm = await sharp(katta).resize(1400, 1400, { fit: "inside", withoutEnlargement: true }).jpeg({ quality: 68 }).toBuffer();
  } catch { throw new Refusal(400, "Bu fayl rasm emas yoki buzilgan. Chekni qayta suratga oling"); }
  let kodlar: string[] = [];
  try {
    zxing();
    kodlar = (await readBarcodes(new Uint8Array(katta), { formats: ["QRCode"], tryHarder: true, maxNumberOfSymbols: 6 })).filter((k) => k.isValid).map((k) => k.text);
  } catch (err) { logger.warn({ err }, "Hujjatdagi QR kodni o'qishda xato"); }
  const chek = kodlar.map(chekOqi).find(Boolean) ?? null;
  return { rasm, chek, qr: chek?.url ?? kodlar.map(ishonchli).find(Boolean) ?? "" };
}
