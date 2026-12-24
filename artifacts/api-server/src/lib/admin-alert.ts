// Muhim hodisa haqida bosh adminga Telegram xabari: xato yoki shubhali harakat.
// Bir turdagisi soatiga ko'pi bilan bitta; oradagilar keyingi xabarda soni bilan aytiladi.
// Matnga odamning ismi, ID si, logini yoki IP manzili yozilmasin.
import { tgApi } from "./telegram-api.js";

const QUIET_MS = 60 * 60_000;
const last = new Map<string, { at: number; skipped: number }>();

export type AlertKind = "bot-xato" | "sayt-xato" | "jadval-xato" | "kirish";
const TITLES: Record<AlertKind, string> = {
  "bot-xato": "⚠️ Botda xato chiqdi",
  "sayt-xato": "⚠️ Saytda xato chiqdi",
  "jadval-xato": "⚠️ Kunlik xabarlarda xato chiqdi",
  kirish: "🔐 Shubhali kirish urinishlari",
};

export function alertAdmin(kind: AlertKind, detail: string): void {
  const adminId = Number(process.env["ADMIN_ID"] ?? 0);
  if (!tgApi || !(adminId > 0)) return;
  const prev = last.get(kind);
  if (prev && Date.now() - prev.at < QUIET_MS) { prev.skipped++; return; }
  last.set(kind, { at: Date.now(), skipped: 0 });
  const more = prev?.skipped ? `\nOldingi xabardan keyin yana ${prev.skipped} marta bo'ldi.` : "";
  void tgApi.sendMessage(adminId, `${TITLES[kind]}\n\n${detail}${more}`).catch(() => {});
}
