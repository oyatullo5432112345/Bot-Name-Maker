// Ertalabki xabarlar: kelganlar soni, sinf va maktab xulosasi, sababsizlar va muntazam kelmaydiganlar.
import { query, queryOne } from "../../lib/db.js";
import { esc, getClassChats, sleep, uzDateStr } from "../../lib/tg-shared.js";
import { foiz, korsatkichlar, rasmiyXabar, rasmiyYubor } from "../../lib/xabar.js";
import { uzTime } from "./clock.js";
import { classRecipients, dailyAttendanceChats, mgmtRecipients, schoolName } from "./recipients.js";
import { rosterByClass } from "./roster.js";
import { WHOLE_SCHOOL, type ShiftRun } from "../timetable/shifts.js";

/** Smena boshida (08:00) — maktab guruhiga: shu paytgacha kelganlar soni */
export async function sendArrivedCount(mid: number, run: ShiftRun = WHOLE_SCHOOL): Promise<{ sent: number; arrived: number; total: number }> {
  const today = uzDateStr();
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
  const text = rasmiyXabar({ maktab: sName, nom: "✅ Darslar boshlandi", vaqt: run.arrivedAt, smena: run.label }, [korsatkichlar([
    `👥 Ro'yxatda: <b>${total}</b>`,
    `✅ Keldi: <b>${arrived}</b>${foiz(arrived, total)}`,
    ...(late ? [`⏰ Shundan kechikdi: <b>${late}</b>`] : []),
  ])], `To'liq davomat soat ${run.summaryAt} da chiqadi.`);
  for (const ch of schoolChats) { if (await rasmiyYubor(ch.chat_id, "darslar", text)) sent++; await sleep(80); }
  return { sent, arrived, total };
}

/** Smena boshlanganidan 2 soat keyin (10:00) — har bir sinf guruhiga to'liq ro'yxat, maktab guruhiga umumiy xulosa */
export async function sendGroupSummary(mid: number, run: ShiftRun = WHOLE_SCHOOL): Promise<{ classes: number; sent: number }> {
  const today = uzDateStr();
  const classes = await rosterByClass(mid, today, run.classes);
  let sent = 0, done = 0;
  let sTotal = 0, sArrived = 0, sLate = 0, sExcused = 0, sUnexcused = 0;
  const maktab = await schoolName(mid);
  const schoolExcused: string[] = [];   // "7-A Ism F., sabab"
  const schoolUnexcused: string[] = []; // "7-A Ism F."

  for (const c of classes) {
    const roster = c.rows;
    const present = roster.filter((r) => r.state === "present");
    const late = roster.filter((r) => r.state === "late");
    const excused = roster.filter((r) => r.state === "excused");
    const unexcused = roster.filter((r) => r.state === "unexcused");
    sTotal += roster.length; sArrived += present.length + late.length;
    sLate += late.length; sExcused += excused.length; sUnexcused += unexcused.length;
    for (const e of excused) schoolExcused.push(`<b>${esc(c.name)}</b> ${esc(e.full_name)}${e.reason ? `, <i>${esc(e.reason)}</i>` : ""}`);
    for (const e of unexcused) schoolUnexcused.push(`<b>${esc(c.name)}</b> ${esc(e.full_name)}`);

    const chats = await getClassChats(c.id);
    if (chats.length === 0) continue;
    const text = rasmiyXabar({ maktab, sinf: c.name, nom: "📋 Kunlik davomat", vaqt: uzTime() }, [
      korsatkichlar([
        `👥 Ro'yxatda: <b>${roster.length}</b>`,
        `✅ Keldi: <b>${present.length + late.length}</b>${foiz(present.length + late.length, roster.length)}`,
        ...(late.length ? [`⏰ Shundan kechikdi: <b>${late.length}</b>`] : []),
        `📝 Sababli kelmadi: <b>${excused.length}</b>`,
        `⛔️ Sababsiz kelmadi: <b>${unexcused.length}</b>`,
      ]),
      { nom: "⛔️ Sababsiz kelmaganlar", qatorlar: unexcused.map((e) => esc(e.full_name)) },
      { nom: "📝 Sababli kelmaganlar", qatorlar: excused.map((e) => esc(e.full_name) + (e.reason ? `, <i>${esc(e.reason)}</i>` : "")) },
      excused.length + unexcused.length === 0 ? "🎉 Bugun hamma darsda!" : "",
    ], unexcused.length ? "Farzandingiz sababli kelmagan bo'lsa, sinf rahbariga xabar bering." : undefined);
    for (const ch of chats) { if (await rasmiyYubor(ch.chat_id, "davomat", text)) sent++; done++; await sleep(80); }
  }

  // ── Tuman/maktab guruhiga — umumiy holat + sababli/sababsiz ro'yxatlar
  const schoolChats = await dailyAttendanceChats(mid);
  if (schoolChats.length) {
    const text = rasmiyXabar({ maktab, nom: "📋 Kunlik davomat", vaqt: uzTime(), smena: run.label }, [
      korsatkichlar([
        `👥 Ro'yxatda: <b>${sTotal}</b>`,
        `✅ Keldi: <b>${sArrived}</b>${foiz(sArrived, sTotal)}`,
        ...(sLate ? [`⏰ Shundan kechikdi: <b>${sLate}</b>`] : []),
        `📝 Sababli kelmadi: <b>${sExcused}</b>`,
        `⛔️ Sababsiz kelmadi: <b>${sUnexcused}</b>`,
      ]),
      { nom: "⛔️ Sababsiz kelmaganlar", qatorlar: schoolUnexcused },
      { nom: "📝 Sababli kelmaganlar", qatorlar: schoolExcused },
    ]);
    for (const ch of schoolChats) { if (await rasmiyYubor(ch.chat_id, "davomat", text)) sent++; done++; await sleep(80); }
  }
  return { classes: done, sent };
}

