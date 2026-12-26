// Videolar: admin video yoki havola qo'yadi, o'quvchi videoni shu yerda ko'rib savolga javob beradi.
// Tanga faqat to'g'ri javobga beriladi. Instagram va YouTube havolalari tangasiz: ko'rish va izohni mukofotlash u yerda taqiqlangan.
import { randomBytes } from "node:crypto";
import express, { Router, type IRouter, type Request } from "express";
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { rasmOqi } from "../rasmlar/ombor.js";
import { adminOnly } from "../admin/schools.routes.js";
import { requireRole } from "../auth/session.js";
import { addCoins, withWallet } from "../games/coins.js";
import { currentUser } from "../games/team-games.js";
import { birinchiVideo } from "./boshlangich.js";
import { BOLAK, chalaniTozala, ENG_KATTA, faylManzili, faylTekshir, JAMI, KALIT, tayyor } from "./ombor.js";

const router: IRouter = Router();
const requireStudent = requireRole("student");
export const VIDEO_TANGA = 3;
const KUNLIK = 10;
const BUGUN = "(togri_at AT TIME ZONE 'Asia/Tashkent')::date = (NOW() AT TIME ZONE 'Asia/Tashkent')::date";

interface Video { id: number; sarlavha: string; instagram: string | null; youtube: string | null; fayl: string | null; soniya: number | null; savol: string | null; variantlar: string[]; javob: number | null; korinadi: boolean }

// ── O'quvchi ─────────────────────────────────────────────────────────────────
router.get("/videolar", requireStudent, async (req, res): Promise<void> => {
  try {
    await tayyor;
    // To'g'ri javob raqami bu yerdan chiqmaydi
    const videolar = await query(
      `SELECT v.id, v.sarlavha, v.instagram, v.youtube, v.fayl, v.savol, v.variantlar, (j.togri_at IS NOT NULL) AS olindi
         FROM videolar v LEFT JOIN video_javoblar j ON j.video_id = v.id AND j.login = $1
        WHERE v.korinadi ORDER BY v.id DESC LIMIT 60`, [currentUser(req).login]);
    res.set("Cache-Control", "no-store").json({ tanga: VIDEO_TANGA, videolar });
  } catch (err) { replyError(res, err); }
});

async function savolli(id: string): Promise<Video> {
  await tayyor;
  const v = /^\d{1,9}$/.test(id) ? await queryOne<Video>("SELECT * FROM videolar WHERE id = $1 AND korinadi AND fayl IS NOT NULL AND savol IS NOT NULL", [Number(id)]) : null;
  if (!v) throw new Refusal(404, "Video topilmadi");
  return v;
}

// Video boshidan qo'yilganda. Savolga javob shu vaqtdan hisoblanadi
router.post("/videolar/:id/boshla", requireStudent, async (req, res): Promise<void> => {
  try {
    const v = await savolli(String(req.params["id"]));
    await query(`INSERT INTO video_javoblar (login, video_id, boshlandi) VALUES ($1, $2, NOW())
                 ON CONFLICT (login, video_id) DO UPDATE SET boshlandi = NOW()`, [currentUser(req).login, v.id]);
    res.json({ ok: true });
  } catch (err) { replyError(res, err); }
});

router.post("/videolar/:id/javob", requireStudent, async (req, res): Promise<void> => {
  const { login, school } = currentUser(req);
  const javob = (req.body as { javob?: unknown }).javob;
  try {
    const v = await savolli(String(req.params["id"]));
    if (typeof javob !== "number" || !Number.isInteger(javob) || javob < 0 || javob >= v.variantlar.length) throw new Refusal(400, "Javobni tanlang");
    const natija = await withWallet(login, async (db) => {
      const [j] = await db<{ otdi: number | null; olindi: boolean }>(
        "SELECT EXTRACT(EPOCH FROM NOW() - boshlandi)::float AS otdi, togri_at IS NOT NULL AS olindi FROM video_javoblar WHERE login = $1 AND video_id = $2", [login, v.id]);
      if (j?.olindi) return { togri: true, tanga: 0 };
      if (!j || j.otdi === null || j.otdi < (v.soniya ?? 0) * 0.8) throw new Refusal(409, "Avval videoni oxirigacha ko'ring");
      if (javob !== v.javob) {
        await db("UPDATE video_javoblar SET boshlandi = NULL WHERE login = $1 AND video_id = $2", [login, v.id]);
        return { togri: false, tanga: 0 };
      }
      const [b] = await db<{ n: number }>(`SELECT COUNT(*)::int AS n FROM video_javoblar WHERE login = $1 AND ${BUGUN}`, [login]);
      if (b!.n >= KUNLIK) throw new Refusal(409, "Bugun 10 ta videoga javob berdingiz. Ertaga davom eting.");
      await db("UPDATE video_javoblar SET togri_at = NOW(), tanga = $3 WHERE login = $1 AND video_id = $2", [login, v.id, VIDEO_TANGA]);
      await addCoins(db, login, VIDEO_TANGA, `Video savoli: ${v.sarlavha}`, "video", school);
      return { togri: true, tanga: VIDEO_TANGA };
    });
    res.json(natija);
  } catch (err) { replyError(res, err); }
});

