// staff.self_password — xodim parolni o'zi yaratganmi (migrations/023). Render'da migrate.mjs ishlamagani uchun
// ustun server ishga tushganda ham qo'shiladi; ustunni o'qiydigan so'rovlar shuni kutadi.
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

export const selfPasswordReady: Promise<unknown> = query(
  "ALTER TABLE staff ADD COLUMN IF NOT EXISTS self_password BOOLEAN NOT NULL DEFAULT FALSE",
).catch((err: unknown) => logger.error({ err }, "self_password ustunini qo'shib bo'lmadi"));
