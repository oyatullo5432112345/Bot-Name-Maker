// Bosh sahifadagi Qorbobo: qor sepib uchadi, har o'tishda bitta sovg'a tashlaydi. Kunlik sovg'alar tugasa bir marta tez uchib o'tadi.
// Har sovg'a Sovg'alar bo'limiga ham tushadi (lib/qorbobo-sovga.ts).
// Sovg'a faqat bezak va tilak: tanga berilmaydi. Tanga sovg'asi alohida (modules/rating/new-year-gift.tsx).
import { useEffect, useRef, useState } from "react";
import { SovgaOynasi, type Ochilgan } from "@/components/sovga-oynasi";
import { useToast } from "@/hooks/use-toast";
import { bugungiSovgalar, ochsaBoladi, sovgaBerildi, sovgaOch, sovgaQosh } from "@/lib/qorbobo-sovga";
import { qorSoch } from "@/lib/qor";
import { useAuth } from "@/lib/use-auth";

const RASM = import.meta.env.BASE_URL + "imagine/";
const KEY = "talim_qorbobo_keyingi";
const HAR = 5 * 60_000;
const KUTISH = 30_000; // olinmagan sovg'a ekranda shuncha turadi, keyin faqat Sovg'alar bo'limida

interface Sovga { id: number; dx: number; x: number; y: number; y2: number; rang: number }

