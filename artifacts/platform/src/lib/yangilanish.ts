// Saytning yangi versiyasi chiqqanini bilish va unga o'tish.
import { useEffect, useSyncExternalStore } from "react";

declare const __VERSIYA__: string;

const TEKSHIRISH = 3 * 60_000;
const asos = import.meta.env.BASE_URL;

let yangi = false;
let band = 0;
const tinglovchilar = new Set<() => void>();
const xabar = () => tinglovchilar.forEach((f) => f());
const tingla = (f: () => void) => { tinglovchilar.add(f); return () => { tinglovchilar.delete(f); }; };
const topildi = () => { if (!yangi) { yangi = true; xabar(); } };

/** Yangi versiya bor va odam test topshirayotgan emas */
export const useYangiVersiya = () => useSyncExternalStore(tingla, () => yangi && band === 0);

/** Test yoki saqlanmagan ish ketayotganda yangilash oynasi kutib turadi, aks holda javoblar yo'qoladi */
export function useBandlik(aktiv: boolean) {
  useEffect(() => {
    if (!aktiv) return;
    band++; xabar();
    return () => { band--; xabar(); };
  }, [aktiv]);
}

async function tekshir() {
  if (yangi || !navigator.onLine) return;
  try {
    const r = await fetch(`${asos}version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok || !r.headers.get("content-type")?.includes("json")) return;
    const { versiya } = (await r.json()) as { versiya?: string };
    if (versiya && versiya !== __VERSIYA__) topildi();
  } catch { /* internet yo'q: keyingi safar */ }
}

/** Serverda yangi versiya bormi. Bo'lsa yangilash oynasi ham chiqadi */
export async function yangiVersiyami(): Promise<boolean> {
  await tekshir();
  return yangi;
}

/** Bir marta, ilova ochilganda chaqiriladi */
export function kuzatishniBoshla(): () => void {
  if (!import.meta.env.PROD) return () => {};
  const sw = navigator.serviceWorker as ServiceWorkerContainer | undefined;
  // Birinchi tashrifda Service Worker endi o'rnatiladi, bu yangilanish emas
  let oldin = !!sw?.controller;
  const almashdi = () => { if (oldin) topildi(); oldin = true; };
  sw?.addEventListener("controllerchange", almashdi);
  const ishchi = sw?.register(`${asos}sw.js`, { scope: asos }).catch(() => undefined);
  const hammasi = () => { void tekshir(); void ishchi?.then((r) => r?.update()).catch(() => {}); };
  const qaytdi = () => { if (document.visibilityState === "visible") hammasi(); };
  void tekshir();
  const taymer = window.setInterval(hammasi, TEKSHIRISH);
  document.addEventListener("visibilitychange", qaytdi);
  return () => { clearInterval(taymer); document.removeEventListener("visibilitychange", qaytdi); sw?.removeEventListener("controllerchange", almashdi); };
}

const kut = (ms: number) => new Promise<false>((r) => { setTimeout(() => r(false), ms); });

/** Yangi versiya fayllari tayyor bo'lishini kutadi va sahifani qayta ochadi */
export async function yangila(): Promise<void> {
  const sw = navigator.serviceWorker as ServiceWorkerContainer | undefined;
  if (sw?.controller) {
    const reg = await sw.getRegistration().catch(() => undefined);
    const almashdi = new Promise<true>((r) => { sw.addEventListener("controllerchange", () => r(true), { once: true }); });
    await Promise.race([reg?.update().catch(() => {}), kut(8000)]);
    const keladi = reg?.installing || reg?.waiting;
    if (keladi && !(await Promise.race([almashdi, kut(20_000)]))) {
      // Yangi fayllar o'rnashmadi: eski keshni chetlab, to'g'ridan-to'g'ri serverdan ochiladi
      await reg.unregister().catch(() => {});
    }
  }
  window.location.reload();
}
