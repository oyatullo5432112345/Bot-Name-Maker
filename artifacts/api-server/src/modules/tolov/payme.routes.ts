// Payme Merchant API: Payme serveri shu manzilga murojaat qiladi (JSON-RPC). Javob doim HTTP 200, xato ham ichida keladi.
// Summa tiyinda. Pul faqat PerformTransaction kelganda "to'landi" hisoblanadi.
import crypto from "node:crypto";
import express, { Router, type ErrorRequestHandler, type IRouter, type Request } from "express";
import { inTransaction, query, queryOne, type Db } from "../../lib/db.js";
import { logger } from "../../lib/logger.js";
import { keshniTozala, sozlama, tolandi, tolandiXabari } from "./hisob.js";
import { PAYME, tizimlar } from "./tizimlar.js";
import { tayyor } from "./schema.js";

const router: IRouter = Router();
const MUDDAT = 12 * 60 * 60_000; // ochilgan to'lov 12 soatda tugallanmasa, Payme qoidasi bo'yicha bekor
const BUYURTMA_MUDDATI = "24 hours"; // narx o'zgarsa ham eski havola uzoq yashamasin

const MATN: Record<number, [ru: string, uz: string, en: string]> = {
  [-31001]: ["Неверная сумма", "Summa noto'g'ri", "Incorrect amount"],
  [-31003]: ["Транзакция не найдена", "To'lov topilmadi", "Transaction not found"],
  [-31008]: ["Невозможно выполнить операцию", "Amalni bajarib bo'lmaydi", "Unable to perform operation"],
  [-31050]: ["Заказ не найден или уже закрыт", "Buyurtma topilmadi yoki yopilgan", "Order not found or closed"],
  [-31051]: ["Заказ уже оплачивается", "Bu buyurtma hozir to'lanmoqda", "Order is being paid"],
  [-32504]: ["Недостаточно привилегий", "Ruxsat yo'q", "Insufficient privileges"],
  [-32600]: ["Неверный запрос", "So'rov noto'g'ri", "Invalid request"],
  [-32601]: ["Метод не найден", "Metod topilmadi", "Method not found"],
  [-32700]: ["Ошибка чтения JSON", "JSON o'qilmadi", "Parse error"],
  [-32400]: ["Системная ошибка", "Tizim xatosi", "System error"],
};
class PaymeXato extends Error {
  constructor(public kod: number) { super(`Payme ${kod}`); }
}
const xato = (kod: number, id: unknown) => {
  const [ru, uz, en] = MATN[kod]!;
  return { error: { code: kod, message: { ru, uz, en }, ...(kod <= -31050 && kod >= -31099 ? { data: "order_id" } : {}) }, id: id ?? null };
};

interface T { id: string; buyurtma: number; summa: number; vaqt: number; ochildi: number; tolandi: number; bekor: number; holat: 1 | 2 | -1 | -2; sabab: number | null }
interface B { id: number; soni: number; summa: number; oy: number; ochiq: boolean }
type P = Record<string, unknown>;

const T_USTUN = "id, buyurtma, summa, vaqt, ochildi, tolandi, bekor, holat, sabab";
/** Buyurtma bor, ochiq va summa mos. Boshqa to'lov ketayotgan bo'lsa — band */
async function buyurtma(db: Db, p: P, qulf = false): Promise<B> {
  const id = (p["account"] as P | undefined)?.["order_id"];
  if (!(await sozlama()).ishlayapti || !/^\d{1,15}$/.test(String(id ?? ""))) throw new PaymeXato(-31050);
  const [b] = await db<B>(
    `SELECT id, soni, summa, oy, (holat = 'kutilmoqda' AND NOT sinov AND yaratildi > NOW() - INTERVAL '${BUYURTMA_MUDDATI}') AS ochiq FROM tolov_buyurtmalar WHERE id = $1 ${qulf ? "FOR UPDATE" : ""}`, [String(id)]);
  if (!b?.ochiq) throw new PaymeXato(-31050);
  if (p["amount"] !== b.summa * 100) throw new PaymeXato(-31001);
  const [band] = await db<T>("SELECT id FROM tolov_payme WHERE buyurtma = $1 AND holat IN (1, 2)", [b.id]);
  if (band) throw new PaymeXato(-31051);
  return b;
}
const top = async (db: Db, p: P): Promise<T> => {
  const [t] = await db<T>(`SELECT ${T_USTUN} FROM tolov_payme WHERE id = $1 FOR UPDATE`, [String(p["id"] ?? "")]);
  if (!t) throw new PaymeXato(-31003);
  return t;
};
const eskirgan = (t: T) => t.holat === 1 && Date.now() - t.vaqt > MUDDAT;
const eskirt = (db: Db, t: T) => db("UPDATE tolov_payme SET holat = -1, bekor = $2, sabab = 4 WHERE id = $1", [t.id, Date.now()]);

