import { API_BASE, authHeaders } from "@/lib/face";

export const OYLAR = [3, 6, 12] as const;
export type Oy = (typeof OYLAR)[number];
export const OY_NOMI: Record<Oy, string> = { 3: "3 oy", 6: "6 oy", 12: "1 yil" };
export interface Tizim { id: string; nom: string }
export interface OziHolati { ishlayapti: boolean; oxiri: string | null; bepul_gacha: string | null; yopiq: boolean }
export interface TolovMalumot { sinov: boolean; narxlar: Record<Oy, number>; bepul_gacha: string | null; tizimlar: Tizim[]; ozi: OziHolati | null; sinf: string | null; rahbariyat: boolean }
export interface Ochildi { id: number; soni: number; summa: number; sinov: boolean; url: string | null }

export const som = (n: number) => `${Number(n).toLocaleString("ru-RU")} so'm`;
/** Muddat boshqa yilga o'tishi mumkin, shuning uchun yili bilan: 25.12.2027 */
export const kun = (iso: string) => iso.split("-").reverse().join(".");

/** kalit berilsa ota-ona havolasi bilan, bo'lmasa kirgan odam nomidan */
export async function tolovApi<T>(yol: string, o: { kalit?: string; method?: string; body?: object } = {}): Promise<T> {
  const r = await fetch(`${API_BASE}/tolov${yol}`, {
    method: o.method ?? (o.body ? "POST" : "GET"), cache: "no-store",
    headers: o.kalit ? { "X-Ota-Ona": o.kalit, "Content-Type": "application/json" } : authHeaders(),
    ...(o.body ? { body: JSON.stringify(o.body) } : {}),
  });
  const j = (await r.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!r.ok) throw new Error(j?.error ?? "Internetni tekshirib, qayta urinib ko'ring");
  return j as T;
}