// <video> sarlavha yubora olmaydi, himoya taxmin qilib bo'lmaydigan kalitda
router.get("/videolar/fayl/:kalit", async (req, res): Promise<void> => {
  try {
    const kalit = String(req.params["kalit"]);
    await tayyor;
    if (!KALIT.test(kalit) || !(await queryOne("SELECT 1 FROM videolar WHERE fayl = $1", [kalit]))) { res.status(404).json({ error: "Video topilmadi" }); return; }
    const manzil = await faylManzili(kalit);
    res.sendFile(manzil, { maxAge: 30 * 86_400_000, immutable: true, cacheControl: true, headers: { "X-Content-Type-Options": "nosniff", "X-Robots-Tag": "noindex" } },
      (err) => { if (err && !res.headersSent) replyError(res, err); });
  } catch (err) { replyError(res, err); }
});

// Videoning muqovasi (admin yuklaganda videodan olinadi)
router.get("/videolar/rasm/:kalit", async (req, res): Promise<void> => {
  try {
    await tayyor;
    const r = await queryOne<{ rasm: Buffer | null }>("SELECT rasm FROM videolar WHERE fayl = $1", [String(req.params["kalit"])]);
    if (!r?.rasm) { res.status(404).json({ error: "Surat yo'q" }); return; }
    res.set({ "Content-Type": "image/jpeg", "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=2592000, immutable" }).end(r.rasm);
  } catch (err) { replyError(res, err); }
});

// ── Bosh admin ───────────────────────────────────────────────────────────────
function havola(v: unknown, nom: string, hostlar: RegExp): string | null {
  const s = String(v ?? "").trim();
  if (!s) return null;
  try {
    const u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
    if (hostlar.test(u.hostname) && u.pathname.length > 1 && s.length < 400) { u.protocol = "https:"; return u.toString(); }
  } catch { /* quyida aytiladi */ }
  throw new Refusal(400, `${nom} havolasi noto'g'ri. Uni ilovadagi "Ulashish" tugmasidan nusxalang.`);
}

function oqi(req: Request) {
  const b = (req.body ?? {}) as Record<string, unknown>;
  const sarlavha = String(b["sarlavha"] ?? "").trim(), savol = String(b["savol"] ?? "").trim() || null, fayl = b["fayl"] ? String(b["fayl"]) : null;
  if (!sarlavha || sarlavha.length > 120) throw new Refusal(400, "Sarlavha yozing (120 harfgacha)");
  const instagram = havola(b["instagram"], "Instagram", /^(www\.)?instagram\.com$/i), youtube = havola(b["youtube"], "YouTube", /^((www|m)\.)?youtube\.com$|^youtu\.be$/i);
  if (!fayl && !instagram && !youtube) throw new Refusal(400, "Video yuklang yoki havola qo'ying");
  if (fayl && !KALIT.test(fayl)) throw new Refusal(400, "Video to'liq yuklanmadi. Qaytadan tanlang.");
  if (savol && !fayl) throw new Refusal(400, "Savol qo'yish uchun videoning o'zini yuklang");
  const variantlar = savol && Array.isArray(b["variantlar"]) ? (b["variantlar"] as unknown[]).map((x) => String(x).trim()) : [];
  const javob = savol ? Number(b["javob"]) : null, soniya = fayl ? Math.round(Number(b["soniya"])) : null;
  if (savol && (savol.length > 300 || variantlar.length < 2 || variantlar.length > 4 || variantlar.some((x) => !x || x.length > 120) || new Set(variantlar).size !== variantlar.length)) throw new Refusal(400, "2 tadan 4 tagacha har xil javob yozing");
  if (savol && !(Number.isInteger(javob) && javob! >= 0 && javob! < variantlar.length)) throw new Refusal(400, "To'g'ri javobni belgilang");
  if (fayl && !(soniya! > 0 && soniya! <= 3600)) throw new Refusal(400, "Videoning uzunligi aniqlanmadi. Boshqa fayl tanlang.");
  return [sarlavha, instagram, youtube, fayl, soniya, savol, JSON.stringify(variantlar), javob];
}
const muqova = (req: Request) => (typeof (req.body as { rasm?: unknown }).rasm === "string" ? rasmOqi(req.body, 150_000).b : null);
const idsi = (req: Request) => {
  const id = Number(req.params["id"]);
  if (!Number.isInteger(id) || id < 1 || id > 2_000_000_000) throw new Refusal(404, "Video topilmadi");
  return id;
};

