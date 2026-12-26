// "Orqaga" tugmasi: ilova ichida yurilgan yo'lni eslab, bitta oldingi joyga qaytaradi.
// Telegram ichida telefonning o'z "orqaga" tugmasi ham shu yerga keladi, aks holda u ilovani yopib qo'yadi.
import { useEffect, useRef } from "react";
import { useLocation } from "wouter";
import { bandmi } from "@/lib/yangilanish";
import { tasdiqla } from "@/lib/tasdiq";
import { getTelegramWebApp } from "@/lib/telegram-webapp";

const asos = import.meta.env.BASE_URL.replace(/\/$/, "");
const hozirgi = () => (location.pathname.slice(asos.length) || "/") + location.search;
const yol = (j: string) => j.split("?")[0]!;
const kirish = (j: string) => /^\/(login|register|markaz|ota-ona|tekshir\/.*)?$/.test(yol(j));

let iz: string[] = []; // yurilgan yo'l. Avval ko'rilgan joyga qaytilsa, undan keyingisi o'chadi
let tarix: string[] = [hozirgi()], n = 0; // brauzer tarixining nusxasi
const surilgan = new Map<string, number>(); // qaytganda ro'yxatning o'sha joyi ochilsin

function izgaYoz(j: string, almash = false) {
  if (kirish(j)) { iz = []; return; }
  if (almash) iz.pop();
  const bor = iz.lastIndexOf(j);
  if (bor >= 0) iz.length = bor + 1; else iz.push(j);
}
izgaYoz(hozirgi());

function qayerga(y: number, sabr = 1500) {
  const oxiri = Date.now() + sabr;
  const toxta = () => { tugadi = true; };
  let tugadi = false;
  for (const h of ["touchstart", "wheel", "keydown"]) addEventListener(h, toxta, { once: true, passive: true });
  // Ro'yxat serverdan kelguncha sahifa kalta bo'ladi, shuning uchun bir necha marta uriniladi
  const f = () => {
    if (tugadi) return;
    window.scrollTo(0, y);
    if (Math.abs(window.scrollY - y) > 2 && Date.now() < oxiri) setTimeout(f, 60);
  };
  requestAnimationFrame(f);
}

addEventListener("pushState", () => {
  const j = hozirgi(), avval = tarix[n]!;
  surilgan.set(avval, window.scrollY);
  tarix = [...tarix.slice(0, n + 1), j]; n++;
  izgaYoz(j);
  if (yol(j) !== yol(avval)) qayerga(0, 0);
});
addEventListener("replaceState", () => {
  const j = hozirgi();
  if (j === tarix[n]) return;
  tarix[n] = j;
  izgaYoz(j, true);
});
addEventListener("popstate", () => {
  const j = hozirgi();
  if (tarix[n - 1] === j) n--; else if (tarix[n + 1] === j) n++; else { tarix = [j]; n = 0; }
  izgaYoz(j);
  qayerga(surilgan.get(j) ?? 0);
});

/** Havoladan birdan ochilgan sahifa uchun: yuqoridagi bo'lim */
const YUQORI: [RegExp, string | ((rol: string) => string)][] = [
  [/^\/students\/./, "/students"], [/^\/staff\/./, "/staff"], [/^\/oquv-yili/, "/classes"],
  [/^\/kutubxona\/./, "/kutubxona"], [/^\/kurs\/./, "/kurs"],
  [/^\/kuzatuv\/./, (r) => (r === "admin" ? "/admin/maktablar?tab=kuzatuv" : r === "director" ? "/dashboard" : "/kuzatuv")],
  [/^\/tuman\/./, (r) => (r === "admin" ? "/tuman" : "/dashboard")],
  [/^\/monitoring\/analytics/, "/monitoring/admin"], [/^\/monitoring\/(?!admin)./, "/monitoring"],
  [/^\/faceid\/(oquvchi|sorov)/, "/faceid/hisobot"],
  [/^\/(faceid\/.|maktab-joyi)/, (r) => (["admin", "director", "zam_direktor", "zavuch"].includes(r) ? "/faceid" : "/dashboard")],
  [/^\/games\/board\/./, "/games/board"], [/^\/games\/wheel\/./, "/games/wheel"],
  [/^\/sayohat\/admin\/./, "/sayohat/admin"], [/^\/sayohat\/./, "/sayohat"],
  [/^\/videolar/, "/tanga"],
  [/^\/(games\/|intellektual\/|sayohat|oyin|reyting)/, "/intellektual"],
];
function yuqori(rol: string): string {
  const y = yol(hozirgi()), q = new URLSearchParams(location.search);
  if (y === "/varaqa" && q.size) return q.has("o") ? "/students" : q.has("x") ? "/staff" : "/arxiv";
  const t = YUQORI.find(([r]) => r.test(y))?.[1] ?? "/dashboard";
  return typeof t === "string" ? t : t(rol);
}

type Yopish = { current: (() => void) | null | undefined };
const ichki: Yopish[] = [];

/** Sahifa ichida ochilgan ekran: "orqaga" bosilganda avval shu yopiladi. Ochiq bo'lmasa null beriladi */
export function useOrqaga(yop: (() => void) | null | undefined) {
  const r = useRef(yop);
  r.current = yop;
  const bor = !!yop;
  useEffect(() => {
    if (!bor) return;
    ichki.push(r);
    return () => { ichki.splice(ichki.indexOf(r), 1); };
  }, [bor]);
}

const OYNA = '[role="dialog"][data-state="open"],[role="alertdialog"][data-state="open"]';

/** Bosh sahifadan boshqa joyda "orqaga" bosilganda nima bo'lishi */
export function useOrqagaQaytish(rol: string, bosh: boolean) {
  const [, otish] = useLocation();
  const orqaga = async () => {
    if (document.querySelector(OYNA)) { document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })); return; }
    if (bandmi() && !(await tasdiqla({ savol: "Chiqasizmi?", matn: "Boshlagan ishingiz saqlanmaydi.", tugma: "Chiqish" }))) return;
    const oxirgi = ichki.at(-1)?.current;
    if (oxirgi) { oxirgi(); return; }
    const nishon = iz.length > 1 ? iz[iz.length - 2]! : yuqori(rol);
    if (tarix[n - 1] === nishon) { history.back(); return; }
    surilgan.delete(hozirgi());
    otish(nishon, { replace: true });
    qayerga(surilgan.get(nishon) ?? 0);
  };

  const r = useRef(orqaga);
  r.current = orqaga;
  useEffect(() => {
    if (bosh) return;
    let tugma: { hide: () => void; offClick: (f: () => void) => void } | undefined, tugadi = false;
    const bos = () => void r.current();
    void getTelegramWebApp().then((wa) => {
      if (tugadi || !wa?.BackButton) return;
      tugma = wa.BackButton;
      wa.BackButton.onClick(bos);
      wa.BackButton.show();
    });
    return () => { tugadi = true; tugma?.offClick(bos); tugma?.hide(); };
  }, [bosh]);
  return orqaga;
}
