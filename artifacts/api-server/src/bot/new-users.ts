// Yangi foydalanuvchilar hisobi: har biri haqida alohida xabar emas, kuniga bitta yig'ma.
// Har odam bir marta sanaladi (tg_job_runs dagi kalit). Kalitda Telegram ID ochiq turmaydi.
import { createHmac } from "node:crypto";
import { queryOne } from "../lib/db.js";
import { claimJob, sendToChat } from "../lib/tg-shared.js";

const personKey = (tgId: number): string =>
  createHmac("sha256", process.env["TELEGRAM_BOT_TOKEN"] ?? "").update(String(tgId)).digest("hex").slice(0, 24);

export const noteNewUser = (tgId: number): Promise<boolean> => claimJob(`bot-new:${personKey(tgId)}`);
export const noteLinked = (tgId: number): Promise<boolean> => claimJob(`bot-link:${personKey(tgId)}`);

/** Oldingi yig'madan beri; server o'sha payt o'chiq bo'lsa, qolib ketgan kun keyingisiga qo'shiladi */
export async function sendNewUsersDigest(adminId: number, jobKey: string): Promise<void> {
  if (!(adminId > 0)) return;
  const row = await queryOne<{ yangi: number; ulandi: number }>(
    `WITH oldingi AS (
       SELECT COALESCE(MAX(ran_at), NOW() - INTERVAL '1 day') AS vaqt FROM tg_job_runs
        WHERE job_key LIKE 'bot-digest:%' AND job_key <> $1)
     SELECT COUNT(*) FILTER (WHERE job_key LIKE 'bot-new:%')::int AS yangi,
            COUNT(*) FILTER (WHERE job_key LIKE 'bot-link:%')::int AS ulandi
       FROM tg_job_runs, oldingi WHERE ran_at > oldingi.vaqt`, [jobKey]);
  if (!row || (row.yangi === 0 && row.ulandi === 0)) return;
  await sendToChat(adminId, `📊 <b>Bugun botda</b>\n\n🆕 Yangi odamlar: <b>${row.yangi}</b>\n🔗 Hisobini uladi: <b>${row.ulandi}</b>`);
}
