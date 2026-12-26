// Rejalashtirilgan xabarlar (O'zbekiston vaqti).
import { IS_HEAD } from "../modules/staff/class-teacher.js";
import { InlineKeyboard } from "grammy";
import { query, queryOne } from "../lib/db.js";
import { logger } from "../lib/logger.js";
import { NO_SITE_URL } from "../lib/site-url.js";
import { isHoliday } from "../lib/tatil.js";
import {
  claimJob, esc, getChatsByPurpose, isRealTelegramId, nextSchoolDay, sendToChat, sleep, uzDateStr, uzDay,
  uzHourMin,
} from "../lib/tg-shared.js";
import { korsatkichlar, maktabNomi, rasmiyXabar, rasmiyYubor } from "../lib/xabar.js";
import { purgeExpiredSchools } from "../modules/admin/archive.js";
import {
  checkHourLimits, faceidArchiveToTelegram, faceidArrivedCount, faceidChronicNotify, faceidDepartureSummary,
  faceidGroupSummary, faceidUnexcusedNotify,
} from "../modules/faceid/jobs.js";
import { ikkiTilda, tilda } from "../lib/til.js";
import { haftalikYubor } from "../modules/ota-ona/haftalik.js";
import { etiborXabari } from "../modules/etibor/xabar.js";
import { avtoXabarlar } from "../modules/avto/yubor.js";
import { avtoOtkaz } from "../modules/oquv-yili/otish.js";
import { shiftRuns, type ShiftRun } from "../modules/timetable/shifts.js";
import { kanalPostlari } from "./kanal-postlari.js";
import { WEBSITE_URL } from "./menu.js";
import { sendNewUsersDigest } from "./new-users.js";
import { alertAdmin } from "../lib/admin-alert.js";
import { rankIcon, topListText, weeklyTop } from "./rating.js";
import { remindUnanswered } from "./support.js";
import { sinfDarslari, teacherTimetableText } from "./timetable.js";
import { ADMIN_ID } from "./who.js";

function inWindow(hour: number, min: number, h: number, m: number, width = 15): boolean {
  const now = hour * 60 + min;
  const start = h * 60 + m;
  return now >= start && now < start + width;
}

const RUNS_TTL_MS = 10 * 60_000;
let runs: { at: number; list: { mid: number; run: ShiftRun }[] } = { at: 0, list: [] };

/** Faol maktablarning bugungi smenalari (qisqa kesh: baza har daqiqada so'ralmaydi) */
async function faceidRuns(): Promise<{ mid: number; run: ShiftRun }[]> {
  if (Date.now() - runs.at < RUNS_TTL_MS) return runs.list;
  const rows = await query<{ id: number }>("SELECT id FROM maktablar WHERE is_active ORDER BY id").catch(() => [] as { id: number }[]);
  const ids = rows.length ? rows.map((r) => r.id) : [3]; // jadval bo'sh bo'lsa — 3-maktab
  const list = await Promise.all(ids.map(async (mid) => (await shiftRuns(mid)).map((run) => ({ mid, run }))));
  runs = { at: Date.now(), list: list.flat() };
  return runs.list;
}

/**
 * Face ID xabarlari har maktab va har smena uchun alohida. Bir smenali maktabda 08:00, 10:00, 14:30, 14:40;
 * 2-smenada boshlanishi, +2 soat, yopilishi, +10 daqiqa.
 */
