// Sinf guruhlariga qiziqtiradigan tayyor xabarlarni saytdan yuborish. Matnlar va kim qaysi guruhga yubora olishi botdagi bilan bir xil.
import { Router, type IRouter, type Request } from "express";
import { bellashuvXabari, kunSavoli, sinfHolatlari, sinfTaklifYubor } from "../../bot/sinf-taklif.js";
import { KUNDALIK_MAKTABLARI, taklifFayli, taklifMatni, taklifYubor, type SinfDarslari } from "../../bot/taklif.js";
import { classesFor, whoByLogin } from "../../bot/who.js";
import { query } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { Refusal, replyError } from "../../lib/reply-error.js";
import { tilTayyor, type Til } from "../../lib/til.js";
import { sleep, tgApi, uzDateStr } from "../../lib/tg-shared.js";
import { chorakOf } from "../mezon/hisob.js";
import { getAuthUser, requireRole, schoolOf } from "../auth/session.js";
import { ANNOUNCEMENT_MANAGERS as MANAGERS } from "./audience.js";

const router: IRouter = Router();
const guard = requireRole(...MANAGERS, "teacher", "sinf_rahbari", "boshlangich_oqituvchi");

const KUNDALIK = ["kundalik", "qoldirgan"]; // Kundalik.com tahlili: faqat baholari yuklangan maktablarga
const TURLAR = ["kundalik", "qoldirgan", "bellashuv", "savol", "tanga", "sertifikat", "oquvchi", "ustoz"] as const;
type Tur = (typeof TURLAR)[number];
interface Guruh { chat_id: string; sinf_id: string | null; sinf: string; maktab_id: number | null; maktab: string; til: Til }

/** Shu odam yubora oladigan guruhlar: rahbariyatga maktabining hammasi, ustozga o'z sinflariniki, ko'rish rejimidagi adminga shu maktabniki */
async function guruhlar(req: Request, purpose: "class" | "teachers"): Promise<Guruh[]> {
  const u = getAuthUser(req.headers.authorization)!;
  const rahbar = MANAGERS.includes(String(u["role"]));
  if (!rahbar && purpose === "teachers") return [];
  const who = rahbar ? null : await whoByLogin(String(u["login"]));
  const sinflar = rahbar ? null : who ? (await classesFor(who)).map((c) => c.id) : [];
  await tilTayyor;
  const rows = await query<Guruh>(
    `SELECT t.chat_id::text AS chat_id, c.id::text AS sinf_id, COALESCE(c.name, '') AS sinf, COALESCE(c.maktab_id, t.maktab_id) AS maktab_id, COALESCE(m.nom, '') AS maktab, COALESCE(c.til, 'uz') AS til
       FROM tg_chats t LEFT JOIN classes c ON c.id = t.class_id LEFT JOIN maktablar m ON m.id = COALESCE(c.maktab_id, t.maktab_id)
      WHERE t.purpose = $1 AND ($1 <> 'class' OR c.id IS NOT NULL)
        AND ($2::int IS NULL OR COALESCE(c.maktab_id, t.maktab_id) = $2) AND ($3::text[] IS NULL OR c.id::text = ANY($3))`,
    [purpose, schoolOf(u), sinflar]);
  return rows.sort((a, b) => a.maktab.localeCompare(b.maktab, "uz", { numeric: true }) || a.sinf.localeCompare(b.sinf, "uz", { numeric: true }));
}

/** So'rovdagi xabar turi va guruhlar. `sinf` berilsa faqat o'sha sinfniki */
async function tanlov(req: Request, src: Record<string, unknown>): Promise<{ tur: Tur; chatlar: Guruh[] }> {
  const tur = TURLAR.find((t) => t === src["tur"]);
  if (!tur) throw new Refusal(400, "Xabar turi noto'g'ri");
  const hammasi = (await guruhlar(req, tur === "ustoz" ? "teachers" : "class")).filter((g) => !KUNDALIK.includes(tur) || KUNDALIK_MAKTABLARI.includes(Number(g.maktab_id)));
  const chatlar = src["sinf"] && tur !== "ustoz" ? hammasi.filter((g) => g.sinf_id === String(src["sinf"])) : hammasi;
  if (!chatlar.length) throw new Refusal(404, tur === "ustoz" ? "Ustozlar guruhi hali ulanmagan" : "Botga ulangan sinf guruhi topilmadi");
  return { tur, chatlar };
}

/** Har sinf shu o'quv yilining 1 va 2-choragida jami nechta dars qoldirgani (kechikish kirmaydi) */
async function sinfDarslari(chatlar: Guruh[]): Promise<Map<string, SinfDarslari>> {
  const rows = await query<{ id: string; sinf: string; soat: number }>(
    `SELECT c.id::text AS id, c.name AS sinf, COALESCE(SUM(k.sababsiz + k.sababli + k.boshqa), 0)::int AS soat
       FROM classes c LEFT JOIN users u ON u.maktab_id = c.maktab_id AND u.class_name = c.name LEFT JOIN mezon_chorak k ON k.login = u.login AND k.yil = $2 AND k.chorak IN (1, 2)
      WHERE c.id::text = ANY($1) GROUP BY c.id, c.name`, [chatlar.map((c) => c.sinf_id!), chorakOf(uzDateStr()).yil]);
  return new Map(rows.map(({ id, ...r }) => [id, r]));
}

