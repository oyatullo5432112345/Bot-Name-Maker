// 3D kutubxona xonasi. Xona Blender'da chizilgan (scripts/kutubxona-xona), har turish nuqtasidan olti tomonga surat olingan.
//   Suratlar xona devorlariga proyeksiya qilinadi, shuning uchun bir nuqtadan ikkinchisiga yurganda devorlar haqiqiydek siljiydi.
//   Javonlardagi kitoblar jonli: suratga emas, ustiga haqiqiy o'lchamda qo'yiladi.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Loader2, Maximize2, X } from "lucide-react";
import * as THREE from "three";
import { ruscha } from "@/lib/til";
import { muqovaTuri, type Book } from "./library-shared";

type Nuqta = "a" | "b" | "c" | "d";
// Koordinatalar Blender'dagi bilan bir xil: (x, z, -y), metrda
const NUQTA: Record<Nuqta, { nom: string; joy: [number, number, number]; qara: [number, number] }> = {
  a: { nom: "Zal", joy: [0.5, 1.55, 1.95], qara: [0.1, -0.06] },
  b: { nom: "1-javon", joy: [0, 1.5, -0.95], qara: [0, 0.04] },
  c: { nom: "2-javon", joy: [1.75, 1.5, 0], qara: [-Math.PI / 2, 0.04] },
  d: { nom: "O'qish burchagi", joy: [-1.6, 1.45, -0.05], qara: [Math.PI / 2 - 0.5, -0.12] },
};
const YUZLAR = ["px", "nx", "py", "ny", "pz", "nz"] as const;
const POLKA = [1.95, 1.44, 0.93], YORUG = [1.06, 1, 0.96], QATORDA = 7, SIGIM = POLKA.length * QATORDA;
const ENI = 0.285, BOYI = 0.4275, QALIN = 0.03;

const manzil = (n: Nuqta, tur: "k" | "t") => YUZLAR.map((y) => `${import.meta.env.BASE_URL}kutubxona/${n}-${y}-${tur}.webp?v3`); // xona qayta chizilsa, raqam oshiriladi

/** Muqovasi yo'q yoki ochilmagan kitob uchun nomi yozilgan yuz */
function nomliYuz(nom: string): HTMLCanvasElement {
  const c = document.createElement("canvas"), W = 256, H = 384;
  c.width = W; c.height = H;
  const x = c.getContext("2d")!;
  x.fillStyle = muqovaTuri(nom).mato; x.fillRect(0, 0, W, H);
  x.strokeStyle = "#e9c27a"; x.lineWidth = 3; x.strokeRect(14, 14, W - 28, H - 28);
  x.fillStyle = "#f6dfae"; x.font = "700 32px Georgia, serif"; x.textAlign = "center"; x.textBaseline = "middle";
  const satr: string[] = [];
  for (const s of nom.split(/\s+/)) {
    const b = satr.length ? `${satr[satr.length - 1]} ${s}` : s;
    if (satr.length && x.measureText(b).width <= W - 56) satr[satr.length - 1] = b; else satr.push(s);
  }
  satr.slice(0, 7).forEach((s, i, h) => x.fillText(s, W / 2, H / 2 + (i - (h.length - 1) / 2) * 40, W - 44));
  return c;
}

const VERTEX = "varying vec3 vJoy; void main(){ vJoy=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vJoy,1.); }";
const FRAGMENT = `uniform samplerCube uA; uniform samplerCube uB; uniform vec3 pA; uniform vec3 pB; uniform float uT; varying vec3 vJoy;
vec3 ol(samplerCube s, vec3 p){ vec3 d=vJoy-p; d.x=-d.x; return textureCube(s,d).rgb; }
void main(){ gl_FragColor=vec4(uT<=0.?ol(uA,pA):mix(ol(uA,pA),ol(uB,pB),uT),1.);
#include <colorspace_fragment>
}`;

