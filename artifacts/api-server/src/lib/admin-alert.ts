// Muhim hodisa haqida bosh adminga Telegram xabari: xato yoki shubhali harakat.
// Bir turdagisi soatiga ko'pi bilan bitta; oradagilar keyingi xabarda soni bilan aytiladi.
// Matnga odamning ismi, ID si, logini yoki IP manzili yozilmasin.
import { hostname } from "node:os";
import { tgApi } from "./telegram-api.js";

/** Qaysi server yubordi: bitta bot tokeni bilan ikki joyda ishlab tursa, nosozi shundan topiladi */
const SOURCE = process.env["RENDER_EXTERNAL_HOSTNAME"] ?? process.env["RAILWAY_PUBLIC_DOMAIN"]
  ?? process.env["REPLIT_DOMAINS"]?.split(",")[0] ?? hostname();

const QUIET_MS = 60 * 60_000;
const last = new Map<string, { at: number; skipped: number }>();

export type AlertKind = "bot-xato" | "sayt-xato" | "jadval-xato" | "kirish" | "rahbar";
const TITLES: Record<AlertKind, string> = {
  "bot-xato": "⚠️ Botda xato chiqdi",
  "sayt-xato": "⚠️ Saytda xato chiqdi",
  "jadval-xato": "⚠️ Kunlik xabarlarda xato chiqdi",
  kirish: "🔐 Shubhali kirish urinishlari",
  rahbar: "👤 Rahbar ro'yxatdan o'tdi",
};

/** `kalit`: shu kalit bo'yicha soatiga bitta. Berilmasa turi bo'yicha */
export function alertAdmin(kind: AlertKind, detail: string, kalit: string = kind): void {
  const adminId = Number(process.env["ADMIN_ID"] ?? 0);
  if (!tgApi || !(adminId > 0)) return;
  const prev = last.get(kalit);
  if (prev && Date.now() - prev.at < QUIET_MS) { prev.skipped++; return; }
  last.set(kalit, { at: Date.now(), skipped: 0 });
  const more = prev?.skipped ? `\nOldingi xabardan keyin yana ${prev.skipped} marta bo'ldi.` : "";
  void tgApi.sendMessage(adminId, `${TITLES[kind]}\n\n${detail}${more}\n\nServer: ${SOURCE}`).catch(() => {});
}
