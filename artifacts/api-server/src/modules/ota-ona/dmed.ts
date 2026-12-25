// DMED kasallik varaqasi davomatga o'zi tushadi: ota-ona bir marta ruxsat beradi, server har 2 soatda yangi varaqani tekshiradi.
import { inTransaction, query, queryOne } from "../../lib/db.js";
import { ismKaliti } from "../../lib/ism.js";
import { logger } from "../../lib/logger.js";
import { notifyUser } from "../../lib/notify.js";
import { Refusal } from "../../lib/reply-error.js";
import { oquvchiTili, tilda } from "../../lib/til.js";
import { esc, sendToChat, uzDateStr } from "../../lib/tg-shared.js";
import { addDays } from "../faceid/clock.js";
import { DMED, arizaQulfi, avtoOlibTashla, oraliq, sababliQil, sinfRahbari, toza } from "./ariza.js";
import { arizaTayyor } from "./ariza-schema.js";
import { DMED_YOQILGAN, RuxsatTugadi, aloqaniSina, farzandgaOt, kirganOdam, koddan, muhrla, muhrniOch, ruxsatniQaytar, varaqalar, yangila, type Farzandi, type Tokenlar, type Varaqa } from "./dmed-ulanish.js";
import type { Bola } from "./kalit.js";
import { otaOnaTelegramlari } from "./telegram.js";

/** Necha kun orqaga va oldinga qaraladi; bitta varaqa eng ko'pi necha kun yoziladi */
const ORQAGA = 30, OLDINGA = 60, ENG_UZUN = 120;
const SABAB = "Kasal (DMED varaqasi)";

// migrations/053_dmed.sql bilan bir xil
const tayyor = query(`
CREATE TABLE IF NOT EXISTS dmed_ulanishlar (
  login       TEXT        PRIMARY KEY,
  bemor       TEXT        NOT NULL,
  token       TEXT        NOT NULL,
  ulandi      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  tekshirildi TIMESTAMPTZ,
  olindi      TIMESTAMPTZ,
  uzildi      TIMESTAMPTZ,
  xato        TEXT        NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS dmed_ulanishlar_navbat ON dmed_ulanishlar (tekshirildi) WHERE uzildi IS NULL;
`).catch((err) => logger.error({ err }, "DMED jadvalini yaratishda xato"));

export type DmedHolat = "yoq" | "ulangan" | "uzilgan";
/** null — ilova kaliti hali yo'q, bo'lim ko'rinmaydi */
export async function dmedHolati(login: string): Promise<DmedHolat | null> {
  if (!DMED_YOQILGAN) return null;
  await tayyor;
  const r = await queryOne<{ uzildi: boolean }>("SELECT uzildi IS NOT NULL AS uzildi FROM dmed_ulanishlar WHERE login = $1", [login]);
  return !r ? "yoq" : r.uzildi ? "uzilgan" : "ulangan";
}

/** Familya va ism mos: ota-ona boshqa farzandini tanlab yuborsa, uning kasalligi bu bolaga yozilmasin */
function shuBolami(b: Pick<Bola, "full_name">, f: Farzandi): boolean {
  const ism = ismKaliti(f.given_name ?? "")[0], familya = ismKaliti(f.family_name ?? "")[0], bizda = ismKaliti(b.full_name).slice(0, 2);
  return !!ism && !!familya && ism !== familya && bizda.includes(ism) && bizda.includes(familya);
}

async function bemorniTop(b: Bola, t: Tokenlar): Promise<{ t: Tokenlar; bemor: string }> {
  const bolasi = t.bolalar.filter((f) => shuBolami(b, f));
  const tanlangan = bolasi.find((f) => f.ref === t.tanlangan);
  if (tanlangan) return { t, bemor: tanlangan.ref };
  if (bolasi.length === 1) {
    const yangi = await farzandgaOt(t.refresh, bolasi[0]!.ref);
    if (yangi.tanlangan === bolasi[0]!.ref) return { t: yangi, bemor: yangi.tanlangan };
  }
  // 16 yoshdan katta o'quvchi o'z hisobi bilan kiradi
  if (t.ozi.length && shuBolami(b, await kirganOdam(t.access))) return { t, bemor: t.ozi[0]! };
  throw new Refusal(409, "DMED'da bu o'quvchi tanlanmadi");
}

