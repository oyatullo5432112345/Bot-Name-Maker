// Face ID'dagi odam: o'quvchi yoki xodim.
import { queryOne } from "../../lib/db.js";
import { Refusal } from "../../lib/reply-error.js";
import { schoolOf } from "../auth/session.js";
import { assertClass, type AuthUser } from "./access.js";

/** Xodimlar Face ID'da alohida "sinf" bo'lib ko'rinadi (faqat eshik davomati) */
export const STAFF_GROUP = "Xodimlar";

export interface FacePerson {
  login: string; full_name: string; class_name: string; telegram_id: number | null;
  maktab_id: number; kind: "student" | "staff";
}

/** Login avval o'quvchilardan, keyin xodimlardan qidiriladi */
export async function findPerson(login: string, mid: number | null): Promise<FacePerson | null> {
  return queryOne<FacePerson>(
    `SELECT login, full_name, class_name, telegram_id, maktab_id, kind FROM (
       SELECT login, full_name, class_name, telegram_id, COALESCE(maktab_id, 3) AS maktab_id, 'student' AS kind, 1 AS n
         FROM users WHERE login = $1 AND ($2::int IS NULL OR maktab_id = $2)
       UNION ALL
       SELECT login, full_name, $3, telegram_id, COALESCE(maktab_id, 3), 'staff', 2
         FROM staff WHERE login = $1 AND ($2::int IS NULL OR maktab_id = $2)
     ) p ORDER BY n LIMIT 1`,
    [login, mid, STAFF_GROUP],
  );
}

/** So'rovdagi odam: topilmasa 404, begona sinf bo'lsa 403 */
export async function personFor(u: AuthUser, login: unknown): Promise<FacePerson> {
  if (typeof login !== "string" || !login) throw new Refusal(400, "O'quvchi tanlanmagan");
  const p = await findPerson(login, schoolOf(u));
  if (!p) throw new Refusal(404, "Foydalanuvchi topilmadi");
  assertClass(u, p.class_name);
  return p;
}
