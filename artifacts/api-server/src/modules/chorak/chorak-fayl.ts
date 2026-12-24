import * as XLSX from "xlsx";
import { dotDate } from "../faceid/clock.js";

export interface ChorakQator { ism: string; fanlar: Record<string, number>; ortacha: number | null; keldi: number; kech: number; sababli: number; sababsiz: number; soat: number }
export interface ChorakHisobot { maktab: string; sinf: string; from: string; to: string; fanlar: string[]; baholar_soni: number; oquvchilar: ChorakQator[] }

/** Birinchi varaq baholar, ikkinchisi davomat */
export function chorakXlsx(h: ChorakHisobot): Buffer {
  const wb = XLSX.utils.book_new();
  const varaq = (nom: string, ustunlar: string[], qatorlar: (string | number | null)[][]) => {
    const ws = XLSX.utils.aoa_to_sheet([[`${h.maktab}, ${h.sinf} sinf`], [`${nom}: ${dotDate(h.from)} – ${dotDate(h.to)}`], [], ["#", "F.I.O", ...ustunlar], ...qatorlar.map((q, i) => [i + 1, ...q])]);
    ws["!cols"] = [{ wch: 4 }, { wch: 38 }, ...ustunlar.map((u) => ({ wch: Math.max(9, u.length + 2) }))];
    XLSX.utils.book_append_sheet(wb, ws, nom);
  };
  varaq("Baholar", [...h.fanlar, "O'rtacha"], h.oquvchilar.map((q) => [q.ism, ...h.fanlar.map((f) => q.fanlar[f] ?? null), q.ortacha]));
  varaq("Davomat", ["Kelgan kun", "Shundan kech", "Sababli kelmagan", "Sababsiz kelmagan", "Sababsiz soat"],
    h.oquvchilar.map((q) => [q.ism, q.keldi, q.kech, q.sababli, q.sababsiz, q.soat]));
  return Buffer.from(XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Uint8Array);
}