/** Deraza nurida suzib yurgan chang zarralari. Quyosh chap devordagi ikki derazadan qiya tushadi: zarra nurdan chiqsa, ko'rinmaydi */
function chang() {
  const N = 150, joy = new Float32Array(N * 3), tus = new Float32Array(N);
  for (let i = 0; i < N; i++) { joy.set([Math.random(), Math.random(), Math.random()], i * 3); tus[i] = Math.random(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(joy, 3)); g.setAttribute("tus", new THREE.BufferAttribute(tus, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { vaqt: { value: 0 }, eni: { value: 1 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float tus; uniform float vaqt; uniform float eni; varying float k;
void main(){ vec3 p=fract(position+vec3(.006,-.004,.005)*vaqt*(.4+tus)+.02*sin(vaqt*.35*(.5+tus)+tus*vec3(40.,71.,23.)));
  vec3 q=vec3(-3.7+p.x*3.6,.1+p.y*2.6,-2.3+p.z*4.6); float o=q.x+4.,y=q.y+o*.625,z=abs(q.z+o*.25);
  k=smoothstep(.55,.8,y)*(1.-smoothstep(2.6,2.85,y))*smoothstep(.55,.75,z)*(1.-smoothstep(1.95,2.15,z))*(.35+.65*pow(.5+.5*sin(vaqt*(.5+tus)+tus*60.),2.))*smoothstep(0.,.08,p.x)*(1.-smoothstep(.9,1.,p.x));
  vec4 e=viewMatrix*vec4(q,1.); gl_Position=projectionMatrix*e; gl_PointSize=clamp(eni*(.0045+.006*tus)/max(.4,-e.z),2.,10.); }`,
    fragmentShader: "varying float k; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(1.,.9,.72,k*.55*(1.-smoothstep(.2,1.,r))); }",
  });
  const n = new THREE.Points(g, m); n.frustumCulled = false; return n;
}

/** Deraza yonidagi choynakdan ko'tarilayotgan bug' */
function bug() {
  const m = new THREE.ShaderMaterial({
    uniforms: { vaqt: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec2 v; void main(){ v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `uniform float vaqt; varying vec2 v; float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5); }
float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y); }
void main(){ float t=mod(vaqt,600.),x=v.x-.5+(n(vec2(3.,v.y*2.6-t*.32))-.5)*.5*v.y; float e=.07+.2*v.y,a=1.-smoothstep(0.,e,abs(x));
  a*=.35+.9*n(vec2(x*9.,v.y*4.-t*.5)); gl_FragColor=vec4(1.,.97,.92,a*.22*smoothstep(0.,.3,v.y)*pow(1.-v.y,1.3)); }`,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.36), m);
}

interface Boshqaruv { yur: (n: Nuqta) => void; kitoblar: (b: Book[]) => void; davom: (nom: string) => void; yop: () => void }

function qur(el: HTMLElement, hodisa: { kitob: (b: Book) => void; davom: () => void; yuklanmoqda: (y: boolean) => void; xato: () => void }): Boshqaruv {
  const gl = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  gl.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none;cursor:grab";
  el.appendChild(gl.domElement);
  const sahna = new THREE.Scene(), kamera = new THREE.PerspectiveCamera(60, 1, 0.02, 60);
  kamera.rotation.order = "YXZ";
  let tirik = true, kerak = true;

  // --- xona
  const kesh = new Map<string, Promise<THREE.CubeTexture>>();
  const yukla = (n: Nuqta, tur: "k" | "t") => {
    const k = n + tur;
    if (!kesh.has(k)) {
      const ish = new Promise<THREE.CubeTexture>((ha, yoq) => {
        new THREE.CubeTextureLoader().load(manzil(n, tur), (t) => { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; ha(t); }, undefined, yoq);
      });
      ish.catch(() => kesh.delete(k));
      kesh.set(k, ish);
    }
    return kesh.get(k)!;
  };
  const joy = (n: Nuqta) => new THREE.Vector3(...NUQTA[n].joy);
  const bosh = new THREE.CubeTexture();
  const u = { uA: { value: bosh }, uB: { value: bosh }, pA: { value: joy("a") }, pB: { value: joy("a") }, uT: { value: 0 } };
  const xona = new THREE.Mesh(new THREE.BoxGeometry(7.7, 3.3, 5.8), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: THREE.BackSide, depthWrite: false }));
  xona.position.set(-0.1, 1.65, 0.1);
  xona.renderOrder = -1;
  xona.visible = false;
  sahna.add(xona);

  // --- jonli mayda narsalar: chang va choy bug'i. "Harakatni kamaytirish" yoqilgan bo'lsa, chizilmaydi
  const jonli = !matchMedia("(prefers-reduced-motion: reduce)").matches, zarra = chang(), choy = bug();
  choy.position.set(-3.26, 0.99, 0); zarra.visible = choy.visible = false;
  sahna.add(choy, zarra);
  let oxirgi = 0;

  // --- kitoblar
  const guruh = new THREE.Group();
  sahna.add(guruh);
  const qoliplar = { quti: new THREE.BoxGeometry(ENI, BOYI, QALIN), yuz: new THREE.PlaneGeometry(ENI, BOYI), soya: new THREE.PlaneGeometry(ENI + 0.09, BOYI + 0.07) };
  const soyaRasm = (() => {
    const c = document.createElement("canvas"); c.width = 64; c.height = 96;
    const x = c.getContext("2d")!; x.filter = "blur(6px)"; x.fillStyle = "rgba(0,0,0,.75)"; x.fillRect(12, 12, 40, 72);
    return new THREE.CanvasTexture(c);
  })();
  let tashla: (() => void)[] = [];
  const kitoblar = (royxat: Book[]) => {
    tashla.forEach((f) => f()); tashla = []; guruh.clear();
    const birinchi = royxat.length <= QATORDA ? royxat.length : Math.min(SIGIM, Math.ceil(royxat.length / 2));
    [royxat.slice(0, birinchi), royxat.slice(birinchi, birinchi + SIGIM)].forEach((devor, d) => {
      const qatorda = Math.min(QATORDA, Math.max(4, Math.ceil(devor.length / POLKA.length)));
      devor.forEach((b, i) => {
        // Avval ko'z balandligidagi o'rta polka to'ladi
        const q = devor.length <= qatorda ? 1 : devor.length <= qatorda * 2 ? [0, 1][Math.floor(i / qatorda)]! : Math.floor(i / qatorda);
        const qator = devor.slice(Math.floor(i / qatorda) * qatorda, (Math.floor(i / qatorda) + 1) * qatorda).length;
        const chet = ((i % qatorda) - (qator - 1) / 2) * Math.min(0.42, 2.38 / qatorda);
        const g = new THREE.Group();
        const y = POLKA[q]! + 0.02 + BOYI / 2;
        if (d === 0) g.position.set(chet, y, -2.78); else { g.position.set(3.78, y, -0.05 + chet); g.rotation.y = -Math.PI / 2; }
        const ich = new THREE.Group();
        ich.rotation.x = -0.1;
        const yorug = new THREE.Color().setScalar(YORUG[q]!);
        const t = new THREE.CanvasTexture(nomliYuz(b.title));
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
        const mat = new THREE.MeshBasicMaterial({ map: t, color: yorug }), chekka = new THREE.MeshBasicMaterial({ color: new THREE.Color("#8d7a5c").multiplyScalar(YORUG[q]!) });
        const quti = new THREE.Mesh(qoliplar.quti, chekka), yuz = new THREE.Mesh(qoliplar.yuz, mat);
        yuz.position.z = QALIN / 2 + 0.001;
        const sm = new THREE.MeshBasicMaterial({ map: soyaRasm, transparent: true, depthWrite: false });
        const soya = new THREE.Mesh(qoliplar.soya, sm);
        soya.position.set(0.012, -0.012, -QALIN);
        ich.add(soya, quti, yuz); g.add(ich); g.userData = { kitob: b, ich };
        guruh.add(g);
        let kerakli = true;
        if (b.cover_url) {
          const img = new Image();
          img.crossOrigin = "anonymous"; // ruxsat bermagan saytdagi rasm yuklanmaydi: nomi qoladi
          img.onload = () => { if (!kerakli) return; t.dispose(); t.image = img; t.needsUpdate = true; kerak = true; };
          img.src = b.cover_url;
        }
        tashla.push(() => { kerakli = false; t.dispose(); mat.dispose(); chekka.dispose(); sm.dispose(); });
      });
    });
    kerak = true;
  };

  // --- stoldagi ochiq kitob: o'qishda davom etish
  const yorliqRasm = document.createElement("canvas"); yorliqRasm.width = 640; yorliqRasm.height = 150;
  const yt = new THREE.CanvasTexture(yorliqRasm); yt.colorSpace = THREE.SRGBColorSpace;
  const yorliq = new THREE.Sprite(new THREE.SpriteMaterial({ map: yt, transparent: true, depthTest: false }));
  yorliq.position.set(-0.62, 1.03, 0.22); yorliq.scale.set(0.62, 0.145, 1); yorliq.visible = false;
  const ochiq = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.4), new THREE.MeshBasicMaterial({ visible: false }));
  ochiq.position.set(-0.62, 0.82, 0.22);
  sahna.add(yorliq, ochiq);
  const davom = (nom: string) => {
    yorliq.visible = !!nom;
    if (!nom) return;
    const x = yorliqRasm.getContext("2d")!;
    x.clearRect(0, 0, 640, 150);
    x.fillStyle = "rgba(15,20,40,.88)"; x.beginPath(); x.roundRect(4, 4, 632, 142, 40); x.fill();
    x.textAlign = "center"; x.fillStyle = "#7dd3fc"; x.font = "600 38px Inter, sans-serif"; x.fillText(ruscha() ? "Продолжить" : "Davom ettirish", 320, 60);
    x.fillStyle = "#fff"; x.font = "700 42px Inter, sans-serif"; x.fillText(nom.length > 26 ? `${nom.slice(0, 25)}…` : nom, 320, 112, 580);
    yt.needsUpdate = true; kerak = true;
  };

  // --- qarash
  let yaw = NUQTA.a.qara[0], pitch = NUQTA.a.qara[1], zoom = 1, vy = 0, vp = 0;
  const barmoq = new Map<number, { x: number; y: number }>();
  let siljidi = 0, oraliq = 0, ustida: THREE.Object3D | null = null;
  const nur = new THREE.Raycaster();
  const topildi = (e: MouseEvent) => {
    const r = gl.domElement.getBoundingClientRect();
    nur.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), kamera);
    const bor = nur.intersectObjects([guruh, ochiq, ...(yorliq.visible ? [yorliq] : [])], true)[0]?.object;
    if (!bor) return null;
    if (bor === ochiq || bor === yorliq) return yorliq.visible ? yorliq : null;
    let o: THREE.Object3D | null = bor;
    while (o && !o.userData["kitob"]) o = o.parent;
    return o;
  };
  const bosildi = (e: PointerEvent) => {
    gl.domElement.setPointerCapture(e.pointerId);
    barmoq.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (barmoq.size === 1) { siljidi = 0; vy = vp = 0; }
    oraliq = 0;
  };
  const surildi = (e: PointerEvent) => {
    const b = barmoq.get(e.pointerId);
    if (!b) { if (e.pointerType === "mouse") { const o = topildi(e); if (o !== ustida) { ustida = o; kerak = true; } gl.domElement.style.cursor = o ? "pointer" : "grab"; } return; }
    const dx = e.clientX - b.x, dy = e.clientY - b.y;
    b.x = e.clientX; b.y = e.clientY;
    siljidi += Math.abs(dx) + Math.abs(dy);
    if (barmoq.size === 2) {
      const [p, q] = [...barmoq.values()] as [{ x: number; y: number }, { x: number; y: number }];
      const m = Math.hypot(p.x - q.x, p.y - q.y);
      if (oraliq) zoom = THREE.MathUtils.clamp(zoom * (m / oraliq), 0.8, 2.4);
      oraliq = m; kerak = true;
      return;
    }
    const k = THREE.MathUtils.degToRad(kamera.fov) / gl.domElement.clientHeight;
    vy = dx * k; vp = dy * k; yaw += vy; pitch += vp; kerak = true;
  };
  const qoyildi = (e: PointerEvent) => { barmoq.delete(e.pointerId); };
  // "click" da ochiladi: "pointerup" da ochilsa, telefonda o'sha bosish yangi ochilgan oynadagi tugmaga ham tushadi
  const tanlandi = (e: MouseEvent) => {
    if (siljidi > 9) return;
    const o = topildi(e);
    if (o === yorliq) hodisa.davom(); else if (o) hodisa.kitob(o.userData["kitob"] as Book);
  };
  const gildirak = (e: WheelEvent) => { e.preventDefault(); zoom = THREE.MathUtils.clamp(zoom * Math.exp(-e.deltaY * 0.0012), 0.8, 2.4); kerak = true; };
  const d = gl.domElement;
  d.addEventListener("pointerdown", bosildi); d.addEventListener("pointermove", surildi); d.addEventListener("pointerup", qoyildi); d.addEventListener("pointercancel", qoyildi); d.addEventListener("click", tanlandi);
  d.addEventListener("wheel", gildirak, { passive: false });
  const yoqoldi = (e: Event) => { e.preventDefault(); hodisa.xato(); };
  d.addEventListener("webglcontextlost", yoqoldi);

  const olchov = new ResizeObserver(() => {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    gl.setSize(w, h, false); zarra.material.uniforms["eni"]!.value = h * gl.getPixelRatio(); kamera.aspect = w / h; kerak = true;
  });
  olchov.observe(el);

  // --- yurish
  let hozir: Nuqta = "a", navbat = 0;
  let yurish: { t0: number; dan: THREE.Vector3; ga: THREE.Vector3; y0: number; y1: number; p0: number; p1: number } | null = null;
  const tiniqlash = (n: Nuqta, nav: number) => yukla(n, "t").then((t) => { if (tirik && nav === navbat && hozir === n) { u.uA.value = t; kerak = true; } }, () => {});
  const xotira = () => { // faqat hozirgi nuqtaning tiniq surati saqlanadi
    for (const [k, v] of kesh) if (k.endsWith("t") && k[0] !== hozir) { kesh.delete(k); void v.then((t) => t.dispose()); }
  };
  const yur = (n: Nuqta) => {
    const nav = ++navbat;
    if (!xona.visible) {
      yukla(n, "k").then((t) => {
        if (!tirik || nav !== navbat) return;
        hozir = n; u.uA.value = t; u.pA.value.copy(joy(n)); kamera.position.copy(joy(n)); [yaw, pitch] = NUQTA[n].qara;
        if (el.clientWidth < el.clientHeight) yaw += 0.27; // tik telefonda stoldagi ochiq kitob ham ko'rinsin
        xona.visible = true; kerak = true; hodisa.yuklanmoqda(false); void tiniqlash(n, nav);
      }, () => tirik && hodisa.xato());
      return;
    }
    yukla(n, "k").then((t) => {
      if (!tirik || nav !== navbat) return;
      let y1 = NUQTA[n].qara[0];
      while (y1 - yaw > Math.PI) y1 -= 2 * Math.PI;
      while (y1 - yaw < -Math.PI) y1 += 2 * Math.PI;
      u.uB.value = t; u.pB.value.copy(joy(n)); vy = vp = 0; zoom = 1;
      const tez = matchMedia("(prefers-reduced-motion: reduce)").matches;
      yurish = { t0: performance.now() - (tez ? 1e5 : 0), dan: kamera.position.clone(), ga: joy(n), y0: yaw, y1, p0: pitch, p1: NUQTA[n].qara[1] };
      hozir = n;
    }, () => {});
  };

  const kadr = () => {
    if (!tirik) return;
    requestAnimationFrame(kadr);
    if (document.hidden) return;
    if (yurish) {
      const t = Math.min(1, (performance.now() - yurish.t0) / 1300), s = t * t * (3 - 2 * t);
      kamera.position.lerpVectors(yurish.dan, yurish.ga, s);
      yaw = THREE.MathUtils.lerp(yurish.y0, yurish.y1, s); pitch = THREE.MathUtils.lerp(yurish.p0, yurish.p1, s);
      u.uT.value = THREE.MathUtils.smoothstep(s, 0.25, 0.75);
      if (t === 1) { yurish = null; u.uA.value = u.uB.value; u.pA.value.copy(u.pB.value); u.uT.value = 0; xotira(); void tiniqlash(hozir, navbat); }
      kerak = true;
    } else if (!barmoq.size && Math.abs(vy) + Math.abs(vp) > 0.0002) { yaw += vy; pitch += vp; vy *= 0.92; vp *= 0.92; kerak = true; }
    for (const g of guruh.children) {
      const ich = g.userData["ich"] as THREE.Group, kerakli = g === ustida ? 0.09 : 0;
      if (Math.abs(ich.position.z - kerakli) > 0.001) { ich.position.z += (kerakli - ich.position.z) * 0.2; kerak = true; }
    }
    const hozirgi = performance.now();
    if (jonli && xona.visible && hozirgi - oxirgi > 32) { // sekundiga 30 kadr yetadi: telefon quvvati tejaladi
      zarra.visible = choy.visible = true; zarra.material.uniforms["vaqt"]!.value = choy.material.uniforms["vaqt"]!.value = hozirgi / 1000;
      choy.rotation.y = Math.atan2(kamera.position.x - choy.position.x, kamera.position.z - choy.position.z); kerak = true;
    }
    if (!kerak) return;
    kerak = false; oxirgi = hozirgi;
    pitch = THREE.MathUtils.clamp(pitch, -1.1, 1.1);
    // Tik telefonda ham, yotiq ekranda ham bir xil kenglikda ko'rinadi
    const eni = THREE.MathUtils.degToRad(kamera.aspect < 1 ? 52 : 82) / zoom;
    kamera.fov = Math.min(88, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(eni / 2) / kamera.aspect)));
    kamera.updateProjectionMatrix();
    kamera.rotation.set(pitch, yaw, 0);
    gl.render(sahna, kamera);
  };
  requestAnimationFrame(kadr);

  return {
    yur, kitoblar, davom,
    yop: () => {
      tirik = false; olchov.disconnect(); tashla.forEach((f) => f());
      for (const v of kesh.values()) void v.then((t) => t.dispose(), () => {});
      Object.values(qoliplar).forEach((g) => g.dispose()); soyaRasm.dispose(); yt.dispose(); yorliq.material.dispose(); for (const n of [xona, zarra, choy]) { n.geometry.dispose(); n.material.dispose(); }
      d.removeEventListener("webglcontextlost", yoqoldi);
      gl.dispose(); gl.forceContextLoss(); d.remove();
    },
  };
}

export default function Xona3D({ books, davom, onSelect, onDavom, onXato }: { books: Book[]; davom: Book | undefined; onSelect: (b: Book) => void; onDavom: () => void; onXato: () => void }) {
  const joy = useRef<HTMLDivElement>(null), b = useRef<Boshqaruv | null>(null);
  const [nuqta, setNuqta] = useState<Nuqta>("a");
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [katta, setKatta] = useState(false);
  const [bet, setBet] = useState(0);
  const amal = useRef({ onSelect, onDavom, onXato });
  amal.current = { onSelect, onDavom, onXato };
  const betlar = Math.max(1, Math.ceil(books.length / (SIGIM * 2))), hozirgi = Math.min(bet, betlar - 1);

  useEffect(() => {
    try {
      b.current = qur(joy.current!, { kitob: (k) => amal.current.onSelect(k), davom: () => amal.current.onDavom(), yuklanmoqda: setYuklanmoqda, xato: () => amal.current.onXato() });
      b.current.yur("a");
    } catch { amal.current.onXato(); }
    return () => { b.current?.yop(); b.current = null; };
  }, [katta]);
  useEffect(() => { b.current?.kitoblar(books.slice(hozirgi * SIGIM * 2, (hozirgi + 1) * SIGIM * 2)); }, [books, hozirgi, katta]);
  useEffect(() => { b.current?.davom(davom?.title ?? ""); }, [davom, katta]);

  const ichi = (
    <div className={katta ? "fixed inset-0 z-50 bg-[#1a120c]" : "relative h-[62vh] min-h-[400px] overflow-hidden rounded-2xl border bg-[#1a120c]"}>
      <div ref={joy} role="img" aria-label="3D kutubxona xonasi" className="absolute inset-0" />
      {yuklanmoqda && <p className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-white"><Loader2 className="h-5 w-5 animate-spin" /> Xona yuklanmoqda</p>}
      <button onClick={() => { setYuklanmoqda(true); setNuqta("a"); setKatta(!katta); }} aria-label={katta ? "Yopish" : "Butun ekran"}
        className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-xl bg-black/55 text-white hover:bg-black/75">{katta ? <X className="h-5 w-5" /> : <Maximize2 className="h-5 w-5" />}</button>
      <div className="absolute inset-x-2 bottom-[max(.5rem,env(safe-area-inset-bottom))] flex flex-col items-center gap-2">
        {betlar > 1 && (
          <button onClick={() => setBet((hozirgi + 1) % betlar)} className="min-h-10 rounded-xl bg-black/55 px-4 text-sm font-semibold text-white">Boshqa kitoblar, {hozirgi + 1}/{betlar}</button>
        )}
        <div className="flex max-w-full gap-1 rounded-2xl bg-black/55 p-1">
          {(Object.keys(NUQTA) as Nuqta[]).map((n) => (
            <button key={n} onClick={() => { setNuqta(n); b.current?.yur(n); }} aria-pressed={nuqta === n}
              className={`min-h-10 whitespace-nowrap rounded-xl px-2 text-[13px] font-semibold leading-tight min-[400px]:px-2.5 sm:px-4 sm:text-sm ${nuqta === n ? "bg-white text-neutral-900" : "text-white hover:bg-white/15"}`}>{NUQTA[n].nom}</button>
          ))}
        </div>
      </div>
    </div>
  );
  return katta ? createPortal(ichi, document.body) : ichi;
}