const METOD: Record<string, (p: P) => Promise<unknown>> = {
  async CheckPerformTransaction(p) {
    const b = await buyurtma(query, p);
    if (!PAYME.ikpu) return { allow: true };
    return { allow: true, detail: { receipt_type: 0, items: [{ title: `"Ta'lim" platformasi, ${b.oy} oy`, price: (b.summa / b.soni) * 100, count: b.soni, code: PAYME.ikpu, package_code: PAYME.qadoq, vat_percent: PAYME.qqs }] } };
  },
  async CreateTransaction(p) {
    const id = String(p["id"] ?? ""), vaqt = p["time"];
    if (!/^[\w-]{1,64}$/.test(id) || typeof vaqt !== "number") throw new PaymeXato(-32600);
    const t = await inTransaction(async (tx) => {
      const [eski] = await tx<T>(`SELECT ${T_USTUN} FROM tolov_payme WHERE id = $1 FOR UPDATE`, [id]);
      if (eski) {
        if (!eskirgan(eski)) return eski.holat === 1 ? eski : null;
        await eskirt(tx, eski);
        return null;
      }
      if (Date.now() - vaqt > MUDDAT) return null;
      const b = await buyurtma(tx, p, true);
      return (await tx<T>(`INSERT INTO tolov_payme (id, buyurtma, summa, vaqt, ochildi) VALUES ($1, $2, $3, $4, $5) RETURNING ${T_USTUN}`, [id, b.id, b.summa * 100, vaqt, Date.now()]))[0]!;
    });
    if (!t) throw new PaymeXato(-31008);
    return { create_time: t.ochildi, transaction: String(t.buyurtma), state: t.holat };
  },
  async PerformTransaction(p) {
    let yangi = false;
    const t = await inTransaction(async (tx) => {
      const t = await top(tx, p);
      if (t.holat === 2) return t;
      if (t.holat !== 1) return null;
      if (eskirgan(t)) { await eskirt(tx, t); return null; }
      yangi = await tolandi(tx, t.buyurtma, "payme");
      return (await tx<T>(`UPDATE tolov_payme SET holat = 2, tolandi = $2 WHERE id = $1 RETURNING ${T_USTUN}`, [t.id, Date.now()]))[0]!;
    });
    if (!t) throw new PaymeXato(-31008);
    if (yangi) { keshniTozala(); void tolandiXabari(t.buyurtma).catch((err) => logger.warn({ err }, "To'lov xabari ketmadi")); }
    return { transaction: String(t.buyurtma), perform_time: t.tolandi, state: 2 };
  },
  async CancelTransaction(p) {
    const t = await inTransaction(async (tx) => {
      const t = await top(tx, p);
      if (t.holat < 0) return t;
      // Pul qaytarilsa, shu buyurtma bergan muddat ham bekor bo'ladi
      if (t.holat === 2) await tx("UPDATE tolov_buyurtmalar SET holat = 'bekor', bekor = NOW() WHERE id = $1", [t.buyurtma]);
      return (await tx<T>(`UPDATE tolov_payme SET holat = $2, bekor = $3, sabab = $4 WHERE id = $1 RETURNING ${T_USTUN}`, [t.id, -t.holat, Date.now(), typeof p["reason"] === "number" ? p["reason"] : null]))[0]!;
    });
    keshniTozala();
    return { transaction: String(t.buyurtma), cancel_time: t.bekor, state: t.holat };
  },
  async CheckTransaction(p) {
    const t = await queryOne<T>(`SELECT ${T_USTUN} FROM tolov_payme WHERE id = $1`, [String(p["id"] ?? "")]);
    if (!t) throw new PaymeXato(-31003);
    return { create_time: t.ochildi, perform_time: t.tolandi, cancel_time: t.bekor, transaction: String(t.buyurtma), state: t.holat, reason: t.sabab };
  },
  async GetStatement(p) {
    const { from, to } = p;
    if (typeof from !== "number" || typeof to !== "number") throw new PaymeXato(-32600);
    const r = await query<T>(`SELECT ${T_USTUN} FROM tolov_payme WHERE vaqt BETWEEN $1 AND $2 ORDER BY vaqt`, [from, to]);
    return { transactions: r.map((t) => ({ id: t.id, time: t.vaqt, amount: t.summa, account: { order_id: String(t.buyurtma) }, create_time: t.ochildi, perform_time: t.tolandi, cancel_time: t.bekor, transaction: String(t.buyurtma), state: t.holat, reason: t.sabab })) };
  },
};

const xesh = (s: string) => crypto.createHash("sha256").update(s).digest();
function kalitTogri(req: Request): boolean {
  const kelgan = Buffer.from((req.headers.authorization ?? "").replace(/^Basic /i, ""), "base64").toString("utf8");
  return tizimlar().length > 0 && crypto.timingSafeEqual(xesh(kelgan), xesh(`Paycom:${PAYME.kalit}`));
}

router.post("/tolov/payme", express.json({ type: () => true, limit: "64kb" }), async (req, res): Promise<void> => {
  const b = (req.body ?? {}) as { id?: unknown; method?: unknown; params?: P };
  if (!kalitTogri(req)) { res.json(xato(-32504, b.id)); return; }
  const m = typeof b.method === "string" && Object.hasOwn(METOD, b.method) ? METOD[b.method] : undefined;
  if (!m) { res.json(xato(typeof b.method === "string" ? -32601 : -32600, b.id)); return; }
  try {
    await tayyor;
    res.json({ result: await m(b.params ?? {}), id: b.id ?? null });
  } catch (err) {
    if (!(err instanceof PaymeXato)) logger.error({ err, metod: b.method }, "Payme so'rovida xato");
    res.json(xato(err instanceof PaymeXato ? err.kod : -32400, b.id));
  }
});
const oqilmadi: ErrorRequestHandler = (_err, _req, res, _next) => { res.json(xato(-32700, null)); };
router.use("/tolov/payme", oqilmadi);

export default router;
