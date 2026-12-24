// Kunlik davomat hisobotini fayl qilib yuklab olish (faqat rahbariyat).
import { API_BASE, authHeaders } from "@/lib/face";

export async function downloadDayReport(date: string, format: "xlsx" | "doc"): Promise<void> {
  const endpoint = format === "xlsx" ? "faceid/archive.xlsx" : "faceid/archive";
  const res = await fetch(`${API_BASE}/${endpoint}?date=${date}`, { headers: authHeaders() });
  if (!res.ok) throw new Error(`Xatolik (${res.status})`);
  const url = URL.createObjectURL(await res.blob());
  const a = document.createElement("a");
  a.href = url;
  a.download = `davomat-${date}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
