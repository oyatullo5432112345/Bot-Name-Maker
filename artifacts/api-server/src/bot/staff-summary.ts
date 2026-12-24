// Rahbar uchun: xodimlar qisqacha.
import type { Composer, Context } from "grammy";
import { query } from "../lib/db.js";
import { esc, isRealTelegramId } from "../lib/tg-shared.js";
import { IS_HEAD } from "../modules/staff/class-teacher.js";
import { B } from "./menu.js";
import { isManagement, whoIs } from "./who.js";

const GROUPS: [string, string[]][] = [
  ["Rahbariyat", ["director", "zam_direktor", "zavuch", "mudir"]],
  ["Sinf rahbari", ["sinf_rahbari", "boshlangich_oqituvchi"]],
  ["O'qituvchi", ["teacher"]],
  ["Kutubxonachi", ["kutubxonachi"]],
];

export function registerStaffSummary(priv: Composer<Context>): void {
  priv.hears(B.mStaff, async (ctx) => {
    const who = await whoIs(ctx.from!.id);
    if (!isManagement(who) || who.maktab_id === null) return;
    const [staff, headless] = await Promise.all([
      query<{ role: string; telegram_id: number | null }>("SELECT role, telegram_id FROM staff WHERE maktab_id = $1", [who.maktab_id]),
      query<{ name: string }>(
        `SELECT c.name FROM classes c
          WHERE c.maktab_id = $1 AND c.name <> '' AND NOT EXISTS (SELECT 1 FROM staff s WHERE ${IS_HEAD})`, [who.maktab_id]),
    ]);
    const lines = GROUPS
      .map(([label, roles]) => ({ label, n: staff.filter((s) => roles.includes(s.role)).length }))
      .filter((g) => g.n > 0)
      .map((g) => `• ${g.label}: <b>${g.n}</b>`);
    const names = headless.map((c) => c.name).sort((a, b) => a.localeCompare(b, "uz", { numeric: true }));
    await ctx.reply(
      `👥 <b>Xodimlar: ${staff.length}</b>\n\n${lines.join("\n")}\n\n` +
      `📱 Botga ulangan: <b>${staff.filter((s) => isRealTelegramId(s.telegram_id)).length}</b>\n` +
      (names.length ? `⚠️ Rahbari yo'q sinflar: ${names.map(esc).join(", ")}` : "✅ Hamma sinfning rahbari bor"),
      { parse_mode: "HTML" }
    );
  });
}
