// Maktab joylashuvi: faqat direktor (o'z maktabi) va tuman admini belgilaydi. Planshet va turniket shu joyda turganini ko'rsatadi.
// Davomatga ta'sir qilmaydi: planshet uzoqda bo'lsa ham belgi yoziladi, faqat ogohlantiriladi (GPS xato ko'rsatishi mumkin).
import { Router, type IRouter } from "express";
import { z } from "zod";
import { query, queryOne } from "../../lib/db.js";
import { isoUtc } from "../../lib/iso-utc.js";
import { logger } from "../../lib/logger.js";
import { isRateLimited } from "../../lib/rate-limit.js";
import { Refusal } from "../../lib/reply-error.js";
import { esc, isRealTelegramId, sendToChat, uzDateStr } from "../../lib/tg-shared.js";
import { isUuid } from "../../lib/uuid.js";
import { schoolId } from "../admin/schools.routes.js";
import { MANAGE, allow, nameOf, type AuthUser } from "../faceid/access.js";
import { schoolOf } from "../auth/session.js";
import { havoladanNuqta, ichida, masofa, type Nuqta } from "./nuqta.js";
import { joyTayyor } from "./schema.js";

const router: IRouter = Router();
const BELGILAYDI = ["admin", "director"];
const RAD = "Maktab joyini faqat direktor va admin belgilaydi";
const NOANIQ_M = 1000; // bundan qo'pol aniqlik bilan hukm chiqarilmaydi
const TURNIKET_M = 1000;

function ozMaktabi(u: AuthUser, id: number): number {
  if (u.role !== "admin" && schoolOf(u) !== id) throw new Refusal(403, "Bu sizning maktabingiz emas");
  return id;
}
const NuqtaBody = z.object({ lat: z.number(), lng: z.number() }).refine(ichida);
function nuqtaOl(body: unknown): Nuqta {
  const r = NuqtaBody.safeParse(body ?? {});
  if (!r.success) throw new Refusal(400, "Joy O'zbekiston xaritasida belgilanmagan");
  return { lat: r.data.lat, lng: r.data.lng };
}

const GPS_ANIQLIK_M = 100, GPS_YAQIN_M = 300;
/** Direktor joyni o'sha yerda turib belgilaydi: telefon joylashuvi yoqilgan, aniq va belgiga yaqin bo'lsin. Admin xaritadan ham belgilaydi */
function gpsTekshir(u: AuthUser, body: unknown, p: Nuqta): void {
  if (u.role === "admin") return;
  const g = (body as { gps?: Partial<Nuqta & { aniqlik: number }> } | null)?.gps;
  if (typeof g?.lat !== "number" || typeof g.lng !== "number" || typeof g.aniqlik !== "number" || !Number.isFinite(g.aniqlik)) throw new Refusal(400, "Telefonda joylashuvni yoqib, qayta urining");
  if (g.aniqlik > GPS_ANIQLIK_M) throw new Refusal(400, "Joylashuv aniq emas. Telefonda, ochiq joyda qayta urining");
  if (masofa({ lat: g.lat, lng: g.lng }, p) > GPS_YAQIN_M) throw new Refusal(400, "Belgi siz turgan joydan uzoqda. Joyni o'sha yerda turib belgilang");
}

interface Maktab { id: number; nom: string; lat: number | null; lng: number | null; radius: number; kim: string; vaqt: string | null }
async function maktabOl(id: number): Promise<Maktab> {
  await joyTayyor;
  const m = await queryOne<Maktab>(`SELECT id, nom, lat, lng, joy_radius AS radius, joy_kim AS kim, ${isoUtc("joy_vaqt")} AS vaqt FROM maktablar WHERE id = $1 AND deleted_at IS NULL`, [id]);
  if (!m) throw new Refusal(404, "Maktab topilmadi");
  return m;
}
const joyi = (x: { lat: number | null; lng: number | null }): Nuqta | null => (x.lat === null || x.lng === null ? null : { lat: x.lat, lng: x.lng });

