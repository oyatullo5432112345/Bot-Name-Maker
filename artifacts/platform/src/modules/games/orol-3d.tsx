// O'yinlar oroli: hamma o'yin bitta 3D dunyoda, har biri alohida bino. Bola yo'l bo'ylab yurib, binoga kiradi.
//   Orol Blender'da chizilgan (scripts/oyin-oroli), yorug'lik va soyalar bitta rasmga pishirilgan, shuning uchun oddiy telefonda ham yengil.
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import * as THREE from "three";

export type Joy = { id: string; nom: string; /** Bino ustidagi belgi: yulduzlar soni yoki qulf */ belgi: string; yopiq: boolean };
interface Qism { nom: string; asl: [number, number, number]; m: number; n: number; i: number }
interface Bosh { qismlar: Qism[]; yol: [number, number][]; joylar: Record<string, [number, number]> }
interface Boshqaruv { bor: (id: string) => void; joylar: (j: Joy[]) => void; yop: () => void }

const MANZIL = `${import.meta.env.BASE_URL}orol/`;
const NASHR = "v1"; // orol qayta pishirilsa oshiriladi: rasm va shakl bir-biriga mos bo'lishi shart
const QIYA = THREE.MathUtils.degToRad(40), BALAND = 4.2;

const DENGIZ_V = "varying vec2 p; void main(){ p=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }";
// Qirg'oq shakli orol bilan bir xil formula: sayoz suv och rangda, ko'pik qirg'oqqa keladi
const DENGIZ_F = `uniform float t; varying vec2 p;
float h(vec2 v){ return fract(sin(dot(v,vec2(127.1,311.7)))*43758.5); }
float n(vec2 v){ vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
void main(){ vec2 q=p/vec2(17.2,14.4); float a=atan(q.y,q.x), d=length(q)/(1.+.055*sin(3.*a+.6)+.035*sin(5.*a+2.)+.02*sin(9.*a));
  float tol=n(p*.55+vec2(t*.12,t*.07))*.6+n(p*1.6-vec2(t*.2,-t*.1))*.4;
  vec3 c=mix(vec3(.36,.80,.83),vec3(.10,.50,.70),smoothstep(1.02,1.34,d+tol*.07)); c=mix(c,vec3(.07,.40,.62),smoothstep(1.3,2.3,d)); c+=.05*(tol-.5);
  c+=.10*smoothstep(.70,1.05,n(p*vec2(1.6,4.6)+vec2(t*.3,0.))*n(p*vec2(2.4,6.2)-vec2(t*.2,t*.25))*1.6);
  float k=d+.012*sin(a*40.+t)+.02*tol; c=mix(c,vec3(.95,.99,1.),.75*smoothstep(.018,.0,abs(k-1.068-.012*sin(t*.9)))+.3*smoothstep(.012,.0,abs(k-1.125-.02*sin(t*.6+1.))));
  gl_FragColor=vec4(c,1.); }`;

async function yukla(): Promise<{ bosh: Bosh; shakl: Map<string, THREE.BufferGeometry> }> {
  const j = await fetch(`${MANZIL}orol.bin.gz?${NASHR}`);
  if (!j.ok) throw new Error("orol");
  const x = await j.arrayBuffer(), siqilgan = new Uint8Array(x, 0, 2)[0] === 0x1f; // ba'zi serverlar .gz ni o'zi ochib beradi
  const b = siqilgan ? await new Response(new Blob([x]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : x, u = new DataView(b).getUint32(0, true);
  const bosh = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, u))) as Bosh, shakl = new Map<string, THREE.BufferGeometry>();
  let o = 4 + u;
  const ol = <T,>(Tur: new (b: ArrayBuffer, o: number, n: number) => T, n: number, bayt: number) => { const x = new Tur(b, o, n); o += Math.ceil((n * bayt) / 4) * 4; return x; };
  for (const q of bosh.qismlar) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(ol(Int16Array, q.n * 3, 2), 3, true));
    g.setAttribute("uv", new THREE.BufferAttribute(ol(Uint16Array, q.n * 2, 2), 2, true));
    g.setIndex(new THREE.BufferAttribute(ol(Uint32Array, q.i, 4), 1));
    shakl.set(q.nom, g);
  }
  return { bosh, shakl };
}

