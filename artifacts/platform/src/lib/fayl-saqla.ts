// Faylni saqlash. Telegram ichida brauzer yuklab ololmaydi, shuning uchun fayl odamning o'z Telegramiga boradi.
import { toast } from "@/hooks/use-toast";
import { API_BASE } from "@/lib/face";
import { ozTokenim } from "@/lib/korish";
import { telegramOynasi } from "@/lib/telegram-webapp";

export async function faylSaqla(fayl: Blob, nom: string): Promise<void> {
  const token = ozTokenim();
  if (telegramOynasi() && token) {
    try {
      const r = await fetch(`${API_BASE}/telegram/fayl?nom=${encodeURIComponent(nom)}`, {
        method: "POST", headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/octet-stream" }, body: fayl,
      });
      if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "Internetni tekshirib, qayta urining");
      toast({ title: "Telegramingizga yuborildi", description: "Bot bilan suhbatni oching" });
    } catch (e) { toast({ variant: "destructive", title: "Yuborilmadi", description: e instanceof TypeError ? "Internetni tekshirib, qayta urining" : (e as Error).message }); }
    return;
  }
  const url = URL.createObjectURL(fayl);
  const a = Object.assign(document.createElement("a"), { href: url, download: nom });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
export const csvBlob = (matn: string) => new Blob(["\uFEFF" + matn], { type: "text/csv;charset=utf-8" });
export const xlsxBlob = (baytlar: ArrayBuffer) => new Blob([baytlar], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
