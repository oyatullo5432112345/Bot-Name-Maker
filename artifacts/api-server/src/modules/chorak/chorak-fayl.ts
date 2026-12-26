import * as XLSX from "xlsx";
import { dotDate } from "../faceid/clock.js";

export interface ChorakQator { ism: string; fanlar: Record<string, number>; ortacha: number | null; keldi: number; kech: number; sababli: number; sababsiz: number; soat: number; tavsiya?: Record<string, number>; /** eMaktab jurnalidagi qoldirilgan darslar */ jurnal?: { sababsiz: number; sababli: number; kech: number; boshqa: number } }
export interface ChorakHisobot { maktab: string; sinf: string; from: string; to: string; fanlar: string[]; baholar_soni: number; oquvchilar: ChorakQator[]; /** 100 ballik sinfda: qaysi chorak */ mezon?: number }

/** Birinchi varaq baholar, ikkinchisi davomat */
export function chorakXlsx(h: ChorakHisobot): Buffer {
  const wb = XLSX.utils.book_new();
  const varaq = (nom: string, ustunlar: string[], qatorlar: (string | number | null)[][]) => {
    const ws = XLSX.utils.aoa_to_sheet([[`${h.maktab}, ${h.sinf} sinf`], [`${nom}: ${dotDate(h.from)} – ${dotDate(h.to)}`], [], ["#", "F.I.O", ...ustunlar], ...qatorlar.map((q, i) => [i + 1, ...q])]);
    ws["!cols"] = [{ wch: 4 }, { wch: 38 }, ...ustunlar.map((u) => ({ wch: Math.max(9, u.length + 2) }))];
    XLSX.utils.book_append_sheet(wb, ws, nom);
  };
  varaq(h.mezon ? "Ballar (100)" : "Baholar", [...h.fanlar, ...(h.mezon ? [] : ["O'rtacha"])], h.oquvchilar.map((q) => [q.ism, ...h.fanlar.map((f) => q.fanlar[f] ?? null), ...(h.mezon ? [] : [q.ortacha])]));
  if (h.mezon) varaq("Chorak bahosi", [...h.fanlar, "O'rtacha"], h.oquvchilar.map((q) => [q.ism, ...h.fanlar.map((f) => q.tavsiya?.[f] ?? null), q.ortacha]));
  varaq("Davomat", ["Kelgan kun", "Shundan kech", "Sababli kelmagan", "Sababsiz kelmagan", "Sababsiz soat"],
    h.oquvchilar.map((q) => [q.ism, q.keldi, q.kech, q.sababli, q.sababsiz, q.soat]));
  if (h.oquvchilar.some((q) => q.jurnal)) varaq("eMaktab davomati", ["Sababsiz dars", "Sababli dars", "Kechikkan dars", "Boshqa belgi"], h.oquvchilar.map((q) => [q.ism, q.jurnal?.sababsiz ?? null, q.jurnal?.sababli ?? null, q.jurnal?.kech ?? null, q.jurnal?.boshqa ?? null]));
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Uint8Array);
}