/** Yurib turgan bola: tana, qo'l va oyoqlar alohida qimirlaydi */
function bola(yasa: (nom: string) => THREE.Object3D, soya: THREE.Material) {
  const g = new THREE.Group(), qoy = (nom: string, x: number, y: number) => { const o = yasa(nom); o.position.set(x, y, 0); g.add(o); return o; };
  qoy("tana", 0, 0);
  const qc = qoy("qolch", -0.21, 0.72), qo = qoy("qolo", 0.21, 0.72), oc = qoy("oyoqch", -0.09, 0.39), oo = qoy("oyoqo", 0.09, 0.39);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), soya);
  s.rotation.x = -Math.PI / 2; s.position.y = 0.03; g.add(s);
  g.scale.setScalar(1.2);
  let qadam = 0, kuch = 0;
  return { g, yur: (yuryapti: boolean, dt: number) => {
    kuch += ((yuryapti ? 1 : 0) - kuch) * Math.min(1, dt * 9); qadam += dt * 11;
    const a = Math.sin(qadam) * 0.75 * kuch;
    oc.rotation.x = a; oo.rotation.x = -a; qc.rotation.x = -a * 0.9; qo.rotation.x = a * 0.9;
    qc.rotation.z = -0.12; qo.rotation.z = 0.12;
    g.position.y = Math.abs(Math.cos(qadam)) * 0.05 * kuch;
  } };
}

