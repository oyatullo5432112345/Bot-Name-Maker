// Yuz izi (128 son) bilan ishlash: tekshirish, masofa va boshqa odamga o'xshashlik.
import { query } from "../../lib/db.js";
import { Refusal } from "../../lib/reply-error.js";
import { STAFF_GROUP } from "./people.js";

const LENGTH = 128;
const SIMILAR_MAX = 0.4; // shundan yaqin bo'lsa — boshqa odam bo'lishi mumkin
const FRONT = 3; // faqat to'g'ri qaragan namunalar: yon tomondan hamma bir-biriga o'xshab ketadi

export function isDescriptor(d: unknown): d is number[] {
  return Array.isArray(d) && d.length === LENGTH && d.every((v) => typeof v === "number" && Number.isFinite(v));
}

export function distance(a: number[], b: number[]): number {
  let s = 0;
  for (let i = 0; i < a.length; i++) s += (a[i]! - b[i]!) ** 2;
  return Math.sqrt(s);
}

export function parseSamples(v: unknown): number[][] {
  if (!Array.isArray(v) || v.length < 1 || v.length > 8 || !v.every(isDescriptor)) {
    throw new Refusal(400, "Yuz namunalari noto'g'ri (1–8 ta, har biri 128 son)");
  }
  return v;
}

/**
 * Namunalar bitta odamnikimi. Ular turli burchakdan olinadi, shuning uchun "zanjir" tekshiriladi:
 * har biri oldingilardan biriga yaqin va birinchisidan juda uzoq emas.
 */
export function isSamePerson(ds: number[][]): boolean {
  return ds.every((d, i) => i === 0
    || (Math.min(...ds.slice(0, i).map((p) => distance(p, d))) <= 0.65 && distance(ds[0]!, d) <= 0.9));
}

export interface SimilarHit { name: string; class_name: string; distance: number }

/** Shu maktabdagi eng o'xshash boshqa odam (o'quvchi yoki xodim); o'xshashi bo'lmasa null */
export async function findSimilar(login: string, mid: number, ds: number[][]): Promise<SimilarHit | null> {
  const others = await query<{ descriptors: number[][] | null; name: string; class_name: string }>(
    `SELECT fp.descriptors, COALESCE(u.full_name, s.full_name) AS name, COALESCE(u.class_name, $3) AS class_name
       FROM face_profiles fp
       LEFT JOIN users u ON u.login = fp.student_login
       LEFT JOIN staff s ON s.login = fp.student_login
      WHERE fp.student_login <> $1 AND fp.consent AND fp.maktab_id = $2
        AND (u.login IS NOT NULL OR s.login IS NOT NULL)`,
    [login, mid, STAFF_GROUP],
  );
  let best: SimilarHit | null = null;
  for (const o of others) {
    for (const od of (o.descriptors ?? []).slice(0, FRONT)) {
      if (!isDescriptor(od)) continue;
      for (const d of ds.slice(0, FRONT)) {
        const v = distance(d, od);
        if (v < (best?.distance ?? SIMILAR_MAX)) best = { name: o.name, class_name: o.class_name, distance: v };
      }
    }
  }
  return best && { ...best, distance: Number(best.distance.toFixed(3)) };
}
