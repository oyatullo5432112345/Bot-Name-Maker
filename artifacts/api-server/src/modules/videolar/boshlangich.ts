// Tanga va Pro haqidagi video. Bir marta qo'shiladi: admin o'chirsa, qaytib chiqmaydi.
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { inTransaction } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { BOLAK, tayyor } from "./ombor.js";

const JOY = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../src/modules/videolar/boshlangich"); // dist/ ichidan
const FAYL = "tanga-pro-2026-video-1"; // 22 belgi, ombor.ts dagi KALIT shaklida

export async function tangaVideosi(): Promise<void> {
  try {
    await tayyor;
    await inTransaction(async (db) => {
      const [yangi] = await db("INSERT INTO videolar_belgi (fayl) VALUES ($1) ON CONFLICT DO NOTHING RETURNING fayl", [FAYL]);
      if (!yangi) return;
      const [video, rasm] = await Promise.all([readFile(path.join(JOY, "tanga-pro.mp4")), readFile(path.join(JOY, "tanga-pro.jpg"))]);
      for (let n = 0; n * BOLAK < video.length; n++) {
        await db("INSERT INTO video_bolaklar (fayl, n, data) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING", [FAYL, n, video.subarray(n * BOLAK, (n + 1) * BOLAK)]);
      }
      await db("INSERT INTO videolar (sarlavha, fayl, soniya, rasm, savol, variantlar, javob) VALUES ($1, $2, 44, $3, $4, $5, 1)",
        ["Tanga yig'ing, Pro oling", FAYL, rasm, "7 kunlik Pro necha tanga turadi?", JSON.stringify(["100 tanga", "200 tanga", "700 tanga"])]);
      logger.info("Tanga videosi qo'shildi");
    });
  } catch (err) { logger.error({ err }, "tanga videosini qo'shishda xato"); }
}
