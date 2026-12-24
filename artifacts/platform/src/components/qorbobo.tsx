// Bosh sahifadagi Qorbobo: tepadan pastga uch marta aylanib uchadi, qor sepadi, sovg'a tashlaydi.
// Sovg'a faqat bezak va tilak: tanga berilmaydi. Tanga sovg'asi alohida (modules/rating/new-year-gift.tsx).
import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const RASM = import.meta.env.BASE_URL + "imagine/";
const KEY = "talim_qorbobo_keyingi";
const HAR = 5 * 60_000;
const KUTISH = 30_000; // olinmagan sovg'a shuncha turadi

const ICHIDA: readonly (readonly [string, string, string])[] = [
  ["oyin/m-ayiqcha", "Ayiqcha", "Bugun yaqinlaringizdan birini iliq so'z bilan xursand qiling."],
  ["qish/konfet", "Shirin tayoqcha", "Yangi yilingiz shirin va quvnoq o'tsin!"],
  ["qish/mandarin", "Mandarinlar", "Uyingiz mandarin hidiga to'lsin, oilangiz jam bo'lsin!"],
  ["oyin/m-keks", "Keks", "Choy bilan juda mazali. Do'stingizga ham ulashing!"],
  ["qish/qorbola", "Qor odam", "Qor yog'sa, do'stlaringiz bilan haqiqiysini yasang!"],
  ["oyin/m-kitob", "Kitoblar", "Ta'tilda bitta yaxshi kitob o'qib chiqing."],
  ["oyin/m-soat", "Soat", "Vaqtingiz barakali, har kuningiz mazmunli bo'lsin!"],
  ["oyin/m-olma", "Olma", "Sog' bo'ling! Tashqariga issiq kiyinib chiqing."],
  ["oyin/m-poyga", "Poyga mashinasi", "Maqsadingiz sari shunday tez boring!"],
  ["oyin/m-ordak", "O'rdakcha", "Bu o'rdakcha suvda emas, qorda suzadi. Bir kulib qo'ying!"],
  ["oyin/yulduz", "Tilak yulduzi", "Ko'zingizni yumib, bitta orzu qiling. Yangi yilda ushalsin!"],
  ["oyin/m-choynak", "Issiq choynak", "Sovuq kunda bir piyola issiq choy ichib oling."],
  ["qish/archa", "Archa", "Archa qishda ham yashil. Siz ham doim yosh va quvnoq bo'ling!"],
];

interface Sovga { id: number; dx: number; x: number; y: number; y2: number; rang: number }

