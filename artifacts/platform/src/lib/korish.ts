// Bosh admin boshqa odamning sahifasini ko'rayotgan payt. O'zining tokeni chetda turadi va qaytganda joyiga qo'yiladi.
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { token } from "@/lib/view-school";

const TOKEN = "talim_auth_token", ADMIN = "talim_admin_qaytish";

/** Ko'rish tugaydigan vaqt (ms) yoki ko'rish rejimi emas: null */
export function korishGacha(): number | null {
  const t = token();
  return t._korish === true && typeof t._expiresAt === "number" ? t._expiresAt : null;
}
export const korishda = () => korishGacha() !== null;

/** Odamning o'z tokeni: birovning sahifasini ko'rayotgan admin uchun ham adminniki */
export function ozTokenim(): string | null {
  const xom = korishda() ? localStorage.getItem(ADMIN) : null;
  return xom ? (JSON.parse(xom) as { token: string }).token : localStorage.getItem(TOKEN);
}

export async function sahifasiniOch(kim: { id: string } | { oquvchi: string }): Promise<void> {
  try {
    const r = await api<{ token: string }>("/admin/nomidan", { method: "POST", body: JSON.stringify(kim) });
    localStorage.setItem(ADMIN, JSON.stringify({ token: localStorage.getItem(TOKEN), yol: window.location.pathname + window.location.search }));
    localStorage.setItem(TOKEN, r.token);
    window.location.assign(`${import.meta.env.BASE_URL}dashboard`);
  } catch (e) { toast({ variant: "destructive", title: "Sahifasi ochilmadi", description: (e as Error).message }); }
}

/** Admin o'z hisobiga va turgan sahifasiga qaytadi. Qaytadigan joy bo'lmasa false */
export function adminga(): boolean {
  const xom = localStorage.getItem(ADMIN);
  localStorage.removeItem(ADMIN);
  if (!xom || !korishda()) return false;
  const a = JSON.parse(xom) as { token: string; yol: string };
  localStorage.setItem(TOKEN, a.token);
  window.location.assign(a.yol);
  return true;
}
