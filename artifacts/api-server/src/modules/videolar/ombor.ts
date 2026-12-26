// Videolar ombori: jadvallar va video fayli. Fayl bazada bo'laklab turadi, o'qishda bir marta diskka olinadi.
import { createWriteStream } from "node:fs";
import { mkdir, rename, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal } from "../../lib/reply-error.js";

// migrations/071_videolar.sql va 072_videolar_belgi.sql bilan bir xil
export const tayyor: Promise<unknown> = query(`
CREATE TABLE IF NOT EXISTS videolar (
  id         SERIAL      PRIMARY KEY,
  sarlavha   TEXT        NOT NULL,
  instagram  TEXT,
  youtube    TEXT,
  fayl       TEXT        UNIQUE,
  soniya     INT,
  rasm       BYTEA,
  savol      TEXT,
  variantlar JSONB       NOT NULL DEFAULT '[]',
  javob      INT,
  korinadi   BOOLEAN     NOT NULL DEFAULT TRUE,
  yaratildi  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS video_bolaklar (
  fayl      TEXT        NOT NULL,
  n         INT         NOT NULL,
  data      BYTEA       NOT NULL,
  yuklandi  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (fayl, n)
);
CREATE TABLE IF NOT EXISTS video_javoblar (
  login     TEXT        NOT NULL,
  video_id  INT         NOT NULL,
  boshlandi TIMESTAMPTZ,
  togri_at  TIMESTAMPTZ,
  tanga     INT         NOT NULL DEFAULT 0,
  PRIMARY KEY (login, video_id)
);
CREATE TABLE IF NOT EXISTS videolar_belgi (
  fayl TEXT        PRIMARY KEY,
  vaqt TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`).catch((err: unknown) => logger.error({ err }, "videolar jadvallarini yaratishda xato"));

export const BOLAK = 1_000_000, ENG_KATTA = 25_000_000, JAMI = 200_000_000;
export const KALIT = /^[A-Za-z0-9_-]{22}$/;

/** Saqlanmay qolgan yuklashlar bir kundan keyin o'chadi */
export async function chalaniTozala(): Promise<void> {
  await query("DELETE FROM video_bolaklar b WHERE yuklandi < NOW() - INTERVAL '1 day' AND NOT EXISTS (SELECT 1 FROM videolar v WHERE v.fayl = b.fayl)");
}

/** Hamma bo'lak kelganmi va telefonlar ocha oladigan MP4 mi */
export async function faylTekshir(fayl: string): Promise<void> {
  const [r] = await query<{ soni: number; oxirgi: number | null; hajm: number; bosh: Buffer | null; hevc: boolean | null }>(
    `SELECT COUNT(*)::int AS soni, MAX(n) AS oxirgi, COALESCE(SUM(length(data)), 0)::int AS hajm,
            (SELECT substring(data FROM 1 FOR 12) FROM video_bolaklar WHERE fayl = $1 AND n = 0) AS bosh,
            (SELECT BOOL_OR(position('\\x68766331'::bytea IN data) > 0 OR position('\\x68657631'::bytea IN data) > 0) FROM video_bolaklar
              WHERE fayl = $1 AND n IN (0, (SELECT MAX(n) FROM video_bolaklar WHERE fayl = $1))) AS hevc
       FROM video_bolaklar WHERE fayl = $1`, [fayl]);
  if (!r!.soni || r!.oxirgi !== r!.soni - 1) throw new Refusal(400, "Video to'liq yuklanmadi. Qaytadan tanlang.");
  if (r!.hajm > ENG_KATTA) throw new Refusal(400, "Video 25 MB dan katta. Qisqartirib yoki siqib qayta yuklang.");
  if (r!.bosh?.toString("latin1", 4, 8) !== "ftyp") throw new Refusal(400, "Bu fayl MP4 video emas");
  if (r!.hevc) throw new Refusal(400, "Bu video ko'p telefonlarda ochilmaydi. Uni H.264 (oddiy MP4) qilib saqlab, qayta yuklang.");
}

const JOY = path.join(tmpdir(), "talim-video");
const olinyapti = new Map<string, Promise<string>>();

async function diskka(fayl: string, manzil: string): Promise<string> {
  await mkdir(JOY, { recursive: true });
  const chala = `${manzil}.${process.pid}.chala`, f = createWriteStream(chala);
  try {
    for (let n = 0; ; n++) {
      const [b] = await query<{ data: Buffer }>("SELECT data FROM video_bolaklar WHERE fayl = $1 AND n = $2", [fayl, n]);
      if (!b) break;
      await new Promise<void>((h, r) => f.write(b.data, (e) => (e ? r(e) : h())));
    }
  } finally { await new Promise<void>((h) => f.end(() => h())); }
  await rename(chala, manzil);
  return manzil;
}

/** Video faylining diskdagi manzili. Bazadan faqat birinchi so'rovda olinadi */
export async function faylManzili(fayl: string): Promise<string> {
  const manzil = path.join(JOY, `${fayl}.mp4`);
  if (await stat(manzil).catch(() => null)) return manzil;
  let ish = olinyapti.get(fayl);
  if (!ish) { ish = diskka(fayl, manzil).finally(() => olinyapti.delete(fayl)); olinyapti.set(fayl, ish); }
  return ish;
}