async function faceidJobs(date: string, now: number): Promise<void> {
  const due = (time: string, delay = 0) => {
    const [h, m] = time.split(":").map(Number);
    return inWindow(Math.floor(now / 60), now % 60, h!, m! + delay);
  };
  for (const { mid, run } of await faceidRuns()) {
    const once = (name: string) => claimJob(`${name}:${date}:${mid}${run.label && run.last ? ":2" : ""}`);
    const warn = (msg: string) => (err: unknown) => logger.warn({ err, mid }, msg);
    // Darslar boshlandi: maktab guruhiga kelganlar soni
    if (due(run.arrivedAt) && (await once("faceid-arrived"))) {
      await faceidArrivedCount(mid, run).catch(warn("faceid kelganlar soni"));
    }
    // To'liq xulosa (keldi/kech/sababli/sababsiz) va muntazam kelmaydiganlar
    if (due(run.summaryAt) && (await once("faceid-summary"))) {
      await faceidGroupSummary(mid, run).catch(warn("faceid to'liq xulosa"));
      await faceidUnexcusedNotify(mid, run).catch(warn("faceid sababsizlar (o'qituvchilarga)"));
      await faceidChronicNotify(mid, run).catch(warn("faceid muntazam kelmaydiganlar"));
    }
    // Kun yakuni (ketgan/qochgan/javob so'ragan); oxirgi smenadan keyin kunlik hujjat
    if (due(run.departAt) && (await once("faceid-departures"))) {
      await faceidDepartureSummary(mid, run).catch(warn("faceid kun yakuni"));
      if (run.last) await faceidArchiveToTelegram(mid).catch(warn("faceid kunlik arxiv"));
    }
    // #11: chorakda 36 soat chegarasidan o'tganlar
    if (run.last && due(run.departAt, 10) && (await once("faceid-hourlimit"))) {
      await checkHourLimits(mid).catch(warn("faceid 36 soat chegara"));
    }
  }
}

const ALERT_AFTER = 3; // baza bir lahza uzilsa keyingi daqiqada o'zi tiklanadi — bunga xabar kerak emas

/** Adminga sabab: qaysi sozlama noto'g'riligi aytiladi, manzil va parol yozilmaydi */
export function failText(err: unknown): string {
  const { code } = err as { code?: unknown };
  if (code === "ENOTFOUND") {
    return "Bazaga ulanib bo'lmadi: DATABASE_URL sozlamasidagi manzil topilmadi. Rejali xabarlar ketmayapti.\n"
      + "Pastdagi server eski nusxa bo'lsa, uni Render'da to'xtating (Suspend).\nXato kodi: ENOTFOUND";
  }
  return `Ba'zi rejali xabarlar ketmagan bo'lishi mumkin. Tafsiloti server logida.${typeof code === "string" ? `\nXato kodi: ${code}` : ""}`;
}

