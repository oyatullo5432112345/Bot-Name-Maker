// Qor dvigateli: tepadan yog'adigan qor va bosilgan joydan sachraydigan effektlar. Ikkita yengil kanvas, bitta kadr sikli.
//   "qor": oddiy tugma, chetlaridan ozgina qor to'kiladi
//   "bolim": bo'lim va havola, ustidagi qor qatlami uchib tushadi, atrofida muz halqasi va kristallar
//   "sovga": archa o'yinchog'i va sovg'a, tilla uchqun va rangli lentalar
export type QorTuri = "qor" | "bolim" | "sovga";
interface Joy { x: number; y: number; chap: number; tepa: number; eni: number; boyi: number }

/** Istalgan joydan effekt chaqirish (masalan, sovg'a yerga tushganda) */
export const qorSoch = (tur: QorTuri, el: Element) => window.dispatchEvent(new CustomEvent("talim:qor", { detail: { tur, el } }));

const BOSILADIGAN = 'button,a[href],[role="button"],[role="tab"],[role="menuitem"],[role="option"],summary,[data-oyinchoq]';
const LENTA = ["#fbbf24", "#ef4444", "#22c55e", "#38bdf8", "#f8fafc"];
const TAU = Math.PI * 2, orasida = (a: number, b: number) => a + Math.random() * (b - a);

interface Parcha { x: number; y: number; r: number; tez: number; faza: number; ayl: number; kristall: number; xira: number }
interface Zarra { tur: "qor" | "kristall" | "uchqun" | "lenta" | "halqa"; x: number; y: number; vx: number; vy: number; r: number; kut: number; umr: number; jami: number; ayl: number; av: number; k: number; w?: number; h?: number }

/** Rasmdagi to'rt kristall va yumshoq qor donasi; och fonda ko'rinishi uchun ko'kish nusxasi ham bor */
function donalar(rasm: HTMLImageElement | null, och: boolean) {
  const yasa = (chiz: (g: CanvasRenderingContext2D) => void, n = 64) => { const c = document.createElement("canvas"); c.width = c.height = n; chiz(c.getContext("2d")!); return c; };
  const dona = yasa((g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 31), rang = och ? "120,184,232" : "255,255,255";
    r.addColorStop(0, `rgba(${rang},1)`); r.addColorStop(0.45, `rgba(${rang},.85)`); r.addColorStop(1, `rgba(${rang},0)`);
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  });
  const kristall = rasm ? [0, 1, 2, 3].map((i) => yasa((g) => {
    g.drawImage(rasm, i * 96, 0, 96, 96, 0, 0, 96, 96);
    if (och) { g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(74,156,220,.8)"; g.fillRect(0, 0, 96, 96); }
  }, 96)) : [];
  return { dona, kristall };
}

