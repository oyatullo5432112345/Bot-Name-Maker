// Ketma-ket xato ID: 3-xatoda 5 daqiqa kutiladi, keyin har xatoda ikki baravar ko'p (10, 20, 40… bir kungacha).
// Bazada turadi: server qayta ishga tushsa ham hisob yo'qolmaydi. Bir kun xato bo'lmasa, qaytadan boshlanadi.
import { query, queryOne } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

const BOSHI_DAQ = 5, ENG_KOP_DAQ = 24 * 60;

const tayyor = query(`
CREATE TABLE IF NOT EXISTS kirish_blok (
  kalit   TEXT        PRIMARY KEY,
  xato    INT         NOT NULL DEFAULT 0,
  gacha   TIMESTAMPTZ,
  oxirgi  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);`).catch((err) => logger.error({ err }, "kirish_blok jadvalini yaratishda xato"));

export interface Urinish { ruxsat: boolean; /** shu urinish ham xato bo'lsa, necha soniya kutiladi */ kutish: number; qoldi: number }

/**
 * Urinishni ID tekshirilishidan OLDIN sanaydi: bir vaqtda yuborilgan yuzta so'rov ham chegaradan o'tolmaydi.
 * ID to'g'ri chiqsa, `urinishQaytar` faqat shu urinishni hisobdan oladi. Oldingi xatolar turadi: aks holda
 * o'z ID sini biladigan odam uni kiritib, hisobni nolga tushirib turardi.
 */
export async function urinishOl(kalit: string, bepul: number): Promise<Urinish> {
  await tayyor;
  const son = "CASE WHEN b.oxirgi < NOW() - INTERVAL '1 day' AND COALESCE(b.gacha, NOW()) <= NOW() THEN 1 ELSE b.xato + 1 END";
  const r = await queryOne<{ xato: number; kutish: number }>(
    `INSERT INTO kirish_blok AS b (kalit, xato) VALUES ($1, 1)
     ON CONFLICT (kalit) DO UPDATE SET xato = ${son}, oxirgi = NOW(),
       gacha = CASE WHEN ${son} >= $2 THEN NOW() + make_interval(mins => LEAST($3 * POWER(2, LEAST(${son} - $2, 20)), $4)::int) END
      WHERE b.gacha IS NULL OR b.gacha <= NOW()
     RETURNING xato, COALESCE(CEIL(EXTRACT(EPOCH FROM gacha - NOW())), 0)::int AS kutish`, [kalit, bepul, BOSHI_DAQ, ENG_KOP_DAQ]);
  if (r) return { ruxsat: true, kutish: r.kutish, qoldi: Math.max(0, bepul - r.xato) };
  const b = await queryOne<{ kutish: number }>("SELECT GREATEST(CEIL(EXTRACT(EPOCH FROM gacha - NOW())), 1)::int AS kutish FROM kirish_blok WHERE kalit = $1", [kalit]);
  return { ruxsat: false, kutish: b?.kutish ?? 1, qoldi: 0 };
}

export async function urinishQaytar(kalitlar: string[]): Promise<void> {
  await query("UPDATE kirish_blok SET xato = GREATEST(xato - 1, 0), gacha = NULL WHERE kalit = ANY($1)", [kalitlar]);
}

/** Ro'yxatdan o'tib bo'ldi: hisob yopiladi */
export async function blokTozala(kalitlar: string[]): Promise<void> {
  await query("DELETE FROM kirish_blok WHERE kalit = ANY($1)", [kalitlar]);
}

export function vaqtMatni(soniya: number): string {
  const daq = Math.ceil(soniya / 60);
  if (daq < 60) return `${daq} daqiqa`;
  const soat = Math.floor(daq / 60), qoldiq = daq % 60;
  return qoldiq ? `${soat} soat ${qoldiq} daqiqa` : `${soat} soat`;
}