export function startScheduler(): void {
  if (!WEBSITE_URL && process.env["NODE_ENV"] === "production") {
    logger.error(NO_SITE_URL);
    alertAdmin("jadval-xato", NO_SITE_URL);
  }
  let running = false;
  let failed = 0; // ketma-ket nechta daqiqa xato
  setInterval(async () => {
    if (running) return;
    running = true;
    try {
      const { hour, min } = uzHourMin();
      const day = uzDay();
      const date = uzDateStr();
      const schoolDay = day >= 1 && day <= 6;

      if (schoolDay && inWindow(hour, min, 7, 0) && (await claimJob(`teacher-morning:${date}`))) {
        await jobTeacherSchedules(day);
      }
      if (schoolDay && inWindow(hour, min, 7, 5) && (await claimJob(`cls-morning:${date}`))) {
        await jobMorningSchedules(day);
      }
      if (inWindow(hour, min, 8, 0) && (await claimJob(`bday:${date}`))) {
        await jobBirthdays();
      }
      if (schoolDay && inWindow(hour, min, 15, 30) && (await claimJob(`att-remind:${date}`))) {
        await jobAttendanceReminder(date);
      }
      if (schoolDay && hour >= 7 && hour < 23) await faceidJobs(date, hour * 60 + min);
      if (day === 6 && inWindow(hour, min, 16, 0) && (await claimJob(`weekly:${date}`))) {
        await jobWeeklyTop();
      }
      if (inWindow(hour, min, 9, 0) && (await claimJob(`support-remind:${date}`))) {
        await remindUnanswered(ADMIN_ID);
      }
      if (inWindow(hour, min, 20, 0) && (await claimJob(`bot-digest:${date}`))) {
        await sendNewUsersDigest(ADMIN_ID, `bot-digest:${date}`);
      }
      if (day === 6 && inWindow(hour, min, 19, 0) && (await claimJob(`ota-ona-hafta:${date}`))) {
        await haftalikYubor(WEBSITE_URL);
      }
      if (day === 1 && inWindow(hour, min, 10, 0) && (await claimJob(`etibor:${date}`))) {
        await etiborXabari(WEBSITE_URL);
      }
      await kanalPostlari();
      if (schoolDay) await avtoXabarlar(date, day, hour * 60 + min);
      // #4: har kuni 03:10 da — 15 kundan oshган arxiv maktablarni butunlay o'chirish
      if (inWindow(hour, min, 3, 10) && (await claimJob(`purge-schools:${date}`))) {
        await purgeExpiredSchools().catch((err) => logger.warn({ err }, "arxiv maktablarni tozalash"));
      }
      // Yangi o'quv yili: 1-avgustda hamma maktab bir sinf yuqoriga o'tadi
      if (inWindow(hour, min, 3, 25) && (await claimJob(`oquv-yili:${date}`))) {
        const xabar = await avtoOtkaz();
        if (xabar.length && ADMIN_ID) await sendToChat(ADMIN_ID, `<b>Yangi o'quv yiliga o'tildi</b>\n\n${xabar.map(esc).join("\n")}\n\nXato bo'lsa: saytda Sinflar, Yangi o'quv yili, Ortga qaytarish.`);
      }
      failed = 0;
    } catch (err) {
      logger.error({ err }, "Rejalashtirilgan Telegram xabarida xato");
      if (++failed >= ALERT_AFTER) {
        alertAdmin("jadval-xato", failText(err));
      }
    } finally {
      running = false;
    }
  }, 60 * 1000);
}

/** Ta'til kunida maktabga dars jadvali va davomat eslatmasi yuborilmaydi */
const onHoliday = async (mid: number | null | undefined): Promise<boolean> => mid != null && isHoliday(mid);

/** O'qituvchiga bugungi darslari; darsi yo'q odam bezovta qilinmaydi */
async function jobTeacherSchedules(day: number): Promise<void> {
  const teachers = await query<{ id: string; full_name: string; telegram_id: number; maktab_id: number | null }>(
    `SELECT id, full_name, telegram_id, maktab_id FROM staff s
      WHERE telegram_id IS NOT NULL AND EXISTS (SELECT 1 FROM timetable t WHERE t.teacher_id = s.id AND t.day_of_week = $1)`, [day]);
  let sent = 0;
  for (const t of teachers) {
    if (await onHoliday(t.maktab_id)) continue;
    sent++;
    const kb = new InlineKeyboard().text("📆 Ertangi jadval", `f:les:${nextSchoolDay(day)}`);
    if (WEBSITE_URL) kb.row().url("🌐 Platforma", `${WEBSITE_URL}/dars-jadvali`);
    await sendToChat(
      t.telegram_id,
      `☀️ <b>Xayrli tong, ${esc(t.full_name.split(" ")[1] ?? t.full_name)}!</b>\n\n${await teacherTimetableText(t.id, day)}`,
      { reply_markup: kb }
    );
    await sleep(60);
  }
  logger.info({ count: sent }, "O'qituvchilarga ertalabki jadval yuborildi");
}