// GET /announcements/tayyor: qaysi guruhlarga yuborish mumkin
router.get("/announcements/tayyor", guard, async (req, res): Promise<void> => {
  try {
    const [sinflar, ustozlar] = await Promise.all([guruhlar(req, "class"), guruhlar(req, "teachers")]);
    const bor = new Map<string, { id: string; nom: string; maktab: string; guruh: number; kundalik: boolean }>();
    for (const g of sinflar) {
      const s = bor.get(g.sinf_id!);
      if (s) s.guruh++; else bor.set(g.sinf_id!, { id: g.sinf_id!, nom: g.sinf, maktab: g.maktab, guruh: 1, kundalik: KUNDALIK_MAKTABLARI.includes(Number(g.maktab_id)) });
    }
    res.json({ sinflar: [...bor.values()], ustozlar: ustozlar.length });
  } catch (err) { replyError(res, err); }
});

// GET /announcements/tayyor/namuna?tur=&sinf= : guruhga boradigan xabarning o'zi
router.get("/announcements/tayyor/namuna", guard, async (req, res): Promise<void> => {
  try {
    const { tur, chatlar } = await tanlov(req, req.query);
    if (tur !== "bellashuv" && tur !== "savol") {
      const rus = chatlar.every((c) => c.til === "ru") && tur !== "ustoz";
      const s = tur === "qoldirgan" ? [...(await sinfDarslari(chatlar)).values()].sort((a, b) => b.soat - a.soat)[0] : undefined;
      res.json({ sinf: s?.sinf, matn: rus ? `${taklifMatni(tur, undefined, "ru", s)}\n\n➖➖➖\n\n${taklifMatni(tur, undefined, "uz", s)}` : taklifMatni(tur, undefined, "uz", s), fayl: tur });
      return;
    }
    const holat = [...(await sinfHolatlari(chatlar.map((c) => c.sinf_id!))).values()].sort((a, b) => b.kirgan - a.kirgan)[0]!;
    if (tur === "bellashuv") { res.json({ sinf: holat.nom, matn: bellashuvXabari(holat) }); return; }
    const q = kunSavoli(holat.nom);
    res.json({ sinf: holat.nom, savol: { matn: q.savol, variantlar: q.variantlar, togri: q.togri } });
  } catch (err) { replyError(res, err); }
});

// Namunadagi rasm va videolar. Bular guruhlarga ochiq tarqatiladi, maxfiy emas: <img> va <video> token yubora olmaydi
router.get("/announcements/tayyor/fayl/:tur", (req, res): void => {
  const tur = (["tanga", "sertifikat", "oquvchi", "ustoz", "kundalik", "qoldirgan"] as const).find((t) => t === req.params["tur"]);
  if (!tur) { res.status(404).json({ error: "Topilmadi" }); return; }
  res.sendFile(taklifFayli(tur), { maxAge: "1h" });
});

const TAKROR_MS = 10 * 60_000;
const yuborilgan = new Map<string, number>(); // "chat:tur" → vaqti. Tugma ikki marta bosilsa guruhga ikkinchi nusxa ketmaydi

// POST /announcements/tayyor { tur, sinf? }
router.post("/announcements/tayyor", guard, async (req, res): Promise<void> => {
  try {
    if (!tgApi) throw new Refusal(503, "Telegram bot sozlanmagan");
    const api = tgApi;
    const { tur, chatlar } = await tanlov(req, (req.body ?? {}) as Record<string, unknown>);
    const bot = (await api.getMe().catch(() => { throw new Refusal(502, "Telegram javob bermadi. Birozdan keyin qayta bosing."); })).username;
    const holatlar = tur === "bellashuv" || tur === "savol" ? await sinfHolatlari(chatlar.map((c) => c.sinf_id!)) : null;
    const darslar = tur === "qoldirgan" ? await sinfDarslari(chatlar) : null;
    const hozir = Date.now();
    for (const [k, v] of yuborilgan) if (hozir - v > TAKROR_MS) yuborilgan.delete(k);
    // Navbat birdan band qilinadi: parallel ikkinchi so'rov shu guruhlarni o'tkazib yuboradi
    const navbat = chatlar.filter((c) => !yuborilgan.has(`${c.chat_id}:${tur}`));
    if (!navbat.length) throw new Refusal(409, "Bu xabar hozirgina yuborilgan. 10 daqiqadan keyin qayta yuborish mumkin.");
    for (const c of navbat) yuborilgan.set(`${c.chat_id}:${tur}`, hozir);
    let ketdi = 0;
    const ketmadi: string[] = [];
    for (const c of navbat) {
      try {
        if (tur === "bellashuv" || tur === "savol") await sinfTaklifYubor(api, Number(c.chat_id), tur, holatlar!.get(c.sinf_id!)!, bot);
        else await taklifYubor(api, Number(c.chat_id), tur, bot, c.til, darslar?.get(c.sinf_id!));
        ketdi++;
      } catch (err) {
        yuborilgan.delete(`${c.chat_id}:${tur}`);
        ketmadi.push(c.sinf || "Ustozlar guruhi");
        logger.warn({ err, chat: c.chat_id, tur }, "Tayyor xabar guruhga yuborilmadi");
      }
      await sleep(60);
    }
    if (!ketdi) throw new Refusal(502, "Telegram xabarni qabul qilmadi. Bot guruhda turganini tekshiring.");
    res.json({ ketdi, jami: navbat.length, ketmadi });
  } catch (err) { replyError(res, err); }
});

export default router;
