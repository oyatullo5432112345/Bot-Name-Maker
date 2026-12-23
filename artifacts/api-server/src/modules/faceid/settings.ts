// Face ID sozlamalari va xabarlar pauzasi.
import { query, queryOne } from "../../lib/db.js";
import { uzDay } from "../../lib/tg-shared.js";
import { uzTime } from "./clock.js";

export interface FaceSettings {
  late_after: string; // "08:00" — shundan keyin kelsa "kech qoldi"
  paused?: boolean; // davomat xabarlari pauzada (global yoki shu maktab)
  notify: boolean; // o'quvchiga (ota-onasiga) shaxsiy Telegram xabar
  notify_group: boolean; // har bir o'quvchi kir/chiqishini O'Z SINF GURUHIGA darhol, alohida post qilish (vaqti bilan)
  threshold: number; // moslik chegarasi (kichik = qat'iyroq)
  min_stay: number; // kelganidan keyin necha daqiqadan so'ng skanerlash "ketdi" deb hisoblanadi
  default_end: string; // "13:30" — dars jadvali yo'q bo'lsa, darslar tugash vaqti (shundan oldin ketsa "erta")
  open_from: string; // "06:00" — Face ID shu vaqtdan boshlab ishlaydi
  close_after: string; // "14:30" — shu vaqtdan keyin Face ID yopiladi, kunlik faoliyat tugaydi
  late_until: string; // "10:00" — shu vaqtgacha kelsa "kech keldi" (lekin kelgan), keyin kelmagan hisoblanadi
  quarter_start: string; // "YYYY-MM-DD" — chorak boshlanishi (sababsiz dars soatlari shu sanadan hisoblanadi); bo'sh = avtomatik
  quarter_end: string;   // "YYYY-MM-DD" — chorak tugashi (#11: shu sanagача soat hisoblanadi); bo'sh = bugungi kun
  hour_limit: number;    // #11: chorakda ruxsat etilgan sababsiz qoldirilgan soat chegarasi (odatda 36)
  turniket_url: string;  // Turniket/relay manzili (http/https). Kirish/chiqishda shu manzilga signal yuboriladi. Bo'sh = o'chirilgan.
}

const DEFAULT_SETTINGS: FaceSettings = {
  late_after: "08:00", notify: true, notify_group: true, threshold: 0.48, min_stay: 20, default_end: "13:30",
  open_from: "06:00", close_after: "14:30", late_until: "10:00", quarter_start: "", quarter_end: "", hour_limit: 36, turniket_url: "",
};

export async function isMsgPaused(mid: number | null | undefined): Promise<boolean> {
  const rows = await query<{ paused: boolean }>(
    "SELECT paused FROM face_msg_pause WHERE maktab_id IN (0, $1)", [mid ?? -1]).catch(() => [] as { paused: boolean }[]);
  return rows.some((r) => r.paused);
}

// Sozlamalar: DEFAULT → global(id=1) → maktab(smena=0) → maktab(smena).
// maktabId berilmasa — faqat global (orqaga mos: eski chaqiruvlar o'zgarmaydi).
export async function getSettings(maktabId?: number | null, smena = 0): Promise<FaceSettings> {
  const base = await queryOne<{ data: Partial<FaceSettings> }>("SELECT data FROM face_settings WHERE id = 1").catch(() => null);
  let merged: FaceSettings = { ...DEFAULT_SETTINGS, ...(base?.data ?? {}) };
  if (maktabId != null) {
    const sch0 = await queryOne<{ data: Partial<FaceSettings> }>(
      "SELECT data FROM face_settings_school WHERE maktab_id = $1 AND smena = 0", [maktabId]).catch(() => null);
    if (sch0?.data) merged = { ...merged, ...sch0.data };
    if (smena && smena > 0) {
      const schS = await queryOne<{ data: Partial<FaceSettings> }>(
        "SELECT data FROM face_settings_school WHERE maktab_id = $1 AND smena = $2", [maktabId, smena]).catch(() => null);
      if (schS?.data) merged = { ...merged, ...schS.data };
    }
  }
  merged = { ...merged, paused: await isMsgPaused(maktabId ?? null) };
  return merged;
}

/** Sinfning smenasi (2 smenali maktab uchun) — 1 yoki 2, topilmasa/1 smenali bo'lsa 0. */
export async function classSmena(className: string, maktabId: number | null): Promise<number> {
  if (maktabId == null || !className) return 0;
  const r = await queryOne<{ smena: number | null }>(
    "SELECT smena FROM classes WHERE name = $1 AND maktab_id = $2", [className, maktabId]).catch(() => null);
  return (r?.smena === 1 || r?.smena === 2) ? r.smena : 0;
}

/**
 * Telegram xabarlari faqat o'quv kuni (Dushanba–Shanba) va faol oynada (06:00–14:30)
 * yuboriladi. Sinov paytida (kech/yakshanba) kamera ishlaydi, lekin hech qanday
 * xabar/post ketmaydi — guruhlar va ota-onalar bezovta bo'lmaydi.
 */
export function messagingAllowed(s: FaceSettings): boolean {
  if (s.paused) return false;
  const day = uzDay(); // 0=Yakshanba ... 6=Shanba
  if (day === 0) return false; // Yakshanba — dam olish, xabar yo'q
  const hm = uzTime();
  return hm >= s.open_from && hm <= s.close_after;
}