function qur(el: HTMLElement, belgilar: HTMLElement, boshJoy: string, hodisa: { tanlandi: (id: string) => void; tayyor: () => void; xato: () => void }): Boshqaruv {
  const gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  const d = gl.domElement;
  d.style.cssText = "display:block;width:100%;height:100%;touch-action:none;cursor:grab";
  el.appendChild(d);
  const sahna = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(28, 1, 1, 220);
  sahna.background = new THREE.Color("#1f7ba6");
  const tinch = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let tirik = true, korinadi = true;
  const tashla: { dispose: () => void }[] = [];

  const vaqt = { value: 0 };
  const dengiz = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), new THREE.ShaderMaterial({ uniforms: { t: vaqt }, vertexShader: DENGIZ_V, fragmentShader: DENGIZ_F }));
  dengiz.rotation.x = -Math.PI / 2; dengiz.position.y = -0.5; sahna.add(dengiz);
  tashla.push(dengiz.geometry, dengiz.material);

  let bosh: Bosh | null = null, qahramon: ReturnType<typeof bola> | null = null, gildirak: THREE.Object3D | null = null, charxpalak: THREE.Object3D | null = null;
  const savatlar: THREE.Object3D[] = [], qutilar: THREE.Mesh[] = [], yolovchi: { b: ReturnType<typeof bola>; s: number; yon: number; dam: number }[] = [];
  let yol: THREE.Vector2[] = [], masofa: number[] = [], s = 0, nishon = 0, manzil = boshJoy, yoq = 1;
  const toxtash = new Map<string, number>(); // bino oldidagi nuqta, yo'l boshidan masofa
  const nuqta = (m: number) => { // yo'ldagi joy va yo'nalish
    const L = masofa[masofa.length - 1]!, q = THREE.MathUtils.clamp(m, 0, L);
    let i = masofa.findIndex((x) => x >= q); if (i < 1) i = 1;
    const a = yol[i - 1]!, b = yol[i]!, k = (q - masofa[i - 1]!) / Math.max(1e-6, masofa[i]! - masofa[i - 1]!);
    return { x: a.x + (b.x - a.x) * k, z: a.y + (b.y - a.y) * k, dx: b.x - a.x, dz: b.y - a.y };
  };
  const yaqin = (x: number, z: number) => { let e = 0, m = 1e9; yol.forEach((p, i) => { const q = (p.x - x) ** 2 + (p.y - z) ** 2; if (q < m) { m = q; e = i; } }); return { s: masofa[e]!, uzoq: Math.sqrt(m) }; };

  // --- kamera: qahramon ortidan yuradi, barmoq bilan suriladi, ikki barmoq bilan yaqinlashadi
  const qarash = new THREE.Vector3(0, 0, 0), maqsad = new THREE.Vector3(), siljish = new THREE.Vector2();
  let zoom = 1, zoomMaqsad = 1;
  const barmoq = new Map<number, { x: number; y: number }>();
  let siljidi = 0, oraliq = 0;
  const birlik = () => (2 * Math.tan(THREE.MathUtils.degToRad(kamera.fov / 2)) * uzoqlik()) / Math.max(1, d.clientHeight); // bir pikselga to'g'ri keladigan orol birligi
  const uzoqlik = () => { const eni = kamera.aspect < 1 ? 10.5 + kamera.aspect * 2 : 22; return Math.min(60, eni / (2 * Math.tan(THREE.MathUtils.degToRad(kamera.fov / 2)) * Math.max(kamera.aspect, 0.4))) / zoom; };
  // Kamera bolaning biroz orqasiga, binoga qaraydi. Past ekranda kamroq: bola pastdagi oyna ortida qolmasin
  const orqa = () => THREE.MathUtils.clamp(((d.clientHeight / 2 - 215) * birlik()) / Math.sin(QIYA), 0, 2.2);
  const chegara = () => { siljish.x = THREE.MathUtils.clamp(maqsad.x + siljish.x, -15, 15) - maqsad.x; siljish.y = THREE.MathUtils.clamp(maqsad.z + siljish.y, -13, 12) - maqsad.z; };
  const nur = new THREE.Raycaster(), yer = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const bosildi = (e: PointerEvent) => { d.setPointerCapture(e.pointerId); barmoq.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (barmoq.size === 1) siljidi = 0; oraliq = 0; };
  const surildi = (e: PointerEvent) => {
    const b = barmoq.get(e.pointerId);
    if (!b) return;
    const dx = e.clientX - b.x, dy = e.clientY - b.y;
    b.x = e.clientX; b.y = e.clientY; siljidi += Math.abs(dx) + Math.abs(dy);
    if (barmoq.size === 2) {
      const [p, q] = [...barmoq.values()] as [{ x: number; y: number }, { x: number; y: number }], m = Math.hypot(p.x - q.x, p.y - q.y);
      if (oraliq) zoomMaqsad = zoom = THREE.MathUtils.clamp(zoom * (m / oraliq), 0.55, 1.9);
      oraliq = m; return;
    }
    if (siljidi < 6) return;
    const k = birlik(); siljish.x -= dx * k; siljish.y -= (dy * k) / Math.sin(QIYA); chegara();
  };
  const qoyildi = (e: PointerEvent) => { barmoq.delete(e.pointerId); oraliq = 0; };
  const borish = (id: string) => { const q = toxtash.get(id); manzil = id; siljish.set(0, 0); if (q !== undefined) nishon = q; };
  const tanlandi = (e: MouseEvent) => {
    if (siljidi > 9 || !bosh) return;
    const r = d.getBoundingClientRect();
    nur.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), kamera);
    const bino = nur.intersectObjects(qutilar)[0]?.object;
    if (bino) { hodisa.tanlandi(bino.name); return; }
    const p = nur.ray.intersectPlane(yer, new THREE.Vector3());
    if (!p) return;
    const y = yaqin(p.x, p.z);
    if (y.uzoq < 2.2) { nishon = y.s; manzil = ""; siljish.set(0, 0); }
  };
  const gildir = (e: WheelEvent) => { e.preventDefault(); zoomMaqsad = THREE.MathUtils.clamp(zoomMaqsad * Math.exp(-e.deltaY * 0.0012), 0.55, 1.9); };
  const yoqoldi = (e: Event) => { e.preventDefault(); if (tirik) hodisa.xato(); };
  d.addEventListener("pointerdown", bosildi); d.addEventListener("pointermove", surildi); d.addEventListener("pointerup", qoyildi); d.addEventListener("pointercancel", qoyildi); d.addEventListener("click", tanlandi);
  d.addEventListener("wheel", gildir, { passive: false }); d.addEventListener("webglcontextlost", yoqoldi);
  const olchov = new ResizeObserver(() => { const w = el.clientWidth, h = el.clientHeight; if (w && h) { gl.setSize(w, h, false); kamera.aspect = w / h; kamera.updateProjectionMatrix(); } });
  olchov.observe(el);
  const ekranda = new IntersectionObserver((x) => { korinadi = !!x[0]?.isIntersecting; });
  ekranda.observe(el);

  // --- yuklash
  const katta = gl.capabilities.maxTextureSize >= 4096 && ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) > 2;
  Promise.all([yukla(), new THREE.TextureLoader().loadAsync(`${MANZIL}orol-${katta ? "t" : "k"}.webp?${NASHR}`)]).then(([{ bosh: b, shakl }, rang]) => {
    shakl.forEach((g) => tashla.push(g)); tashla.push(rang);
    if (!tirik) { tashla.forEach((x) => x.dispose()); return; }
    rang.colorSpace = THREE.SRGBColorSpace; rang.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy());
    const mat = new THREE.MeshBasicMaterial({ map: rang });
    const ikki = new THREE.MeshBasicMaterial({ map: rang, side: THREE.DoubleSide });
    const soyaRasm = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d")!, r = x.createRadialGradient(32, 32, 4, 32, 32, 30); r.addColorStop(0, "rgba(20,14,8,.55)"); r.addColorStop(1, "rgba(20,14,8,0)"); x.fillStyle = r; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    const soya = new THREE.MeshBasicMaterial({ map: soyaRasm, transparent: true, depthWrite: false });
    tashla.push(mat, ikki, soyaRasm, soya);
    const yasa = (nom: string) => { const o = new THREE.Mesh(shakl.get(nom)!, nom === "yer" ? mat : ikki); o.scale.setScalar(b.qismlar.find((q) => q.nom === nom)!.m); return o; };
    const asl = (nom: string) => b.qismlar.find((q) => q.nom === nom)!.asl;
    sahna.add(yasa("yer"));
    gildirak = yasa("gildirak"); gildirak.position.set(...asl("gildirak")); sahna.add(gildirak);
    charxpalak = yasa("charxpalak"); charxpalak.position.set(...asl("charxpalak")); sahna.add(charxpalak);
    for (let k = 0; k < 8; k++) { const o = yasa(`savat${k % 4}`); savatlar.push(o); sahna.add(o); }
    yol = b.yol.map(([x, z]) => new THREE.Vector2(x, z)); masofa = [0];
    for (let i = 1; i < yol.length; i++) masofa.push(masofa[i - 1]! + yol[i]!.distanceTo(yol[i - 1]!));
    const qolip = new THREE.BoxGeometry(5, BALAND, 4), korinmas = new THREE.MeshBasicMaterial({ visible: false });
    tashla.push(qolip, korinmas);
    for (const [id, [x, z]] of Object.entries(b.joylar)) {
      toxtash.set(id, yaqin(x, z + 1.6).s);
      const q = new THREE.Mesh(qolip, korinmas); q.name = id; q.position.set(x, BALAND / 2, z - 2); qutilar.push(q); sahna.add(q);
    }
    sahna.updateMatrixWorld();
    qahramon = bola(yasa, soya); sahna.add(qahramon.g);
    tashla.push({ dispose: () => sahna.traverse((o) => { if (o instanceof THREE.Mesh && o.geometry instanceof THREE.PlaneGeometry) o.geometry.dispose(); }) });
    const L = masofa[masofa.length - 1]!;
    if (!tinch) for (const [q, yon] of [[0.3, 0.42], [0.55, -0.42], [0.84, 0.4]] as const) { const o = bola(yasa, soya); o.g.scale.setScalar(1.08); sahna.add(o.g); yolovchi.push({ b: o, s: q * L, yon, dam: 0 }); }
    bosh = b;
    s = nishon = toxtash.get(manzil) ?? 0;
    const p = nuqta(s); maqsad.set(p.x, 0, p.z - orqa()); qarash.copy(maqsad);
    hodisa.tayyor();
  }).catch(() => { if (tirik) hodisa.xato(); });

  // --- bino ustidagi nomlar
  const nomlar = new Map<string, HTMLElement>();
  const joylar = (royxat: Joy[]) => {
    for (const j of royxat) {
      let n = nomlar.get(j.id);
      if (!n) { n = document.createElement("div"); n.className = "absolute left-0 top-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-bold leading-none text-white shadow-lg will-change-transform"; belgilar.appendChild(n); nomlar.set(j.id, n); }
      n.style.background = j.yopiq ? "rgba(22,28,48,.82)" : "rgba(14,96,160,.92)";
      n.textContent = "";
      const a = document.createElement("span"), c = document.createElement("span");
      a.textContent = j.nom; c.textContent = j.belgi; c.className = "ml-1.5 tabular-nums text-amber-300"; n.append(a); if (j.belgi) n.append(c);
    }
  };
  const v = new THREE.Vector3();
  const nomJoyi = () => {
    if (!bosh) return;
    const w = d.clientWidth, h = d.clientHeight;
    for (const [id, n] of nomlar) {
      const j = bosh.joylar[id];
      if (!j) continue;
      v.set(j[0], 0.1, j[1] + 0.55).project(kamera);
      // Tanlangan binoning nomi pastdagi oynada turadi; ekrandan chiqib qolgan va uzoqdagi yozuvlar ko'rsatilmaydi
      const x = (v.x * 0.5 + 0.5) * w, y = (-v.y * 0.5 + 0.5) * h, yarim = n.offsetWidth / 2 + 4;
      const bor = id !== manzil && x > yarim && x < w - yarim && y > 20 && y < h - 150 && !(x > w - 60 - yarim && y < 76) && qarash.z - j[1] < (kamera.aspect < 1 ? 10.5 : 14);
      n.style.visibility = bor ? "visible" : "hidden";
      if (bor) n.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`;
    }
  };

  let oldin = performance.now(), sekin = 0, yurdi = false;
  const kadr = (hoz: number) => {
    if (!tirik) return;
    requestAnimationFrame(kadr);
    if (document.hidden || !korinadi) { oldin = hoz; return; }
    // Hech narsa bosilmaganda sekundiga 30 kadr yetadi: batareya tejaladi. Qurilma ulgurmasa, aniqlik biroz tushadi
    if (hoz - oldin < (yurdi || barmoq.size ? 14 : 31)) return;
    if (yurdi && bosh) { sekin = hoz - oldin > 45 ? sekin + 1 : Math.max(0, sekin - 1); if (sekin > 25 && gl.getPixelRatio() > 1) { sekin = 0; gl.setPixelRatio(Math.max(1, gl.getPixelRatio() * 0.7)); gl.setSize(el.clientWidth, el.clientHeight, false); } }
    const dt = Math.min(0.05, (hoz - oldin) / 1000); oldin = hoz;
    if (!tinch) vaqt.value += dt;
    if (bosh && qahramon) {
      const farq = nishon - s, uzoq = Math.abs(farq), yuradi = uzoq > 0.02;
      if (yuradi) { // uzoq binoga tezroq boradi, kutib qolinmaydi
        const tez = tinch ? 1e4 : THREE.MathUtils.clamp(uzoq * 1.5, 2.6, 22); yoq = Math.sign(farq); s += yoq * Math.min(uzoq, tez * dt);
      }
      yurdi = yuradi;
      const p = nuqta(s), burilish = yuradi ? Math.atan2(p.dx * yoq, p.dz * yoq) : manzil ? Math.PI * 0.86 : 0;
      let f = burilish - qahramon.g.rotation.y; f = Math.atan2(Math.sin(f), Math.cos(f));
      qahramon.g.rotation.y += f * Math.min(1, dt * 10);
      qahramon.yur(yuradi, dt); qahramon.g.position.x = p.x; qahramon.g.position.z = p.z;
      maqsad.set(p.x, 0, p.z - orqa());
      for (const y of yolovchi) {
        const L = masofa[masofa.length - 1]!;
        if (y.dam > 0) y.dam -= dt; else { y.s = (y.s + dt * 1.15) % L; if (Math.random() < dt * 0.06) y.dam = 2 + Math.random() * 3; }
        const q = nuqta(y.s), l = Math.hypot(q.dx, q.dz) || 1;
        y.b.yur(y.dam <= 0, dt * 0.6); y.b.g.position.x = q.x + (q.dz / l) * y.yon; y.b.g.position.z = q.z - (q.dx / l) * y.yon; y.b.g.rotation.y = Math.atan2(q.dx, q.dz);
        const chet = Math.min(y.s, L - y.s); y.b.g.visible = chet > 0.6; // yo'l oxirida boshidan chiqadi
      }
      if (gildirak) {
        if (!tinch) { gildirak.rotation.z -= dt * 0.16; if (charxpalak) charxpalak.rotation.z += dt * 0.7; }
        savatlar.forEach((o, k) => { const a = gildirak!.rotation.z + (k * Math.PI) / 4; o.position.set(gildirak!.position.x + 2.08 * Math.cos(a), gildirak!.position.y + 2.08 * Math.sin(a), gildirak!.position.z); });
      }
    }
    zoom += (zoomMaqsad - zoom) * Math.min(1, dt * 8);
    v.set(maqsad.x + siljish.x, 0, maqsad.z + siljish.y);
    qarash.lerp(v, barmoq.size ? 1 : Math.min(1, dt * (tinch ? 1e3 : 4.5)));
    const u = uzoqlik(), az = qarash.x * 0.016;
    kamera.position.set(qarash.x + Math.sin(az) * Math.cos(QIYA) * u, qarash.y + 1 + Math.sin(QIYA) * u, qarash.z + Math.cos(az) * Math.cos(QIYA) * u);
    kamera.lookAt(qarash.x, 1, qarash.z);
    gl.render(sahna, kamera);
    nomJoyi();
  };
  requestAnimationFrame(kadr);

  return {
    bor: borish, joylar,
    yop: () => {
      tirik = false; olchov.disconnect(); ekranda.disconnect(); nomlar.forEach((n) => n.remove());
      d.removeEventListener("webglcontextlost", yoqoldi);
      tashla.forEach((x) => x.dispose()); gl.dispose(); gl.forceContextLoss(); d.remove();
    },
  };
}

export default function Orol3D({ joylar, tanlangan, onTanla, onXato }: { joylar: Joy[]; tanlangan: string; onTanla: (id: string) => void; onXato: () => void }) {
  const joy = useRef<HTMLDivElement>(null), belgi = useRef<HTMLDivElement>(null), b = useRef<Boshqaruv | null>(null);
  const [tayyor, setTayyor] = useState(false);
  const amal = useRef({ onTanla, onXato });
  amal.current = { onTanla, onXato };
  const birinchi = useRef(tanlangan);

  useEffect(() => {
    try {
      b.current = qur(joy.current!, belgi.current!, birinchi.current, { tanlandi: (id) => amal.current.onTanla(id), tayyor: () => setTayyor(true), xato: () => amal.current.onXato() });
    } catch { amal.current.onXato(); }
    return () => { b.current?.yop(); b.current = null; };
  }, []);
  useEffect(() => { b.current?.joylar(joylar); }, [joylar]);
  useEffect(() => { b.current?.bor(tanlangan); }, [tanlangan]);

  return (
    <>
      <div ref={joy} role="img" aria-label="O'yinlar oroli" className="absolute inset-0" />
      <div ref={belgi} aria-hidden className={`pointer-events-none absolute inset-0 overflow-hidden transition-opacity duration-500 ${tayyor ? "" : "opacity-0"}`} />
      {!tayyor && <p className="absolute inset-0 flex items-center justify-center gap-2 bg-[#1f7ba6] text-sm font-semibold text-white"><Loader2 className="h-5 w-5 animate-spin" /> Orol yuklanmoqda</p>}
    </>
  );
}