export function Qorbobo() {
  const [uchmoqda, setUchmoqda] = useState(false);
  const [sovgalar, setSovgalar] = useState<Sovga[]>([]);
  const [ochilgan, setOchilgan] = useState<{ rang: number; ichida: (typeof ICHIDA)[number] } | null>(null);
  const [chiqdi, setChiqdi] = useState(false);
  const chana = useRef<HTMLDivElement>(null);
  const qor = useRef<HTMLCanvasElement>(null);
  const qolgan = useRef<number[]>([]);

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
    const otish = W < 640 ? 5200 : 7500; // bir o'tish, ms
    const tashla = [0, 1, 2].map(() => .3 + Math.random() * .4);
    const zarra: { x: number; y: number; vx: number; vy: number; r: number; umr: number }[] = [];
    let vaqt = 0, oxirgi = performance.now(), raf = 0;
    const kadr = (hozir: number) => {
      const dt = Math.min(50, hozir - oxirgi); oxirgi = hozir; vaqt += dt;
      const n = Math.floor(vaqt / otish), p = (vaqt % otish) / otish;
      g.clearRect(0, 0, W, H);
      if (n < 3) {
        const chap = n === 1; // ikkinchi o'tishda o'ngdan chapga
        const x = -w + (W + w) * (chap ? 1 - p : p);
        const y = H * (.08 + n * .24 + p * .2) + Math.sin(p * 9) * 10 - (n === 2 ? h * .6 : 0);
        el.style.transform = `translate3d(${x}px,${y}px,0) scaleX(${chap ? -1 : 1}) rotate(${5 + Math.cos(p * 9) * 3}deg)`;
        const sx = x + w * (chap ? .75 : .25), sy = y + h * .85; // chana ostidan qor to'kiladi
        for (let i = 0; i < 2; i++) zarra.push({ x: sx + (Math.random() - .5) * w * .3, y: sy, vx: (chap ? 1 : -1) * Math.random() * .05, vy: .03 + Math.random() * .07, r: 1.2 + Math.random() * 2.6, umr: 2600 });
        if (p > tashla[n]!) {
          tashla[n] = 2;
          const joy = W * [.18, .82, .5][n]! - 36; // uchtasi uch joyga tushadi, ustma-ust bo'lmaydi
          setSovgalar((s) => [...s, { id: Date.now(), x: joy, dx: sx - 36 - joy, y: sy, y2: Math.max(sy + 40, H - 190 - Math.random() * 60), rang: n }]);
        }
      } else el.style.visibility = "hidden";
      for (let i = zarra.length - 1; i >= 0; i--) {
        const z = zarra[i]!; z.umr -= dt;
        if (z.umr <= 0) { zarra.splice(i, 1); continue; }
        z.x += (z.vx + Math.sin(z.umr / 260) * .02) * dt; z.y += z.vy * dt;
        g.globalAlpha = Math.min(1, z.umr / 900); g.beginPath(); g.arc(z.x, z.y, z.r, 0, 7); g.fill();
      }
      if (n < 3 || zarra.length) raf = requestAnimationFrame(kadr); else setUchmoqda(false);
    };
    raf = requestAnimationFrame(kadr);
    return () => cancelAnimationFrame(raf);
  }, [uchmoqda]);

  const olib = (id: number) => setSovgalar((s) => s.filter((x) => x.id !== id));
  const och = (s: Sovga) => {
    olib(s.id);
    if (!qolgan.current.length) qolgan.current = ICHIDA.map((_, i) => i); // hammasi chiqmaguncha takrorlanmaydi
    const [i] = qolgan.current.splice(Math.floor(Math.random() * qolgan.current.length), 1);
    setChiqdi(false);
    setOchilgan({ rang: s.rang, ichida: ICHIDA[i!]! });
    setTimeout(() => setChiqdi(true), 900);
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
        <button key={s.id} type="button" aria-label="Sovg'ani ochish" onClick={() => och(s)} className="qor-tush fixed z-[27] h-[72px] w-[72px] print:hidden"
          style={{ left: s.x, top: s.y2, ["--dan" as string]: `${s.y - s.y2}px`, ["--dx" as string]: `${s.dx}px`, ["--turish" as string]: `${KUTISH}ms` }}
          onAnimationEnd={(e) => { if (e.animationName === "qor-ket") olib(s.id); }}>
          <img src={`${RASM}qish/sovga${s.rang}.webp`} alt="" className="h-full w-full" />
        </button>
      ))}
      <Dialog open={!!ochilgan} onOpenChange={(o) => { if (!o) setOchilgan(null); }}>
        <DialogContent className="max-w-[340px] overflow-hidden rounded-3xl border-sky-300/30 bg-[linear-gradient(#1b3f9c,#0b1838)] p-6 text-center text-white">
          {ochilgan && (
            <>
              <div className="relative mx-auto grid h-44 w-44 place-items-center">
                {chiqdi ? (
                  <>
                    <span aria-hidden className="absolute inset-0 rounded-full bg-[radial-gradient(closest-side,rgba(255,214,120,.55),transparent)]" />
                    {Array.from({ length: 16 }, (_, i) => (
                      <i key={i} aria-hidden className="qor-sochil absolute left-1/2 top-1/2 h-2.5 w-1.5 rounded-sm" style={{ background: ["#fbbf24", "#f87171", "#34d399", "#7dd3fc"][i % 4], ["--b" as string]: `${i * 22.5}deg`, ["--m" as string]: `${70 + (i % 3) * 18}px` }} />
                    ))}
                    <img src={`${RASM}${ochilgan.ichida[0]}.webp`} alt="" className="qor-chiq relative h-36 w-36 object-contain" />
                  </>
                ) : <img src={`${RASM}qish/sovga${ochilgan.rang}.webp`} alt="" className="qor-silkin h-36 w-36" />}
              </div>
              <DialogTitle className="text-2xl font-bold">{chiqdi ? ochilgan.ichida[1] : "Ichida nima bor ekan?"}</DialogTitle>
              <DialogDescription className="min-h-12 text-base leading-snug text-blue-100">{chiqdi ? ochilgan.ichida[2] : "Qorbobodan sovg'a"}</DialogDescription>
              <button type="button" onClick={() => setOchilgan(null)} className="mt-1 h-12 w-full rounded-xl bg-white text-base font-semibold text-[#14307f]">Rahmat, Qorbobo!</button>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
