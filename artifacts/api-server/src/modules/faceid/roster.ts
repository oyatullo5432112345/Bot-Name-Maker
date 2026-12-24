// Maktabning bir kunlik ro'yxati: har bir o'quvchi keldi / kech / sababli / sababsiz.
import { query } from "../../lib/db.js";
import { excusedSql, reasonSql } from "./excuses.js";

export interface RosterRow {
  login: string; full_name: string; class_name: string; reason: string;
  state: "present" | "late" | "excused" | "unexcused";
}

/** only — faqat shu sinflar (null: hammasi) */
export function schoolRoster(mid: number, day: string, only: string[] | null = null): Promise<RosterRow[]> {
  return query<RosterRow>(
    `SELECT u.login, u.full_name, u.class_name,
            ${reasonSql("u.login", "$2::date")} AS reason,
            CASE WHEN fc.checked_at IS NOT NULL THEN CASE WHEN fc.status = 'late' THEN 'late' ELSE 'present' END
                 WHEN ${excusedSql("u.login", "$2::date")} THEN 'excused'
                 ELSE 'unexcused' END AS state
       FROM users u
       LEFT JOIN face_checkins fc ON fc.student_login = u.login AND fc.date = $2::date
      WHERE u.maktab_id = $1 AND u.class_name <> '' AND ($3::text[] IS NULL OR u.class_name = ANY($3))
      ORDER BY u.class_name, u.full_name`,
    [mid, day, only],
  );
}

export interface ClassRoster { id: string; name: string; rows: RosterRow[] }

/** Sinflar kesimida (o'quvchisi yo'q sinflar tushmaydi) */
export async function rosterByClass(mid: number, day: string, only: string[] | null = null): Promise<ClassRoster[]> {
  const [classes, rows] = await Promise.all([
    query<{ id: string; name: string }>("SELECT id, name FROM classes WHERE name <> '' AND maktab_id = $1 ORDER BY name", [mid]),
    schoolRoster(mid, day, only),
  ]);
  return classes
    .map((c) => ({ ...c, rows: rows.filter((r) => r.class_name === c.name) }))
    .filter((c) => c.rows.length);
}
