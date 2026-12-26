// Kunlik davomat hisobotini fayl qilib yuklab olish (faqat rahbariyat).
import { faylSaqla } from "@/lib/fayl-saqla";
import { API_BASE, authHeaders } from "@/lib/face";

export type ReportFile = "xlsx" | "doc" | "staff";
const FILES: Record<ReportFile, { path: string; name: (date: string) => string }> = {
  xlsx: { path: "oquvchi-davomat.xlsx", name: (d) => `oquvchilar_davomat_${d}.xlsx` },
  staff: { path: "oqituvchi-davomat.xlsx", name: (d) => `oqituvchilar_davomat_${d}.xlsx` },
  doc: { path: "archive", name: (d) => `davomat-${d}.doc` },
};

/** sinf berilsa, faqat shu sinf */
export async function downloadDayReport(date: string, file: ReportFile, sinf = ""): Promise<void> {
  const res = await fetch(`${API_BASE}/faceid/${FILES[file].path}?date=${date}${sinf ? `&sinf=${encodeURIComponent(sinf)}` : ""}`, { headers: authHeaders() });
  if (!res.ok) throw new Error(`Xatolik (${res.status})`);
  await faylSaqla(await res.blob(), FILES[file].name(sinf ? `${sinf}_${date}` : date));
}