type Holat = "joyida" | "uzoq" | "noaniq";
/** GPS xatosi qurilma foydasiga hisoblanadi: aniq uzoqda bo'lgandagina "uzoq" */
export function holati(maktab: Nuqta | null, radius: number, q: Nuqta | null, aniqlik: number | null): { holat: Holat; masofa: number | null } {
  if (!maktab || !q || (aniqlik ?? 0) > NOANIQ_M) return { holat: "noaniq", masofa: null };
  const m = masofa(maktab, q);
  return { holat: m - (aniqlik ?? 0) > radius ? "uzoq" : "joyida", masofa: m };
}

// GET /maktablar/:id/joy — maktab nuqtasi va qurilmalar
router.get("/maktablar/:id/joy", allow(MANAGE, async (u, req) => {
  const id = ozMaktabi(u, schoolId(req)), m = await maktabOl(id), joy = joyi(m);
  const [planshetlar, turniketlar] = await Promise.all([
    query<{ id: string; nom: string; lat: number | null; lng: number | null; aniqlik: number | null; vaqt: string }>(
      `SELECT id, nom, lat, lng, aniqlik, ${isoUtc("vaqt")} AS vaqt FROM face_planshetlar WHERE maktab_id = $1 AND vaqt > NOW() - INTERVAL '30 days' ORDER BY face_planshetlar.vaqt DESC LIMIT 10`, [id]),
    query<{ id: string; nom: string; lat: number | null; lng: number | null }>("SELECT id, nom, lat, lng FROM turniket_qurilmalar WHERE maktab_id = $1 AND faol ORDER BY created_at", [id]),
  ]);
  return {
    ...m, tahrir: BELGILAYDI.includes(u.role),
    planshetlar: planshetlar.map((p) => ({ ...p, ...holati(joy, m.radius, joyi(p), p.aniqlik) })),
    turniketlar: turniketlar.map((t) => ({ ...t, masofa: joy && joyi(t) ? masofa(joy, joyi(t)!) : null })),
  };
}));

// PUT /maktablar/:id/joy { lat, lng, radius }
router.put("/maktablar/:id/joy", allow(BELGILAYDI, async (u, req) => {
  const id = ozMaktabi(u, schoolId(req)), p = nuqtaOl(req.body), radius = Number(req.body?.radius ?? 200);
  gpsTekshir(u, req.body, p);
  if (![100, 200, 500].includes(radius)) throw new Refusal(400, "Masofani tanlang");
  await joyTayyor;
  const [m] = await query("UPDATE maktablar SET lat = $2, lng = $3, joy_radius = $4, joy_kim = $5, joy_vaqt = NOW(), updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL RETURNING id",
    [id, p.lat, p.lng, radius, nameOf(u)]);
  if (!m) throw new Refusal(404, "Maktab topilmadi");
  return { ok: true };
}, RAD));

// POST /joylashuv/havola { matn } — Google yoki Yandex xaritadan nusxalangan havola yoki koordinata
router.post("/joylashuv/havola", allow(BELGILAYDI, async (u, req) => {
  const matn = String(req.body?.matn ?? "").slice(0, 2000);
  if (isRateLimited(`xarita:${u.login}`, 30, 10 * 60_000)) throw new Refusal(429, "Juda ko'p urinish. Birozdan keyin qayta urining");
  const p = await havoladanNuqta(matn);
  if (!p) throw new Refusal(404, "Havoladan joy topilmadi. Xaritani siljitib belgilang");
  return p;
}, RAD));

