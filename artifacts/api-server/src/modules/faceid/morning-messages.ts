// Ertalabki xabarlar: kelganlar soni, sinf va maktab xulosasi, sababsizlar va muntazam kelmaydiganlar.
import { query, queryOne } from "../../lib/db.js";
import { esc, getClassChats, sendToChat, sleep, uzDateStr } from "../../lib/tg-shared.js";
import { dotDate, uzTime } from "./clock.js";
import { classRecipients, dailyAttendanceChats, mgmtRecipients, schoolName } from "./recipients.js";
import { rosterByClass } from "./roster.js";
import { WHOLE_SCHOOL, type ShiftRun } from "../timetable/shifts.js";

/** Smena boshida (08:00) — maktab guruhiga: shu paytgacha kelganlar soni */
export async function sendArrivedCount(mid: number, run: ShiftRun = WHOLE_SCHOOL): Promise<{ sent: number; arrived: number; total: number }> {
  const today = uzDateStr();
  const dateStr = dotDate(today);
  const agg = await queryOne<{ total: number; arrived: number; late: number }>(
    `SELECT COUNT(*)::int AS total,
            COUNT(fc.checked_at)::int AS arrived,
            COUNT(fc.checked_at) FILTER (WHERE fc.status = 'late')::int AS late
       FROM users u LEFT JOIN face_checkins fc ON fc.student_login = u.login AND fc.date = $1::date
      WHERE u.class_name <> '' AND u.maktab_id = $2 AND ($3::text[] IS NULL OR u.class_name = ANY($3))`,
    [today, mid, run.classes]
  );
  const total = agg?.total ?? 0, arrived = agg?.arrived ?? 0, late = agg?.late ?? 0;
  const schoolChats = await dailyAttendanceChats(mid);
  const sName = await schoolName(mid);
  let sent = 0;
  const text =
    `🏫 <b>${esc(sName)} — darslar boshlandi (${run.arrivedAt})${run.label}</b> (${dateStr})\n\n` +
    `✅ Hozirgacha kelganlar: <b>${arrived}</b>/${total}` +
    (late ? `\n⏰ Shundan kech kelganlar: ${late}` : "") +
    `\n\n<i>To'liq ro'yxat (kech/sababli/sababsiz) soat ${run.summaryAt} da chiqadi.</i>`;
  for (const ch of schoolChats) { if (await sendToChat(ch.chat_id, text)) sent++; await sleep(80); }
  return { sent, arrived, total };
}

/** Smena boshlanganidan 2 soat keyin (10:00) — har bir sinf guruhiga to'liq ro'yxat, maktab guruhiga umumiy xulosa */
export async function sendGroupSummary(mid: number, run: ShiftRun = WHOLE_SCHOOL): Promise<{ classes: number; sent: number }> {
  const today = uzDateStr();
  const dateStr = dotDate(today);
  const classes = await rosterByClass(mid, today, run.classes);
  let sent = 0, done = 0;
  let sTotal = 0, sArrived = 0, sLate = 0, sExcused = 0, sUnexcused = 0;
  const schoolExcused: string[] = [];   // "7-A — Ism F. (sabab)"
  const schoolUnexcused: string[] = []; // "7-A — Ism F."

  for (const c of classes) {
    const roster = c.rows;
    const present = roster.filter((r) => r.state === "present");
    const late = roster.filter((r) => r.state === "late");
    const excused = roster.filter((r) => r.state === "excused");
    const unexcused = roster.filter((r) => r.state === "unexcused");
    sTotal += roster.length; sArrived += present.length + late.length;
    sLate += late.length; sExcused += excused.length; sUnexcused += unexcused.length;
    for (const e of excused) schoolExcused.push(`${c.name} — ${e.full_name}${e.reason ? ` (${e.reason})` : ""}`);
    for (const e of unexcused) schoolUnexcused.push(`${c.name} — ${e.full_name}`);

    const chats = await getClassChats(c.id);
    if (chats.length === 0) continue;
    const lines: string[] = [
      `🚪 <b>${esc(c.name)} — bugungi davomat</b> (${dateStr}, soat ${uzTime()})`,
      ``,
      `✅ Keldi: <b>${present.length + late.length}</b>/${roster.length}` + (late.length ? ` · ⏰ kech: ${late.length}` : ""),
    ];
    if (excused.length) {
      lines.push(``, `📝 <b>Sababli kelmaganlar (${excused.length}):</b>`);
      excused.slice(0, 60).forEach((e, i) => lines.push(`${i + 1}. ${esc(e.full_name)}${e.reason ? ` — ${esc(e.reason)}` : ""}`));
    }
    if (unexcused.length) {
      lines.push(``, `⛔️ <b>Sababsiz kelmaganlar (${unexcused.length}):</b>`);
      unexcused.slice(0, 80).forEach((e, i) => lines.push(`${i + 1}. ${esc(e.full_name)}`));
      lines.push(``, `<i>Sababli bo'lsa — platformada "Sababli" deb belgilang, darhol shu guruhga yoziladi.</i>`);
    } else if (excused.length === 0) {
      lines.push(``, `🎉 Hamma keldi!`);
    }
    const text = lines.join("\n");
    for (const ch of chats) { if (await sendToChat(ch.chat_id, text)) sent++; done++; await sleep(80); }
  }

  // ── Tuman/maktab guruhiga — umumiy holat + sababli/sababsiz ro'yxatlar
  const schoolChats = await dailyAttendanceChats(mid);
  if (schoolChats.length) {
    const sName = await schoolName(mid);
    const lines: string[] = [
      `🏫 <b>${esc(sName)} — bugungi davomat (Face ID, ${uzTime()})${run.label}</b> (${dateStr})`,
      ``,
      `👥 Jami: <b>${sTotal}</b>`,
      `✅ Keldi: <b>${sArrived}</b>${sLate ? ` (shundan kech: ${sLate})` : ""}`,
      `📝 Sababli kelmaganlar: <b>${sExcused}</b>`,
      `⛔️ Sababsiz kelmaganlar: <b>${sUnexcused}</b>`,
    ];
    if (schoolExcused.length) {
      lines.push(``, `📝 <b>Sababli kelmaganlar:</b>`);
      schoolExcused.slice(0, 100).forEach((s, i) => lines.push(`${i + 1}. ${esc(s)}`));
    }
    if (schoolUnexcused.length) {
      lines.push(``, `⛔️ <b>Sababsiz kelmaganlar:</b>`);
      schoolUnexcused.slice(0, 120).forEach((s, i) => lines.push(`${i + 1}. ${esc(s)}`));
    }
    const text = lines.join("\n");
    for (const ch of schoolChats) { if (await sendToChat(ch.chat_id, text)) sent++; done++; await sleep(80); }
  }
  return { classes: done, sent };
}