export async function dmedUla(b: Bola, code: string, tasdiq: string): Promise<void> {
  await tayyor;
  const { t, bemor } = await bemorniTop(b, await koddan(code, tasdiq));
  if (!t.refresh) throw new Error("DMED yangilash kalitini bermadi");
  await query(
    `INSERT INTO dmed_ulanishlar (login, bemor, token) VALUES ($1, $2, $3)
     ON CONFLICT (login) DO UPDATE SET bemor = EXCLUDED.bemor, token = EXCLUDED.token, ulandi = NOW(), tekshirildi = NULL, uzildi = NULL, xato = ''`, [b.login, bemor, muhrla(t.refresh)]);
  await varaqalar(t.access, bemor).then((v) => yozib(b, v)).then(() => belgila(b.login), (err: Error) => belgila(b.login, err));
}

export async function dmedUz(login: string): Promise<void> {
  await tayyor;
  const r = await queryOne<{ token: string }>("DELETE FROM dmed_ulanishlar WHERE login = $1 RETURNING token", [login]);
  const refresh = r && muhrniOch<string>(r.token);
  if (refresh) await ruxsatniQaytar(refresh);
}

const belgila = (login: string, xato?: Error) => {
  if (xato) logger.warn({ err: xato }, "DMED varaqalarini olishda xato");
  return query("UPDATE dmed_ulanishlar SET tekshirildi = NOW(), xato = $2, olindi = CASE WHEN $2 = '' THEN NOW() ELSE olindi END WHERE login = $1", [login, xato?.message.slice(0, 200) ?? ""]);
};

/** Varaqalarni arizalar ro'yxatiga va davomatga yozadi. Uzaytirilsa kunlari yangilanadi, bekor qilinsa olib tashlanadi */
async function yozib(b: Bola, hammasi: Varaqa[]): Promise<void> {
  await arizaTayyor;
  const bugun = uzDateStr();
  const yangilar = await inTransaction(async (tx) => {
    await arizaQulfi(tx, b.login);
    const bizda = new Map((await tx<{ id: string; chek: string; boshi: string; oxiri: string }>(
      `SELECT id, chek, to_char(boshi, 'YYYY-MM-DD') AS boshi, to_char(oxiri, 'YYYY-MM-DD') AS oxiri FROM kelmaslik_arizalari
        WHERE login = $1 AND qaror_kim = $2 AND holat = 'tasdiqlandi'`, [b.login, DMED])).map((r) => [r.chek, r]));
    const amalda: { boshi: string; oxiri: string }[] = [], yangi: { boshi: string; oxiri: string }[] = [];
    let ozgardi = false;
    for (const v of hammasi) {
      const kalit = `dmed:${v.id}`, eski = bizda.get(kalit);
      if (v.bekor) {
        if (!eski) continue;
        await tx("UPDATE kelmaslik_arizalari SET holat = 'bekor' WHERE id = $1", [eski.id]);
        await avtoOlibTashla(tx, b.login, eski.boshi, eski.oxiri, DMED);
        ozgardi = true;
        continue;
      }
      const { boshi } = v;
      let oxiri = v.oxiri ?? (bugun > boshi ? bugun : boshi); // hali yopilmagan varaqa: bugungacha
      if (oxiri < boshi || oxiri < addDays(bugun, -ORQAGA) || boshi > addDays(bugun, OLDINGA)) continue;
      if (oxiri > addDays(boshi, ENG_UZUN - 1)) oxiri = addDays(boshi, ENG_UZUN - 1);
      amalda.push({ boshi, oxiri });
      if (eski?.boshi === boshi && eski.oxiri === oxiri) continue;
      ozgardi = true;
      if (eski) {
        await avtoOlibTashla(tx, b.login, eski.boshi, eski.oxiri, DMED);
        await tx("UPDATE kelmaslik_arizalari SET boshi = $2::date, oxiri = $3::date WHERE id = $1", [eski.id, boshi, oxiri]);
        continue;
      }
      await tx(
        `INSERT INTO kelmaslik_arizalari (login, maktab_id, boshi, oxiri, sabab, tur, chek, holat, qaror_kim, qaror_vaqti)
         VALUES ($1, $2, $3::date, $4::date, $5, 'kasal', $6, 'tasdiqlandi', $7, NOW())`, [b.login, b.maktab_id, boshi, oxiri, SABAB, kalit, DMED]);
      // Ota-ona shu kunlarga kasallik arizasini ham yuborgan bo'lsa, endi uni hech kim ko'rib chiqishi shart emas
      await tx("UPDATE kelmaslik_arizalari SET holat = 'tasdiqlandi', qaror_kim = 'DMED varaqasi', qaror_vaqti = NOW() WHERE login = $1 AND holat = 'kutilmoqda' AND tur = 'kasal' AND boshi >= $2::date AND oxiri <= $3::date", [b.login, boshi, oxiri]);
      yangi.push({ boshi, oxiri });
    }
    // Ikki varaqa kunlari ustma-ust tushsa, birining bekor qilinishi ikkinchisini o'chirmasin
    if (ozgardi) for (const v of amalda) await sababliQil(tx, { login: b.login, maktab_id: b.maktab_id, sabab: SABAB, ...v }, DMED);
    return yangi;
  });
  if (!yangilar.length) return;
  const rahbar = await sinfRahbari(b);
  for (const v of yangilar) void notifyUser(rahbar?.telegram_id, `🩺 DMED'da kasallik varaqasi ochildi: ${toza(b.full_name)}, ${b.class_name}, ${oraliq(v.boshi, v.oxiri)}.\nDavomatda o'zi sababli bo'ladi.`).catch((err) => logger.warn({ err }, "DMED haqida xabar ketmadi"));
}

