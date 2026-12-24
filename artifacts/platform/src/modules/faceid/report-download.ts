// Kunlik davomat hisobotini fayl qilib yuklab olish (faqat rahbariyat).
import { API_BASE, authHeaders } from "@/lib/face";

export type ReportFile = "xlsx" | "doc" | "staff";
const FILES: Record<ReportFile, { path: string; name: (date: string) => string }> = {
  xlsx: { path: "oquvchi-davomat.xlsx", name: (d) => `oquvchilar_davomat_${d}.xlsx` },
  staff: { path: "oqituvchi-davomat.xlsx", name: (d) => `oqituvchilar_davomat_${d}.xlsx` },
  doc: { path: "archive", name: (d) => `davomat-${d}.doc` },
};

export async function downloadDayReport(date: string, file: ReportFile): Promise<void> {
  const res = await fetch(`${API_BASE}/faceid/${FILES[file].path}?date=${date}`, { headers: authHeaders() });
  if (!res.ok) throw new Error(`Xatolik (${res.status})`);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = FILES[file].name(date);
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
