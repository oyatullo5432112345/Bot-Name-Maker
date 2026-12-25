// Face ID dan o'tgach berilgan kalit: muddati tugaguncha hamma varaqaga yaraydi, qayta yuz so'ralmaydi.
import { api } from "@/lib/face";

export interface Ochqich { ochqich: string; gacha: number }
let joriy: (Ochqich & { token: string | null }) | null = null;
const token = () => localStorage.getItem("talim_auth_token");

export function ochqichSaqla(o: Ochqich) { joriy = { ...o, token: token() }; }
/** Boshqa odam kirgan bo'lsa yoki vaqti tugagan bo'lsa null */
export function ochqichOl(): Ochqich | null {
  if (joriy && (joriy.token !== token() || joriy.gacha - Date.now() < 5000)) joriy = null;
  return joriy;
}
export async function qulfliApi<T>(yol: string, init: RequestInit = {}): Promise<T> {
  try { return await api<T>(yol, { ...init, headers: { "X-Ochqich": ochqichOl()?.ochqich ?? "" } }); }
  catch (e) { if ((e as { status?: number }).status === 423) joriy = null; throw e; }
}