/** Ruxsat tugadi: ota-onaga bir marta aytiladi */
async function uzildi(b: Bola): Promise<void> {
  await query("UPDATE dmed_ulanishlar SET uzildi = NOW(), tekshirildi = NOW(), token = '' WHERE login = $1", [b.login]);
  const { telegramlar } = await otaOnaTelegramlari(b.login);
  if (!telegramlar.length) return;
  const L = tilda(await oquvchiTili(b.login)), ism = esc(b.full_name);
  for (const id of telegramlar) await sendToChat(id, L(`🩺 ${ism}: DMED ruxsati tugadi. Kasallik varaqasi o'zi kelishi uchun ota-ona sahifasida DMED'ni qayta ulang.`, `🩺 ${ism}: доступ к DMED закончился. Чтобы больничный приходил сам, подключите DMED заново на странице родителя.`));
}

let ishlayapti = false;
export async function dmedSinxron(): Promise<void> {
  if (!DMED_YOQILGAN || ishlayapti) return;
  ishlayapti = true;
  try {
    await tayyor;
    for (let ketma = 0, n = 0; ketma < 3 && n < 1000; n++) {
      // Navbatdagisini band qilib oladi: yangi versiya chiqayotganda ikki server bir tokenni ishlatmasin
      const b = await queryOne<Bola & { bemor: string; token: string }>(
        `UPDATE dmed_ulanishlar d SET tekshirildi = NOW() FROM users u
          WHERE u.login = d.login AND d.login = (SELECT x.login FROM dmed_ulanishlar x JOIN users y ON y.login = x.login AND COALESCE(y.class_name, '') <> ''
                 WHERE x.uzildi IS NULL AND (x.tekshirildi IS NULL OR x.tekshirildi < NOW() - INTERVAL '2 hours') ORDER BY x.tekshirildi NULLS FIRST LIMIT 1 FOR UPDATE OF x SKIP LOCKED)
          RETURNING u.login, u.full_name, u.class_name, u.maktab_id, '' AS maktab, d.bemor, d.token`);
      if (!b) break;
      try {
        const refresh = muhrniOch<string>(b.token);
        if (!refresh) throw new RuxsatTugadi("DMED kaliti ochilmadi");
        const t = await yangila(refresh);
        if (t.refresh) await query("UPDATE dmed_ulanishlar SET token = $2 WHERE login = $1 AND token = $3", [b.login, muhrla(t.refresh), b.token]);
        await yozib(b, await varaqalar(t.access, b.bemor));
        await belgila(b.login);
        ketma = 0;
      } catch (err) {
        if (err instanceof RuxsatTugadi) await uzildi(b);
        else { ketma++; await belgila(b.login, err as Error); }
      }
    }
  } catch (err) { logger.error({ err }, "DMED tekshiruvida xato"); }
  finally { ishlayapti = false; }
}

export function dmedBoshla(): void {
  if (process.env["NODE_ENV"] === "production") void aloqaniSina();
  if (!DMED_YOQILGAN) return;
  setTimeout(() => void dmedSinxron(), 60_000).unref();
  setInterval(() => void dmedSinxron(), 10 * 60_000).unref();
}