async function jobMorningSchedules(day: number): Promise<void> {
  const chats = await getChatsByPurpose("class");
  let sent = 0;
  for (const chat of chats) {
    if (!chat.class_id || chat.settings?.morning_schedule === false || (await onHoliday(chat.maktab_id))) continue;
    const cls = await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [chat.class_id]);
    if (!cls) continue;
    // Bu kunga jadval kiritilmagan bo'lsa, guruhni bezovta qilmaymiz
    const d = await sinfDarslari(chat.class_id, day);
    if (!d) continue;
    const ru = chat.til === "ru" ? await sinfDarslari(chat.class_id, day, "ru") : null;
    const maktab = await maktabNomi(chat.maktab_id);
    sent++;
    await rasmiyYubor(chat.chat_id, "jadval", ikkiTilda(chat.til, (til) => {
      const L = tilda(til), x = (til === "ru" && ru) || d;
      return rasmiyXabar({ til, maktab, sinf: cls.name, nom: L("📅 Bugungi dars jadvali", "📅 Расписание на сегодня") },
        [x.smena.trim(), korsatkichlar(x.qatorlar)], L("Xayrli tong! Bugungi darslarda omad.", "Доброе утро! Удачи на уроках."));
    }));
    await sleep(80);
  }
  logger.info({ count: sent }, "Sinf guruhlariga ertalabki jadval yuborildi");
}

async function jobBirthdays(): Promise<void> {
  const md = uzDateStr().slice(5); // MM-DD
  const students = await query<{ full_name: string; class_id: string | null; class_name: string; telegram_id: number }>(
    `SELECT u.full_name, u.class_name, c.id AS class_id, u.telegram_id
       FROM users u LEFT JOIN classes c ON c.name = u.class_name AND c.maktab_id = u.maktab_id
      WHERE u.birthday IS NOT NULL AND to_char(u.birthday, 'MM-DD') = $1`,
    [md]
  );
  const staff = await query<{ full_name: string; telegram_id: number | null; maktab_id: number | null }>(
    "SELECT full_name, telegram_id, maktab_id FROM staff WHERE birthday IS NOT NULL AND to_char(birthday, 'MM-DD') = $1",
    [md]
  );
  if (students.length === 0 && staff.length === 0) return;

  // O'quvchilar → sinf guruhi + shaxsiy tabrik
  const byClass = new Map<string, string[]>();
  const sinfNomi = new Map<string, string>();
  for (const s of students) {
    if (s.class_id) { byClass.set(s.class_id, [...(byClass.get(s.class_id) ?? []), s.full_name]); sinfNomi.set(s.class_id, s.class_name); }
    if (isRealTelegramId(s.telegram_id)) {
      await sendToChat(s.telegram_id, `🎂 <b>Tug'ilgan kuningiz bilan, ${esc(s.full_name.split(" ")[1] ?? s.full_name)}!</b>\n\nMaktabingiz sizni chin dildan tabriklaydi. Bilim, omad va quvonch tilaymiz! 🎉`);
    }
  }
  const classChats = await getChatsByPurpose("class");
  for (const chat of classChats) {
    if (!chat.class_id || chat.settings?.birthdays === false) continue;
    const names = byClass.get(chat.class_id);
    if (!names?.length) continue;
    const maktab = await maktabNomi(chat.maktab_id), sinf = sinfNomi.get(chat.class_id);
    await rasmiyYubor(chat.chat_id, "tabrik", ikkiTilda(chat.til, (til) => {
      const L = tilda(til);
      return rasmiyXabar({ til, maktab, sinf, nom: L("🎂 Tug'ilgan kun muborak!", "🎂 С днём рождения!") },
        [names.map((n) => `🎉 <b>${esc(n)}</b>`).join("\n"), L("Sizga sog'lik, bilim va katta yutuqlar tilaymiz!", "Желаем здоровья, знаний и больших успехов!")],
        L("Sinfdoshlar, tabriklashni unutmang.", "Одноклассники, не забудьте поздравить."));
    }));
    await sleep(80);
  }

  // Xodimlar → ustozlar guruhi
  if (staff.length) {
    for (const chat of await getChatsByPurpose("teachers")) {
      const colleagues = staff.filter((s) => s.maktab_id === chat.maktab_id);
      if (colleagues.length === 0) continue;
      await rasmiyYubor(chat.chat_id, "tabrik", rasmiyXabar(
        { maktab: await maktabNomi(chat.maktab_id), nom: "💐 Hamkasbimizning tug'ilgan kuni!" },
        [colleagues.map((s) => `🎉 <b>${esc(s.full_name)}</b>`).join("\n"), "Jamoamiz nomidan chin dildan tabriklaymiz!"]));
    }
    for (const s of staff) {
      if (s.telegram_id) await sendToChat(s.telegram_id, `💐 <b>Tug'ilgan kuningiz muborak, ${esc(s.full_name)}!</b>\n\nJamoamiz sizga sog'lik va zafarlar tilaydi.`);
    }
  }
}

