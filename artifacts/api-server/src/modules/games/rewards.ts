// Tanga sahifasida va'da qilingan mukofotlar: davomat, tug'ilgan kun, olimpiada, kunlik kirish.
//   O'quvchi saytga kirganda hisoblanadi. Har mukofot tanga_logs dagi (source, reason) bo'yicha bir marta yoziladi.
import { query } from "../../lib/db.js";
import { addCoins, withWallet } from "./coins.js";

export interface Reward { source: string; reason: string; amount: number }

const DAY = 86_400_000;
const LOOK_BACK_DAYS = 62;
const PLACE_COINS: Record<number, number> = { 1: 100, 2: 50, 3: 30 };

export const tashkentDate = (now = new Date()) => now.toLocaleDateString("en-CA", { timeZone: "Asia/Tashkent" });

/**
 * Qoldirmay kelingan to'liq haftalar va oylar.
 * Dars kuni: sinfning kamida 30 foizi kelgan kun. Kiosk ishlamagan yoki dam olish kuni o'quvchiga zarar qilmaydi.
 */
async function attendanceRewards(login: string): Promise<Reward[]> {
  const periods = await query<{ kind: "week" | "month"; first: string; last: string }>(
    `WITH me AS (SELECT login, class_name, maktab_id FROM users WHERE login = $1),
          mates AS (SELECT u.login FROM users u JOIN me ON u.class_name = me.class_name AND u.maktab_id = me.maktab_id),
          came AS (
            SELECT student_login AS login, date FROM face_checkins
             WHERE student_login IN (SELECT login FROM mates) AND status IN ('present', 'late') AND date > CURRENT_DATE - $2::int
            UNION
            SELECT student_login, date FROM attendance
             WHERE student_login IN (SELECT login FROM mates) AND status IN ('present', 'late') AND date > CURRENT_DATE - $2::int),
          days AS (
            SELECT date, bool_or(login = $1) AS mine FROM came
             WHERE EXTRACT(ISODOW FROM date) < 7
               AND NOT EXISTS (SELECT 1 FROM maktab_tatillar t, me WHERE t.maktab_id = me.maktab_id AND t.sana = came.date)
             GROUP BY date HAVING COUNT(*) >= GREATEST(2, (SELECT COUNT(*) FROM mates) * 0.3)),
          periods AS (
            SELECT 'week' AS kind, date_trunc('week', date)::date AS start, (date_trunc('week', date) + interval '7 days')::date AS stop, date, mine FROM days
            UNION ALL
            SELECT 'month', date_trunc('month', date)::date, (date_trunc('month', date) + interval '1 month')::date, date, mine FROM days)
     SELECT kind, start::text AS first, (stop - 1)::text AS last FROM periods
      WHERE stop <= $3::date AND start > $3::date - $2::int
      GROUP BY kind, start, stop
     HAVING bool_and(mine) AND COUNT(*) >= CASE kind WHEN 'week' THEN 4 ELSE 15 END`,
    [login, LOOK_BACK_DAYS, tashkentDate()]
  );
  const short = (iso: string) => iso.slice(8, 10) + "." + iso.slice(5, 7);
  return periods.map((p) => p.kind === "week"
    ? { source: "attendance", reason: `Bir hafta qoldirmay kelish (${short(p.first)}–${p.last.slice(8, 10)}.${p.last.slice(5, 7)}.${p.last.slice(0, 4)})`, amount: 10 }
    : { source: "attendance", reason: `Bir oy qoldirmay kelish (${p.first.slice(5, 7)}.${p.first.slice(0, 4)})`, amount: 30 });
}

/** Tug'ilgan kun: shu kuni yoki keyingi 6 kun ichida kirsa beriladi */
export function birthdayReward(birthday: string | null, today: string): Reward | null {
  if (!birthday) return null;
  const now = Date.parse(today);
  const year = Number(today.slice(0, 4));
  for (const y of [year, year - 1]) {
    const passed = (now - Date.UTC(y, Number(birthday.slice(5, 7)) - 1, Number(birthday.slice(8, 10)))) / DAY;
    if (passed >= 0 && passed < 7) return { source: "birthday", reason: `Tug'ilgan kuningiz muborak! (${y})`, amount: 20 };
  }
  return null;
}

async function olympiadRewards(ids: string[]): Promise<Reward[]> {
  const rows = await query<{ nomi: string; fan: string; yil: number; natija: boolean; orin: number | null }>(
    `SELECT e.nomi, e.fan, e.yil, r.student_id IS NOT NULL AS natija, r.orin
       FROM olimpiad_events e
       LEFT JOIN LATERAL (SELECT student_id, orin FROM olimpiad_results WHERE event_id = e.id AND student_id = ANY($1) ORDER BY orin NULLS LAST LIMIT 1) r ON TRUE
      WHERE r.student_id IS NOT NULL OR EXISTS (SELECT 1 FROM olimpiad_registrations g WHERE g.event_id = e.id AND g.student_id = ANY($1))`,
    [ids]
  );
  return rows.flatMap((r) => {
    const name = `"${r.nomi}" (${r.fan}, ${r.yil})`;
    const out: Reward[] = [{ source: "olimpiada", reason: `Olimpiadaga ro'yxatdan o'tish: ${name}`, amount: 5 }];
    if (r.natija) out.push({ source: "olimpiada", reason: `Olimpiadada qatnashish: ${name}`, amount: 10 });
    const place = r.orin ? PLACE_COINS[r.orin] : undefined;
    if (place) out.push({ source: "olimpiada", reason: `Olimpiada sovrindori: ${name}`, amount: place });
    return out;
  });
}

/** Hali berilmagan mukofotlarni yozadi va ro'yxatini qaytaradi */
export async function collectRewards(login: string, tokenId: unknown, school: number | null): Promise<Reward[]> {
  const [user] = await query<{ id: string; telegram_id: number | null; birthday: string | null }>(
    "SELECT id, telegram_id, birthday FROM users WHERE login = $1", [login]);
  const today = tashkentDate();
  const ids = [...new Set([tokenId, user?.id, user?.telegram_id, login].filter((v) => v != null).map(String))];
  const birthday = birthdayReward(user?.birthday ?? null, today);
  const due: Reward[] = [
    { source: "daily_login", reason: "Saytga kunlik kirish", amount: 2 },
    ...(birthday ? [birthday] : []),
    ...await attendanceRewards(login),
    ...await olympiadRewards(ids),
  ];
  return withWallet(login, async (db) => {
    const given = await db<{ source: string; reason: string; bugun: boolean; yaqinda: boolean }>(
      `SELECT source, reason, (created_at AT TIME ZONE 'Asia/Tashkent')::date = $2::date AS bugun,
              created_at > NOW() - interval '300 days' AS yaqinda
         FROM tanga_logs WHERE user_login = $1 AND source IN ('daily_login', 'birthday', 'attendance', 'olimpiada')`,
      [login, today]);
    const fresh = due.filter((r) => !given.some((g) => g.source === r.source && (
      r.source === "daily_login" ? g.bugun : r.source === "birthday" ? g.yaqinda : g.reason === r.reason)));
    for (const r of fresh) await addCoins(db, login, r.amount, r.reason, r.source, school);
    return fresh;
  });
}