// PUT /turniketlar/:id/joy { lat, lng } — turniketda GPS yo'q, joyi qo'lda belgilanadi
router.put("/turniketlar/:id/joy", allow(BELGILAYDI, async (u, req) => {
  const id = String(req.params["id"]);
  await joyTayyor;
  const t = isUuid(id) ? await queryOne<{ maktab_id: number }>("SELECT maktab_id FROM turniket_qurilmalar WHERE id = $1", [id]) : null;
  if (!t) throw new Refusal(404, "Turniket topilmadi");
  const joy = joyi(await maktabOl(ozMaktabi(u, t.maktab_id))), p = nuqtaOl(req.body);
  gpsTekshir(u, req.body, p);
  if (!joy) throw new Refusal(409, "Avval maktab joyini belgilang");
  if (masofa(joy, p) > TURNIKET_M) throw new Refusal(400, "Turniket maktabdan 1 km dan uzoqda bo'lolmaydi");
  await query("UPDATE turniket_qurilmalar SET lat = $2, lng = $3 WHERE id = $1", [id, p.lat, p.lng]);
  return { ok: true };
}, RAD));

/** Planshet boshqa joyda ishlayapti: adminga va direktorga kuniga bir marta */
async function ogohla(m: Maktab, id: string, uzoq: number): Promise<void> {
  const [yangi] = await query("UPDATE face_planshetlar SET xabar = $3::date WHERE maktab_id = $1 AND id = $2 AND xabar IS DISTINCT FROM $3::date RETURNING id", [m.id, id, uzDateStr()]);
  if (!yangi) return;
  const dir = await query<{ telegram_id: number | null }>("SELECT telegram_id FROM staff WHERE maktab_id = $1 AND role = 'director'", [m.id]);
  const kimga = new Set([Number(process.env["ADMIN_ID"] ?? 0), ...dir.map((d) => Number(d.telegram_id ?? 0))].filter((x) => x > 0 && isRealTelegramId(x)));
  const matn = `📍 <b>${esc(m.nom)}: planshet boshqa joyda</b>\n\nFace ID plansheti maktabdan ${uzoq >= 1000 ? `${(uzoq / 1000).toFixed(1)} km` : `${uzoq} m`} uzoqda ishlayapti. Joyini tekshiring.\n\nDavomat yozilishda davom etadi.`;
  await Promise.all([...kimga].map((x) => sendToChat(x, matn)));
}

// POST /faceid/planshet-joyi { id, nom, lat?, lng?, aniqlik? } — kiosk ochilganda. Koordinatasiz so'rov: maktab joyi belgilanganmi
router.post("/faceid/planshet-joyi", allow(MANAGE, async (u, req) => {
  const mid = schoolOf(u), b = (req.body ?? {}) as Record<string, unknown>, id = String(b["id"] ?? "");
  if (!mid || !/^[\w-]{8,40}$/.test(id)) throw new Refusal(400, "Qurilma aniqlanmadi");
  const m = await maktabOl(mid), joy = joyi(m);
  if (!joy) return { kerak: false };
  const bor = typeof b["lat"] === "number" && typeof b["lng"] === "number" && Number.isFinite(b["aniqlik"]);
  if (!bor && b["yoq"] !== true) return { kerak: true };
  const p = bor ? { lat: b["lat"] as number, lng: b["lng"] as number } : null, aniqlik = bor ? Math.min(1_000_000, Math.max(0, Math.round(b["aniqlik"] as number))) : null;
  await query(
    `INSERT INTO face_planshetlar (maktab_id, id, nom, lat, lng, aniqlik) VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (maktab_id, id) DO UPDATE SET nom = EXCLUDED.nom, lat = EXCLUDED.lat, lng = EXCLUDED.lng, aniqlik = EXCLUDED.aniqlik, vaqt = NOW()`,
    [mid, id, String(b["nom"] ?? "").slice(0, 60), p?.lat ?? null, p?.lng ?? null, aniqlik]);
  const h = holati(joy, m.radius, p, aniqlik);
  if (h.holat === "uzoq") void ogohla(m, id, h.masofa!).catch((err) => logger.warn({ err }, "Planshet joyi haqida xabar ketmadi"));
  return { kerak: true, ...h };
}));

export default router;
