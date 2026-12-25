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

/** Yangi versiyaning Service Worker saqlaydigan fayllari: kesh kaliti ko'rinishida */
async function yangiFayllar(): Promise<string[]> {
  const matn = await (await fetch(`${asos}sw.js?t=${Date.now()}`, { cache: "no-store" })).text();
  return [...matn.matchAll(/"?url"?:\s*"([^"]+)",\s*"?revision"?:\s*(?:null|"([^"]*)")/g)].map(([, url, rev]) => {
    const u = new URL(url!, new URL(asos, location.origin));
    if (rev) u.searchParams.set("__WB_REVISION__", rev);
    return u.href;
  });
}

/** Shu fayllarning necha foizi telefonga tushgani */
async function tushgani(fayllar: string[]): Promise<number> {
  const nom = (await caches.keys()).find((k) => k.includes("precache"));
  if (!nom || !fayllar.length) return 0;
  const bor = new Set((await (await caches.open(nom)).keys()).map((r) => r.url));
  return (fayllar.filter((f) => bor.has(f)).length / fayllar.length) * 100;
}

/** Service Worker yo'q bo'lsa: yangi sahifaning asosiy fayllarini oldindan yuklaydi */
async function oldindanYukla(foiz: (n: number) => void) {
  const html = await (await fetch(asos, { cache: "reload" })).text();
  const fayllar = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) => m[1]!);
  let n = 0;
  await Promise.all(fayllar.map(async (f) => { await fetch(f).then((r) => r.blob()).catch(() => {}); foiz((++n / fayllar.length) * 100); }));
}

const TOLISH = 1500; // 0 dan 100 gacha kamida shuncha: foiz sakramay, ko'zga ko'rinib to'ladi

/** Yangi versiya fayllari tayyor bo'lishini kutadi va sahifani qayta ochadi. onFoiz: yuklanish foizi, 0–100 */
export async function yangila(onFoiz?: (foiz: number) => void): Promise<void> {
  const sw = navigator.serviceWorker as ServiceWorkerContainer | undefined;
  let maqsad = 0, tayyor = false;
  // Hammasi joylashmaguncha 99 da turadi
  const yetdi = (n: number) => { maqsad = Math.max(maqsad, Math.min(99, n)); };
  const korsatildi = onFoiz && new Promise<void>((tugadi) => {
    let hozir = 0, oxirgi = performance.now();
    const t = setInterval(() => {
      const v = performance.now();
      hozir = Math.min(tayyor ? 100 : maqsad, hozir + ((v - oxirgi) / TOLISH) * 100);
      oxirgi = v;
      onFoiz(Math.floor(hozir));
      if (hozir >= 100) { clearInterval(t); setTimeout(tugadi, 250); }
    }, 40);
  });

  if (sw?.controller) {
    let sana = !!onFoiz;
    if (sana) void (async () => {
      const fayllar = await yangiFayllar();
      while (sana) { yetdi(await tushgani(fayllar)); await kut(150); }
    })().catch(() => {});
    const reg = await sw.getRegistration().catch(() => undefined);
    const almashdi = new Promise<true>((r) => { sw.addEventListener("controllerchange", () => r(true), { once: true }); });
    await Promise.race([reg?.update().catch(() => {}), kut(8000)]);
    const keladi = reg?.installing || reg?.waiting;
    if (keladi && !(await Promise.race([almashdi, kut(20_000)]))) {
      // Yangi fayllar o'rnashmadi: eski keshni chetlab, to'g'ridan-to'g'ri serverdan ochiladi
      await reg.unregister().catch(() => {});
    }
    sana = false;
  } else if (onFoiz) {
    await Promise.race([oldindanYukla(yetdi).catch(() => {}), kut(20_000)]);
  }
  tayyor = true;
  await korsatildi;
  window.location.reload();
}
