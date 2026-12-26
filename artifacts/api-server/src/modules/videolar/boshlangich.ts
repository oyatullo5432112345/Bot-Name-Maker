// Bo'limning birinchi videosi. Faqat hech qachon video qo'shilmagan bazaga bir marta yoziladi: admin o'chirsa, qaytib chiqmaydi.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inTransaction } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { BOLAK, tayyor } from "./ombor.js";

const JOY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/modules/videolar/boshlangich"); // dist/ ichidan
const FAYL = "tanga-pro-2026-video-1"; // 22 belgi, ombor.ts dagi KALIT shaklida

export async function birinchiVideo(): Promise<void> {
  try {
    await tayyor;
    await inTransaction(async (db) => {
      await db("SELECT pg_advisory_xact_lock(hashtext('videolar-boshlangich'))");
      const [s] = await db<{ bor: boolean }>("SELECT is_called AS bor FROM videolar_id_seq");
      if (!s || s.bor) return;
      const [video, rasm] = await Promise.all([readFile(path.join(JOY, "tanga-pro.mp4")), readFile(path.join(JOY, "tanga-pro.jpg"))]);
      for (let n = 0; n * BOLAK < video.length; n++) {
        await db("INSERT INTO video_bolaklar (fayl, n, data) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [FAYL, n, video.subarray(n * BOLAK, (n + 1) * BOLAK)]);
      }
      await db("INSERT INTO videolar (sarlavha, fayl, soniya, rasm, savol, variantlar, javob) VALUES ($1, $2, 44, $3, $4, $5, 1)",
        ["Tanga yig'ing, Pro oling", FAYL, rasm, "7 kunlik Pro necha tanga turadi?", JSON.stringify(["100 tanga", "200 tanga", "700 tanga"])]);
      logger.info("Birinchi video qo'shildi");
    });
  } catch (err) { logger.error({ err }, "birinchi videoni qo'shishda xato"); }
}