router.get("/videolar/boshqaruv", adminOnly(async () => {
  await tayyor;
  return query(`SELECT v.id, v.sarlavha, v.instagram, v.youtube, v.fayl, v.soniya, v.savol, v.variantlar, v.javob, v.korinadi, (SELECT COUNT(*) FROM video_javoblar j WHERE j.video_id = v.id)::int AS kordi,
                       (SELECT COUNT(*) FROM video_javoblar j WHERE j.video_id = v.id AND j.togri_at IS NOT NULL)::int AS togri
                  FROM videolar v ORDER BY v.id DESC`);
}));

router.post("/videolar/fayl", adminOnly(async () => {
  await tayyor;
  await chalaniTozala();
  const [r] = await query<{ hajm: number }>("SELECT COALESCE(SUM(length(data)), 0)::float AS hajm FROM video_bolaklar");
  if (r!.hajm + ENG_KATTA > JAMI) throw new Refusal(409, "Videolar uchun joy tugadi. Eski videolardan birini o'chiring.");
  return { fayl: randomBytes(16).toString("base64url"), bolak: BOLAK, eng_katta: ENG_KATTA };
}));

router.put("/videolar/fayl/:kalit/:n", (req, res, next) => adminOnly(async () => {
  const kalit = String(req.params["kalit"]), n = Number(req.params["n"]);
  if (!KALIT.test(kalit) || !Number.isInteger(n) || n < 0 || n >= Math.ceil(ENG_KATTA / BOLAK)) throw new Refusal(400, "Video to'liq yuklanmadi. Qaytadan tanlang.");
  await new Promise<void>((h, r) => express.raw({ type: () => true, limit: BOLAK + 1024 })(req, res, (e?: unknown) => (e ? r(e) : h())));
  if (!Buffer.isBuffer(req.body) || !req.body.length) throw new Refusal(400, "Video to'liq yuklanmadi. Qaytadan tanlang.");
  await tayyor;
  if (await queryOne("SELECT 1 FROM videolar WHERE fayl = $1", [kalit])) throw new Refusal(409, "Bu video saqlangan. Yangisini yuklang.");
  await query("INSERT INTO video_bolaklar (fayl, n, data) VALUES ($1, $2, $3) ON CONFLICT (fayl, n) DO UPDATE SET data = EXCLUDED.data", [kalit, n, req.body]);
  return { ok: true };
})(req, res, next));

router.post("/videolar", adminOnly(async (req) => {
  await tayyor;
  const v = oqi(req);
  if (v[3]) await faylTekshir(v[3] as string);
  const [r] = await query<{ id: number }>("INSERT INTO videolar (sarlavha, instagram, youtube, fayl, soniya, savol, variantlar, javob, rasm) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id", [...v, muqova(req)]);
  return r;
}));

router.put("/videolar/:id", adminOnly(async (req) => {
  await tayyor;
  const id = idsi(req), v = oqi(req);
  const eski = await queryOne<Video>("SELECT * FROM videolar WHERE id = $1", [id]);
  if (!eski) throw new Refusal(404, "Video topilmadi");
  if (v[3] && v[3] !== eski.fayl) await faylTekshir(v[3] as string);
  await inTransaction(async (db) => {
    await db("UPDATE videolar SET sarlavha=$2, instagram=$3, youtube=$4, fayl=$5, soniya=$6, savol=$7, variantlar=$8, javob=$9, rasm=CASE WHEN $5::text IS NULL THEN NULL ELSE COALESCE($10, rasm) END WHERE id=$1", [id, ...v, muqova(req)]);
    if (eski.fayl && eski.fayl !== v[3]) await db("DELETE FROM video_bolaklar WHERE fayl = $1", [eski.fayl]);
  });
  return { ok: true };
}));

router.put("/videolar/:id/korinish", adminOnly(async (req) => {
  await tayyor;
  const r = await query("UPDATE videolar SET korinadi = $2 WHERE id = $1 RETURNING id", [idsi(req), (req.body as { korinadi?: unknown }).korinadi === true]);
  if (!r.length) throw new Refusal(404, "Video topilmadi");
  return { ok: true };
}));

// Berilgan tangalar qaytarib olinmaydi: faqat videoning o'zi va fayli o'chadi
router.delete("/videolar/:id", adminOnly(async (req) => {
  await tayyor;
  await inTransaction(async (db) => {
    const [v] = await db<{ fayl: string | null }>("DELETE FROM videolar WHERE id = $1 RETURNING fayl", [idsi(req)]);
    if (!v) throw new Refusal(404, "Video topilmadi");
    if (v.fayl) await db("DELETE FROM video_bolaklar WHERE fayl = $1", [v.fayl]);
  });
  return { ok: true };
}));

void birinchiVideo();

export default router;
