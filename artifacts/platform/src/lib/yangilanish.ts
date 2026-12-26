// Saytning yangi versiyasi chiqqanini bilish va unga o'tish. Sahifani public/sw.js doim serverdan oladi,
// shuning uchun sayt qayta ochilsa bas. Bu yer ochiq turgan va xotiradan ochilgan eski sahifalarga qaraydi.
import { useEffect, useSyncExternalStore } from "react";

const TEKSHIRISH = 3 * 60_000;
const OCHILISH = 15_000; // shu orada odam hali hech narsa bosmagan bo'lsa, so'ramay yangilanadi
const SAHIFA = "talim-sahifa"; // public/sw.js dagi kesh
const URINISH = "talim_yangilash";
const asos = import.meta.env.BASE_URL;
const versiyam = (html: Document = document) => html.querySelector<HTMLMetaElement>('meta[name="versiya"]')?.content ?? "";

let yangi = ""; // serverdagi yangi versiya
let band = 0;
let jimgacha = 0; // shu vaqtgacha so'ramay yangilash mumkin
const tinglovchilar = new Set<() => void>();
const xabar = () => tinglovchilar.forEach((f) => f());
const tingla = (f: () => void) => { tinglovchilar.add(f); return () => { tinglovchilar.delete(f); }; };

/** Yangi versiya bor va odam test topshirayotgan emas */
export const useYangiVersiya = () => useSyncExternalStore(tingla, () => yangi !== "" && band === 0);

/** Test topshirilyapti yoki saqlanmagan ish bor */
export const bandmi = () => band > 0;

/** Test yoki saqlanmagan ish ketayotganda yangilash oynasi kutib turadi, aks holda javoblar yo'qoladi */
export function useBandlik(aktiv: boolean) {
  useEffect(() => {
    if (!aktiv) return;
    band++; xabar();
    return () => { band--; xabar(); };
  }, [aktiv]);
}

/** Shu versiyaga o'tishga oldin necha marta urinilgan. 10 daqiqadan eskisi hisobga olinmaydi */
function urinishlar(v: string): number {
  try {
    const u = JSON.parse(localStorage.getItem(URINISH) ?? "null") as { v: string; n: number; at: number } | null;
    return u && u.v === v && Date.now() - u.at < 10 * 60_000 ? u.n : 0;
  } catch { return 0; }
}
function urinishYoz(v: string, n: number) {
  try { localStorage.setItem(URINISH, JSON.stringify({ v, n, at: Date.now() })); } catch { /* xotira yopiq */ }
}

async function tekshir() {
  if (yangi || !navigator.onLine) return;
  try {
    const r = await fetch(`${asos}version.json?t=${Date.now()}`, { cache: "no-store" });
    if (!r.ok || !r.headers.get("content-type")?.includes("json")) return;
    const { versiya } = (await r.json()) as { versiya?: string };
    if (!versiya || versiya === versiyam() || yangi) return;
    // Endi ochilgan sahifa: odam ish boshlamasdan o'zi yangilanadi. Bir marta, aks holda sahifa aylanib qoladi
    if (Date.now() < jimgacha && band === 0 && urinishlar(versiya) === 0) { yangi = versiya; await yangila(); return; }
    yangi = versiya;
    xabar();
  } catch { /* internet yo'q: keyingi safar */ }
}

/** Serverda yangi versiya bormi. Bo'lsa yangilash oynasi ham chiqadi */
export async function yangiVersiyami(): Promise<boolean> {
  await tekshir();
  return yangi !== "";
}

/** Bir marta, ilova ochilganda chaqiriladi */
export function kuzatishniBoshla(): () => void {
  if (!import.meta.env.PROD) return () => {};
  const sw = navigator.serviceWorker as ServiceWorkerContainer | undefined;
  void sw?.register(`${asos}sw.js`, { scope: asos, updateViaCache: "none" }).catch(() => {});
  jimgacha = Date.now() + OCHILISH;
  const tegdi = () => { jimgacha = 0; };
  const qaytdi = () => { if (document.visibilityState === "visible") void tekshir(); };
  const hodisalar = ["pointerdown", "keydown"] as const;
  hodisalar.forEach((h) => addEventListener(h, tegdi, { once: true, capture: true }));
  void tekshir();
  const taymer = window.setInterval(() => void tekshir(), TEKSHIRISH);
  document.addEventListener("visibilitychange", qaytdi);
  addEventListener("online", qaytdi);
  addEventListener("pageshow", qaytdi); // telefon orqaga qaytganda sahifani xotiradan ochadi
  return () => {
    clearInterval(taymer);
    hodisalar.forEach((h) => removeEventListener(h, tegdi, { capture: true }));
    document.removeEventListener("visibilitychange", qaytdi);
    removeEventListener("online", qaytdi);
    removeEventListener("pageshow", qaytdi);
  };
}

const kut = (ms: number) => new Promise<void>((r) => { setTimeout(r, ms); });

/** Yangi sahifani va asosiy fayllarini serverdan oladi, sahifani xotiradagi eskisining o'rniga qo'yadi */
async function yukla(foiz: (n: number) => void): Promise<void> {
  const r = await fetch(`${asos}?t=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) return;
  const html = await r.text();
  if (versiyam(new DOMParser().parseFromString(html, "text/html")) === versiyam()) return; // server hali eskisini beryapti
  const fayllar = [...html.matchAll(/(?:src|href)="([^"]+\.(?:js|css))"/g)].map((m) => m[1]!);
  let n = 0;
  await Promise.all(fayllar.map(async (f) => { await (await fetch(f)).blob(); foiz((++n / fayllar.length) * 100); }));
  if ("caches" in window) await (await caches.open(SAHIFA)).put(asos, new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8" } }));
}

/** Birinchi urinish yordam bermagan: saqlangan sahifa ham, Service Worker ham olib tashlanadi. Sahifa serverdan ochiladi */
async function tozala(): Promise<void> {
  const regs = (await navigator.serviceWorker?.getRegistrations()) ?? [];
  await Promise.all(regs.map((r) => r.unregister()));
  if ("caches" in window) await Promise.all((await caches.keys()).filter((k) => k !== "faceid-models").map((k) => caches.delete(k)));
}

const TOLISH = 1500; // 0 dan 100 gacha kamida shuncha: foiz sakramay, ko'zga ko'rinib to'ladi

/** Yangi versiyani yuklaydi va sahifani qayta ochadi. onFoiz: yuklanish foizi, 0–100 */
export async function yangila(onFoiz?: (foiz: number) => void): Promise<void> {
  let maqsad = 0, tayyor = false;
  // Hammasi yuklanmaguncha 99 da turadi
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

  const oldin = urinishlar(yangi);
  urinishYoz(yangi, oldin + 1);
  if (oldin > 0) await Promise.race([tozala().catch(() => {}), kut(5000)]);
  await Promise.race([yukla(yetdi).catch(() => {}), kut(20_000)]);
  tayyor = true;
  await korsatildi;
  window.location.reload();
}