export function Qorbobo() {
  const [uchmoqda, setUchmoqda] = useState(false);
  const [sovgalar, setSovgalar] = useState<Sovga[]>([]);
  const [ochilgan, setOchilgan] = useState<Ochilgan | null>(null);
  const { user } = useAuth();
  const login = user?.login ?? "";
  const { toast } = useToast();
  const chana = useRef<HTMLDivElement>(null);
  const qor = useRef<HTMLCanvasElement>(null);

  // Qachon uchadi: sahifa ochilgach tasodifiy vaqtda, keyin har 5 daqiqada
  useEffect(() => {
    const kam = matchMedia("(prefers-reduced-motion: reduce)");
    const boshla = () => { sessionStorage.setItem(KEY, String(Date.now() + HAR)); setUchmoqda(true); };
    if (!sessionStorage.getItem(KEY)) sessionStorage.setItem(KEY, String(Date.now() + 6_000 + Math.random() * 20_000));
    const t = setInterval(() => {
      if (!document.hidden && !kam.matches && Date.now() >= Number(sessionStorage.getItem(KEY))) boshla();
    }, 1000);
    window.addEventListener("talim:qorbobo", boshla); // bosh sahifadagi Qorbobo rasmi bosilganda
    return () => { clearInterval(t); window.removeEventListener("talim:qorbobo", boshla); };
  }, []);

  useEffect(() => {
    const el = chana.current, cv = qor.current, g = cv?.getContext("2d");
    if (!uchmoqda || !el || !cv || !g) return;
    const W = innerWidth, H = innerHeight, w = el.offsetWidth, h = el.offsetHeight, d = Math.min(devicePixelRatio, 2);
    cv.width = W * d; cv.height = H * d; g.scale(d, d); g.fillStyle = "#fff"; g.shadowColor = "rgba(56,130,200,.55)"; g.shadowBlur = 3 * d; // och fonda ham ko'rinsin
    const raqamlar = bugungiSovgalar(login), jami = Math.max(1, raqamlar.length);
    const otish = (W < 640 ? 5200 : 7500) * (raqamlar.length ? 1 : .45); // bir o'tish, ms
    const tashla = raqamlar.map(() => .3 + Math.random() * .4);
    const zarra: { x: number; y: number; vx: number; vy: number; r: number; umr: number }[] = [];
    let vaqt = 0, oxirgi = performance.now(), raf = 0;
    const kadr = (hozir: number) => {
      const dt = Math.min(50, hozir - oxirgi); oxirgi = hozir; vaqt += dt;
      const n = Math.floor(vaqt / otish), p = (vaqt % otish) / otish;
      g.clearRect(0, 0, W, H);
      if (n < jami) {
        const chap = n === 1; // ikkinchi o'tishda o'ngdan chapga
        const x = -w + (W + w) * (chap ? 1 - p : p);
        const y = H * (.08 + n * .24 + p * .2) + Math.sin(p * 9) * 10;
        el.style.transform = `translate3d(${x}px,${y}px,0) scaleX(${chap ? -1 : 1}) rotate(${5 + Math.cos(p * 9) * 3}deg)`;
        const sx = x + w * (chap ? .75 : .25), sy = y + h * .85; // chana ostidan qor to'kiladi
        for (let i = 0; i < 2; i++) zarra.push({ x: sx + (Math.random() - .5) * w * .3, y: sy, vx: (chap ? 1 : -1) * Math.random() * .05, vy: .03 + Math.random() * .07, r: 1.2 + Math.random() * 2.6, umr: 2600 });
        const raqam = raqamlar[n];
        if (raqam !== undefined && p > tashla[n]!) {
          tashla[n] = 2;
          if (sovgaBerildi(login, raqam)) {
          const joy = W * [.5, .18, .82][raqam]! - 40; // uchtasi uch joyga tushadi, ustma-ust bo'lmaydi
          const id = Date.now();
          sovgaQosh(login, id, raqam);
          setSovgalar((s) => [...s, { id, x: joy, dx: sx - 40 - joy, y: sy, y2: Math.max(sy + 40, H - 190 - Math.random() * 60), rang: raqam }]);
          }
        }
      } else el.style.visibility = "hidden";
      for (let i = zarra.length - 1; i >= 0; i--) {
        const z = zarra[i]!; z.umr -= dt;
        if (z.umr <= 0) { zarra.splice(i, 1); continue; }
        z.x += (z.vx + Math.sin(z.umr / 260) * .02) * dt; z.y += z.vy * dt;
        g.globalAlpha = Math.min(1, z.umr / 900); g.beginPath(); g.arc(z.x, z.y, z.r, 0, 7); g.fill();
      }
      if (n < jami || zarra.length) raf = requestAnimationFrame(kadr); else setUchmoqda(false);
    };
    raf = requestAnimationFrame(kadr);
    return () => cancelAnimationFrame(raf);
  }, [uchmoqda, login]);

  const olib = (id: number) => setSovgalar((s) => s.filter((x) => x.id !== id));
  const och = (s: Sovga) => {
    olib(s.id);
    if (ochsaBoladi()) setOchilgan({ rang: s.rang, nima: sovgaOch(login, s.id) });
    else toast({ title: "Sovg'a saqlab qo'yildi", description: "Sovg'alar bo'limida 1-dekabr soat 10:00 da ochiladi." });
  };

  return (
    <>
      {uchmoqda && (
        <div aria-hidden data-qorbobo className="pointer-events-none fixed inset-0 z-[26] overflow-hidden print:hidden">
          <canvas ref={qor} className="absolute inset-0 h-full w-full" />
          <div ref={chana} className="absolute left-0 top-0 aspect-[1445/985] w-[min(84vw,480px)] will-change-transform" style={{ transform: "translateX(-100%)" }}>
            <img src={`${RASM}qish/bugu.webp`} alt="" className="qor-chop absolute w-[22.1%]" style={{ left: "77.9%", top: "22.9%", animationDelay: "-0.42s" }} />
            <img src={`${RASM}qish/bugu.webp`} alt="" className="qor-chop absolute w-[22.1%]" style={{ left: "61.6%", top: "24.7%", animationDelay: "-0.2s" }} />
            <img src={`${RASM}qish/chana.webp`} alt="" className="absolute left-0 top-0 w-[70.9%]" />
          </div>
        </div>
      )}
      {sovgalar.map((s) => (
        <button key={s.id} type="button" data-oyinchoq aria-label="Sovg'ani ochish" onClick={() => och(s)} className="qor-tush fixed z-[27] h-20 w-20 drop-shadow-[0_8px_8px_rgba(0,0,0,.35)] print:hidden"
          style={{ left: s.x, top: s.y2, ["--dan" as string]: `${s.y - s.y2}px`, ["--dx" as string]: `${s.dx}px`, ["--turish" as string]: `${KUTISH}ms` }}
          onAnimationEnd={(e) => { if (e.animationName === "qor-ket") olib(s.id); else if (e.animationName === "qor-tush") qorSoch("bolim", e.currentTarget); }}>
          <img src={`${RASM}qish/sovga${s.rang}.webp`} alt="" className="h-full w-full" />
        </button>
      ))}
      <SovgaOynasi ochilgan={ochilgan} yop={() => setOchilgan(null)} />
    </>
  );
}
