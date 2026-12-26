// Avto xabarlar sozlamasi: har maktabda qaysi xabar qaysi kun va soatda ketishi
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";

// migrations/074_avto_xabar.sql bilan bir xil
export const tayyor: Promise<unknown> = query(`
CREATE TABLE IF NOT EXISTS avto_xabar (
  maktab_id  INT         NOT NULL,
  tur        TEXT        NOT NULL,
  yoqilgan   BOOLEAN     NOT NULL DEFAULT FALSE,
  kun        SMALLINT    NOT NULL CHECK (kun BETWEEN 0 AND 6),
  vaqt       TEXT        NOT NULL CHECK (vaqt ~ '^[0-2][0-9]:[0-5][0-9]$'),
  kimga      TEXT        NOT NULL DEFAULT 'sinf' CHECK (kimga IN ('sinf', 'maktab', 'hammasi')),
  yangilandi TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  oxirgi     TIMESTAMPTZ,
  natija     TEXT,
  iz         TEXT,
  PRIMARY KEY (maktab_id, tur)
);`).catch((err: unknown) => logger.error({ err }, "avto_xabar jadvali yaratilmadi"));

export type Kimga = "sinf" | "maktab" | "hammasi";
/** kun: 0 har o'quv kuni, 1-6 dushanba-shanba */
export interface Sozlama { yoqilgan: boolean; kun: number; vaqt: string; kimga: Kimga }

export const TURLAR = ["kop_qoldirgan", "ozlashtirish", "sinf_hisobi", "bellashuv", "savol", "tanga", "sertifikat"] as const;
export type AvtoTur = (typeof TURLAR)[number];
/** Hamma sinf bitta jadvalda: bularni maktab guruhiga ham yuborsa bo'ladi. Qolganlari har sinfga o'ziniki */
export const REYTINGLAR: readonly AvtoTur[] = ["kop_qoldirgan", "ozlashtirish"];
/** Chorak raqamlari: o'zgarmagan bo'lsa avto qayta yuborilmaydi */
export const STATISTIKA: readonly AvtoTur[] = [...REYTINGLAR, "sinf_hisobi"];

export const BOSHLANGICH: Record<AvtoTur, Omit<Sozlama, "yoqilgan" | "kimga">> = {
  kop_qoldirgan: { kun: 1, vaqt: "09:00" }, ozlashtirish: { kun: 5, vaqt: "15:00" }, sinf_hisobi: { kun: 6, vaqt: "12:00" },
  bellashuv: { kun: 3, vaqt: "15:00" }, savol: { kun: 0, vaqt: "16:00" }, tanga: { kun: 2, vaqt: "15:00" }, sertifikat: { kun: 4, vaqt: "15:00" },
};