/** 10:00 — "muntazam kelmaydigan" o'quvchilar har kuni sinf guruhiga eslatiladi */
export async function sendChronic(mid: number, run: ShiftRun = WHOLE_SCHOOL): Promise<{ classes: number; sent: number }> {
  const today = uzDateStr();
  const classes = await query<{ id: string; name: string }>("SELECT id, name FROM classes WHERE name <> '' AND maktab_id = $1 AND ($2::text[] IS NULL OR name = ANY($2)) ORDER BY name", [mid, run.classes]);
  const maktab = await schoolName(mid);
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
    const text = rasmiyXabar({ maktab, sinf: c.name, nom: "🔁 Alohida nazoratdagi o'quvchilar" }, [
      { nom: "Ko'p dars qoldirayotganlar", qatorlar: rows.map((r) => esc(r.full_name) + (r.note ? `, <i>${esc(r.note)}</i>` : "")) },
    ]);
    for (const ch of chats) { if (await rasmiyYubor(ch.chat_id, null, text)) sent++; done++; await sleep(80); }
  }
  return { classes: done, sent };
}

/** 10:00 — sababsiz kelmaganlar: sinf rahbari, fan o'qituvchilari va rahbariyatga */
export async function sendUnexcused(mid: number, run: ShiftRun = WHOLE_SCHOOL): Promise<{ classes: number; recipients: number }> {
  const today = uzDateStr();
  const classes = await rosterByClass(mid, today, run.classes);
  let recipients = 0;
  let affected = 0;
  const maktab = await schoolName(mid);
  const schoolLines: string[] = [];

  for (const c of classes) {
    const absent = c.rows.filter((r) => r.state === "unexcused");
    if (absent.length === 0) continue;
    affected++;
    schoolLines.push(`<b>${esc(c.name)}</b>: ${absent.length} ta`);
    const text = rasmiyXabar({ maktab, sinf: c.name, nom: "⛔️ Sababsiz kelmaganlar", vaqt: uzTime() },
      [{ nom: "Kelmadi", qatorlar: absent.map((a) => esc(a.full_name)) }],
      "Sababli bo'lsa, platformada \"Sababli\" deb belgilang: ro'yxatdan chiqadi.");
    const to = await classRecipients(c.name, mid);
    for (const id of to) { if (await rasmiyYubor(id, null, text)) recipients++; await sleep(60); }
  }

  // Rahbariyatga (direktor, MMTB, zavuch) — umumiy xulosa
  if (schoolLines.length) {
    const text = rasmiyXabar({ maktab, nom: "⛔️ Sababsiz kelmaganlar", vaqt: uzTime(), smena: run.label },
      [`${schoolLines.length} ta sinfda sababsiz kelmaganlar bor.`, korsatkichlar(schoolLines)]);
    for (const id of await mgmtRecipients(mid)) { if (await rasmiyYubor(id, null, text)) recipients++; await sleep(60); }
  }
  return { classes: affected, recipients };
}