/** 10:00 — "muntazam kelmaydigan" o'quvchilar har kuni sinf guruhiga eslatiladi */
export async function sendChronic(mid: number, run: ShiftRun = WHOLE_SCHOOL): Promise<{ classes: number; sent: number }> {
  const today = uzDateStr();
  const classes = await query<{ id: string; name: string }>("SELECT id, name FROM classes WHERE name <> '' AND maktab_id = $1 AND ($2::text[] IS NULL OR name = ANY($2)) ORDER BY name", [mid, run.classes]);
  let sent = 0, done = 0;
  for (const c of classes) {
    const chats = await getClassChats(c.id);
    if (chats.length === 0) continue;
    const rows = await query<{ full_name: string; note: string }>(
      `SELECT u.full_name, COALESCE(ch.note, '') AS note
         FROM face_chronic ch JOIN users u ON u.login = ch.student_login
        WHERE ch.class_name = $1 AND (ch.until IS NULL OR ch.until >= $2::date) AND u.maktab_id = $3
        ORDER BY u.full_name`,
      [c.name, today, mid]
    );
    if (rows.length === 0) continue;
    const text =
      `🔁 <b>${esc(c.name)} — muntazam kelmaydigan o'quvchilar (nazoratda)</b>\n\n` +
      rows.slice(0, 60).map((r, i) => `${i + 1}. ${esc(r.full_name)}${r.note ? ` — ${esc(r.note)}` : ""}`).join("\n") +
      `\n\n<i>Bu o'quvchilarga alohida e'tibor qarating.</i>`;
    for (const ch of chats) { if (await sendToChat(ch.chat_id, text)) sent++; done++; await sleep(80); }
  }
  return { classes: done, sent };
}

/** 10:00 — sababsiz kelmaganlar: sinf rahbari, fan o'qituvchilari va rahbariyatga */
export async function sendUnexcused(mid: number, run: ShiftRun = WHOLE_SCHOOL): Promise<{ classes: number; recipients: number }> {
  const today = uzDateStr();
  const dateStr = dotDate(today);
  const classes = await rosterByClass(mid, today, run.classes);
  let recipients = 0;
  let affected = 0;
  const schoolLines: string[] = [];

  for (const c of classes) {
    const absent = c.rows.filter((r) => r.state === "unexcused");
    if (absent.length === 0) continue;
    affected++;
    schoolLines.push(`• <b>${esc(c.name)}</b>: ${absent.length} ta`);
    const text =
      `⛔️ <b>${esc(c.name)} — sababsiz kelmaganlar</b> (${dateStr}, ${uzTime()})\n\n` +
      absent.slice(0, 80).map((a, i) => `${i + 1}. ${esc(a.full_name)}`).join("\n") +
      `\n\n<i>Sababli bo'lsa — platformada "Sababli" deb belgilang, ro'yxatdan chiqadi.</i>`;
    const to = await classRecipients(c.name, mid);
    for (const id of to) { if (await sendToChat(id, text)) recipients++; await sleep(60); }
  }

  // Rahbariyatga (direktor, MMTB, zavuch) — umumiy xulosa
  if (schoolLines.length) {
    const total = schoolLines.length;
    const text =
      `⛔️ <b>Maktab — bugungi sababsiz kelmaganlar${run.label}</b> (${dateStr}, ${uzTime()})\n\n` +
      schoolLines.join("\n") +
      `\n\n<b>Jami:</b> ${total} sinfda sababsiz kelmaganlar bor.`;
    for (const id of await mgmtRecipients(mid)) { if (await sendToChat(id, text)) recipients++; await sleep(60); }
  }
  return { classes: affected, recipients };
}
