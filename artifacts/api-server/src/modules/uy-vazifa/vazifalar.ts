import { query } from "../../lib/db.js";
import { uzDateStr } from "../../lib/tg-shared.js";
import { tayyor } from "./schema.js";

export interface OquvchiVazifa { id: string; fan: string; matn: string; muddat: string; ustoz: string; bajardi: boolean }

/** O'quvchining sinfiga berilgan vazifalar: kelgusidagilari va oxirgi 14 kundagisi */
export async function sinfVazifalari(o: { login: string; maktab_id: number; class_name: string }): Promise<OquvchiVazifa[]> {
  await tayyor;
  return query<OquvchiVazifa>(
    `SELECT v.id, v.fan, v.matn, to_char(v.muddat, 'YYYY-MM-DD') AS muddat, v.ustoz_ism AS ustoz, b.login IS NOT NULL AS bajardi
       FROM uy_vazifalar v LEFT JOIN uy_vazifa_bajarildi b ON b.vazifa_id = v.id AND b.login = $3
      WHERE v.maktab_id = $1 AND v.class_name = $2 AND v.ochirildi IS NULL AND v.muddat >= $4::date
      ORDER BY v.muddat, v.fan LIMIT 100`,
    [o.maktab_id, o.class_name, o.login, uzDateStr(-14)]);
}