export function qorBoshla(yogish: HTMLCanvasElement, bosish: HTMLCanvasElement): () => void {
  const g = yogish.getContext("2d")!, b = bosish.getContext("2d")!, html = document.documentElement;
  let W = 0, H = 0, tirik = true, raf = 0, oldin = 0, shamol = 0, sekin = 0, ulush = 1, toza = true, och = !html.classList.contains("dark");
  let rasm: HTMLImageElement | null = null, dona = donalar(null, och);
  const parchalar: Parcha[] = [], zarra: Zarra[] = [];

  const yangi = (y?: number): Parcha => {
    const yaqin = Math.random() ** 2.2, kristall = Math.random() < 0.3 ? Math.floor(orasida(0, 4)) : -1; // ko'pi uzoqdagi mayda donalar
    const r = kristall >= 0 ? 4 + yaqin * 6 : 1.1 + yaqin * 2.6;
    return { x: orasida(-20, W + 20), y: y ?? orasida(-60, -10), r, tez: 24 + yaqin * 46 + r * 1.6, faza: orasida(0, TAU), ayl: orasida(-1, 1), kristall, xira: 0.4 + yaqin * 0.5 };
  };
  const olcham = () => {
    const d = Math.min(devicePixelRatio || 1, 1.5);
    W = innerWidth; H = innerHeight;
    for (const [c, x] of [[yogish, g], [bosish, b]] as const) { c.width = Math.round(W * d); c.height = Math.round(H * d); x.setTransform(d, 0, 0, d, 0, 0); }
    toza = true;
    const kerak = Math.round(Math.min(130, Math.max(46, (W * H) / 5200)) * ulush);
    while (parchalar.length < kerak) parchalar.push(yangi(orasida(-20, H)));
    parchalar.length = kerak;
  };

  const soch = (tur: QorTuri, j: Joy) => {
    if (zarra.length > 260) return; // ketma-ket tez bosilganda ham telefon qiynalmasin
    const qosh = (z: Partial<Zarra> & Pick<Zarra, "tur" | "x" | "y">) => { const umr = z.umr ?? 900; zarra.push({ vx: 0, vy: 0, r: 2, kut: 0, ayl: orasida(0, TAU), av: orasida(-4, 4), k: Math.floor(orasida(0, 4)), ...z, umr, jami: umr }); };
    const yaqinX = Math.min(70, j.eni / 2), chap = Math.max(j.chap, j.x - yaqinX), ong = Math.min(j.chap + j.eni, j.x + yaqinX);
    if (tur === "qor") {
      for (let i = 0; i < 16; i++) { // tugma chetidan chiqadi
        const past = i % 4 === 3, x = orasida(chap, ong), yon = (x - j.x) / yaqinX;
        qosh({ tur: "qor", x, y: past ? j.tepa + j.boyi : j.tepa + 1, vx: yon * 70 + orasida(-22, 22), vy: past ? orasida(10, 40) : orasida(-125, -45), r: orasida(1.6, 3.8), umr: orasida(600, 1050) });
      }
      for (let i = 0; i < 3; i++) qosh({ tur: "kristall", x: orasida(chap, ong), y: j.tepa, vx: orasida(-55, 55), vy: orasida(-120, -70), r: orasida(5, 8), umr: orasida(850, 1200) });
    } else if (tur === "bolim") {
      const n = Math.min(34, Math.max(12, Math.round(j.eni / 8)));
      for (let i = 0; i < n; i++) { // ustidagi qor qatlami bosilgan joydan chetga qarab ko'chadi
        const x = j.chap + ((i + 0.5) / n) * j.eni, uzoq = Math.abs(x - j.x);
        qosh({ tur: "qor", x, y: j.tepa + orasida(-1, 2), vx: Math.sign(x - j.x) * orasida(4, 34), vy: orasida(-70, -12), r: orasida(1.8, 4.6), kut: uzoq * 0.9, umr: orasida(700, 1150) });
      }
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2, v = orasida(85, 150); qosh({ tur: "kristall", x: j.x, y: j.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 25, r: orasida(6, 10), umr: orasida(700, 1000) }); }
      const katta = j.eni > 520 || j.boyi > 320; // juda katta kartada halqa barmoq atrofida chiqadi
      qosh({ tur: "halqa", x: katta ? j.x : j.chap + j.eni / 2, y: katta ? j.y : j.tepa + j.boyi / 2, w: katta ? 90 : j.eni, h: katta ? 90 : j.boyi, r: katta ? 45 : Math.min(18, j.boyi / 2), umr: 520 });
    } else {
      for (let i = 0; i < 18; i++) { const a = orasida(0, TAU), v = orasida(60, 210); qosh({ tur: "uchqun", x: j.x, y: j.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, r: orasida(3, 7), umr: orasida(450, 900) }); }
      for (let i = 0; i < 16; i++) { const a = orasida(0, TAU), v = orasida(50, 190); qosh({ tur: "lenta", x: j.x, y: j.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, r: orasida(3, 5), av: orasida(-10, 10), k: i % LENTA.length, umr: orasida(900, 1500) }); }
      for (let i = 0; i < 10; i++) qosh({ tur: "qor", x: j.x + orasida(-14, 14), y: j.tepa + 4, vx: orasida(-40, 40), vy: orasida(-60, 10), r: orasida(1.6, 3.6), umr: orasida(700, 1100) });
    }
  };

  const joyi = (el: Element, x?: number, y?: number): Joy | null => {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    return { x: x ?? r.left + r.width / 2, y: y ?? r.top + r.height / 2, chap: r.left, tepa: r.top, eni: r.width, boyi: r.height };
  };
  const bosildi = (e: MouseEvent) => {
    const el = e.isTrusted && e.target instanceof Element ? e.target.closest(BOSILADIGAN) : null;
    if (!el || el.closest('[disabled],[aria-disabled="true"],[data-qorsiz]')) return;
    const j = e.detail ? joyi(el, e.clientX, e.clientY) : joyi(el); // klaviaturadan bosilsa o'rtasidan chiqadi
    if (j) soch(el.hasAttribute("data-oyinchoq") ? "sovga" : el.matches('a[href],[role="tab"]') ? "bolim" : "qor", j);
  };
  const chaqirildi = (e: Event) => { const { tur, el } = (e as CustomEvent<{ tur: QorTuri; el: Element }>).detail, j = joyi(el); if (j) soch(tur, j); };

  const zarraChiz = (dt: number) => {
    b.clearRect(0, 0, W, H);
    for (let i = zarra.length - 1; i >= 0; i--) {
      const z = zarra[i]!;
      if (z.kut > 0) z.kut -= dt * 1000;
      else {
        z.umr -= dt * 1000;
        if (z.umr <= 0) { zarra.splice(i, 1); continue; }
        const ogir = z.tur === "uchqun" ? 60 : z.tur === "lenta" ? 260 : z.tur === "kristall" ? 130 : 240, havo = Math.exp(-dt * (z.tur === "lenta" ? 1.9 : 1.4));
        z.vx *= havo; z.vy = z.vy * havo + ogir * dt; z.x += z.vx * dt; z.y += z.vy * dt; z.ayl += z.av * dt;
      }
      const q = z.umr / z.jami; // 1 dan 0 ga
      b.globalAlpha = Math.min(1, q * 2.2);
      if (z.tur === "qor") b.drawImage(dona.dona, z.x - z.r * 1.5, z.y - z.r * 1.5, z.r * 3, z.r * 3);
      else if (z.tur === "halqa") {
        const o = (1 - q) * 16, w = z.w! + o * 2, h = z.h! + o * 2;
        b.globalAlpha = q * 0.9; b.lineWidth = 1 + q * 3; b.strokeStyle = och ? "#5fb0ea" : "#dff3ff"; b.shadowColor = "#7dd3fc"; b.shadowBlur = 14;
        b.beginPath(); b.roundRect(z.x - w / 2, z.y - h / 2, w, h, z.r + o); b.stroke(); b.shadowBlur = 0;
      } else {
        b.save(); b.translate(z.x, z.y); b.rotate(z.ayl);
        if (z.tur === "kristall") { const c = dona.kristall[z.k]; if (c) b.drawImage(c, -z.r, -z.r, z.r * 2, z.r * 2); else b.drawImage(dona.dona, -z.r / 2, -z.r / 2, z.r, z.r); }
        else if (z.tur === "lenta") { b.fillStyle = LENTA[z.k]!; b.scale(1, Math.cos(z.ayl * 2.3)); b.fillRect(-z.r / 2, -z.r, z.r, z.r * 2); }
        else { const r = z.r * (0.5 + 0.5 * Math.abs(Math.sin(z.umr / 70))); b.fillStyle = och ? "#f0a90f" : "#ffe08a"; b.beginPath(); for (let k = 0; k < 8; k++) { const a = (k * Math.PI) / 4, s = k % 2 ? r * 0.28 : r; b.lineTo(Math.cos(a) * s, Math.sin(a) * s); } b.fill(); }
        b.restore();
      }
    }
    b.globalAlpha = 1;
  };

  const kadr = (hoz: number) => {
    if (!tirik) return;
    raf = requestAnimationFrame(kadr);
    const farq = hoz - oldin;
    if (ulush < 1 && !zarra.length && farq < 30) return; // kuchsiz qurilmada sekundiga 30 kadr
    oldin = hoz;
    if (farq > 400) return; // boshqa oynadan qaytganda sakramasin
    const dt = farq / 1000;
    if (ulush === 1 && (sekin = farq > 34 ? sekin + 1 : Math.max(0, sekin - 0.5)) > 40) { ulush = 0.5; olcham(); }
    if (och === html.classList.contains("dark")) { och = !och; dona = donalar(rasm, och); }
    shamol = Math.sin(hoz / 5200) * 13 + Math.sin(hoz / 1900) * 5;
    g.clearRect(0, 0, W, H);
    parchalar.forEach((p, i) => {
      p.faza += dt * 1.1; p.ayl += dt * 0.5 * Math.sign(p.ayl || 1); p.y += p.tez * dt; p.x += (shamol * (0.4 + p.r * 0.16) + Math.sin(p.faza) * 11) * dt;
      if (p.y > H + 14) parchalar[i] = yangi(); else if (p.x < -24) p.x = W + 20; else if (p.x > W + 24) p.x = -20;
      g.globalAlpha = p.xira;
      const c = p.kristall >= 0 ? dona.kristall[p.kristall] : null;
      if (!c) { g.drawImage(dona.dona, p.x - p.r * 1.5, p.y - p.r * 1.5, p.r * 3, p.r * 3); return; }
      g.save(); g.translate(p.x, p.y); g.rotate(p.ayl); g.scale(1, 0.55 + 0.45 * Math.abs(Math.cos(p.faza * 0.7))); g.drawImage(c, -p.r, -p.r, p.r * 2, p.r * 2); g.restore();
    });
    if (zarra.length) { toza = false; zarraChiz(dt); } else if (!toza) { toza = true; b.clearRect(0, 0, W, H); }
  };

  const im = new Image();
  im.onload = () => { rasm = im; dona = donalar(rasm, och); };
  im.src = `${import.meta.env.BASE_URL}imagine/qish/qor.webp`;
  olcham();
  addEventListener("resize", olcham); document.addEventListener("click", bosildi, true); addEventListener("talim:qor", chaqirildi);
  raf = requestAnimationFrame((t) => { oldin = t; kadr(t); });
  return () => { tirik = false; cancelAnimationFrame(raf); removeEventListener("resize", olcham); document.removeEventListener("click", bosildi, true); removeEventListener("talim:qor", chaqirildi); };
}