async function jobAttendanceReminder(date: string): Promise<void> {
  const heads = await query<{ telegram_id: number; class_id: string; class_name: string; full_name: string; maktab_id: number }>(
    `SELECT s.telegram_id, c.id AS class_id, c.name AS class_name, s.full_name, c.maktab_id
       FROM staff s JOIN classes c ON ${IS_HEAD}
      WHERE s.telegram_id IS NOT NULL
        AND NOT EXISTS (SELECT 1 FROM attendance a WHERE a.class_id::text = c.id::text AND a.date = $1::date)
        AND EXISTS (SELECT 1 FROM users u WHERE u.class_name = c.name AND u.maktab_id = c.maktab_id)`,
    [date]
  );
  for (const h of heads) {
    if (await onHoliday(h.maktab_id)) continue;
    await sendToChat(h.telegram_id, `⏰ <b>${esc(h.class_name)}</b> sinfining bugungi davomati hali belgilanmagan.\n\n1 daqiqada belgilab qo'yasizmi?`, {
      reply_markup: { inline_keyboard: [[{ text: "✅ Davomat qilish", callback_data: `f:pick:att:${h.class_id}` }]] },
    });
    await sleep(60);
  }
}

async function jobWeeklyTop(): Promise<void> {
  for (const chat of await getChatsByPurpose("school")) {
    const top = await weeklyTop(chat.maktab_id, null, 10);
    if (top.length === 0) continue;
    const bestClasses = await query<{ class_name: string; avg: string }>(
      `SELECT u.class_name, ROUND(AVG(g.grade)::numeric, 2)::text AS avg
         FROM grades g JOIN users u ON u.login = g.student_login
        WHERE g.created_at >= NOW() - INTERVAL '7 days' AND u.maktab_id = $1
        GROUP BY u.class_name HAVING COUNT(*) >= 10
        ORDER BY AVG(g.grade) DESC LIMIT 3`, [chat.maktab_id]
    );
    await rasmiyYubor(chat.chat_id, "reyting", rasmiyXabar({ maktab: await maktabNomi(chat.maktab_id), nom: "🏆 Haftaning eng yaxshi o'quvchilari" }, [
      korsatkichlar([topListText(top, true)]),
      bestClasses.length ? `<b>Eng kuchli sinflar</b>\n${korsatkichlar(bestClasses.map((c, i) => `${rankIcon(i)} <b>${esc(c.class_name)}</b>, o'rtacha ${c.avg}`))}` : "",
    ], "5 baho 3 ball, 4 baho 2 ball, 3 baho 1 ball. Qavsda o'rtacha baho."));
    await sleep(80);
  }
  for (const chat of await getChatsByPurpose("class")) {
    if (!chat.class_id || chat.settings?.weekly_top === false) continue;
    const cls = await queryOne<{ name: string }>("SELECT name FROM classes WHERE id = $1", [chat.class_id]);
    if (!cls) continue;
    const rows = await weeklyTop(chat.maktab_id, cls.name, 5);
    if (rows.length === 0) continue;
    const maktab = await maktabNomi(chat.maktab_id);
    await rasmiyYubor(chat.chat_id, "reyting", ikkiTilda(chat.til, (til) => {
      const L = tilda(til);
      return rasmiyXabar({ til, maktab, sinf: cls.name, nom: L("🏆 Haftaning eng yaxshi 5 o'quvchisi", "🏆 5 лучших учеников недели") },
        [korsatkichlar([topListText(rows, false, til)])], L("Tabriklaymiz! 👏", "Поздравляем! 👏"));
    }));
    await sleep(80);
  }
}
