// O'yinlar oroli: hamma o'yin bitta 3D dunyoda, har biri alohida bino. Bola yo'l bo'ylab yurib, binoga kiradi.
//   Orol Blender'da chizilgan (scripts/oyin-oroli), yorug'lik va soyalar bitta rasmga pishirilgan, shuning uchun oddiy telefonda ham yengil.
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import * as THREE from "three";

export type Joy = { id: string; nom: string; /** Bino ustidagi belgi: yulduzlar soni yoki qulf */ belgi: string; yopiq: boolean };
interface Qism { nom: string; asl: [number, number, number]; m: number; n: number; i: number }
/** O'simlik: nomi, joyi (x, y, z) va kattaligi */
type Osimlik = [string, number, number, number, number];
interface Bosh { osim: Osimlik[]; qismlar: Qism[]; yol: [number, number][]; joylar: Record<string, [number, number]> }
interface Boshqaruv { bor: (id: string) => void; joylar: (j: Joy[]) => void; yop: () => void }

const MANZIL = `${import.meta.env.BASE_URL}orol/`;
const NASHR = "v2"; // orol qayta pishirilsa oshiriladi: rasm va shakl bir-biriga mos bo'lishi shart
const QIYA = THREE.MathUtils.degToRad(40), BALAND = 4.2;

const SHOVQIN = `float h(vec2 v){ v=fract(v*vec2(.1031,.1130)); v+=dot(v,v.yx+33.33); return fract((v.x+v.y)*v.y); }
float n(vec2 v){ vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }`;
const DENGIZ_V = "varying vec2 p; varying vec3 q; void main(){ p=position.xy; vec4 w=modelMatrix*vec4(position,1.); q=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }";
// Qirg'oq shakli orol bilan bir xil formula. Sayozda qum va yorug'lik to'ri ko'rinadi, ko'pik qirg'oqqa kelib qaytadi, quyosh to'lqinda yaltiraydi
const DENGIZ_F = `uniform float t; varying vec2 p; varying vec3 q;
${SHOVQIN}
float to(vec2 v){ return n(v*.55+vec2(t*.16,t*.09))*.9+n(v*1.35-vec2(t*.21,-t*.13))*.45+n(v*3.1+vec2(-t*.33,t*.28))*.2; }
float tor(vec2 v){ float a=abs(n(v*1.5+vec2(t*.22,t*.1))-.5), b=abs(n(v*1.7-vec2(t*.17,-t*.2)+9.)-.5); return pow(1.-min(1.,(a+b)*2.2),4.); }
void main(){ vec2 u=p/vec2(17.2,14.4); float a=atan(u.y,u.x), d=length(u)/(1.+.055*sin(3.*a+.6)+.035*sin(5.*a+2.)+.02*sin(9.*a));
  float e=.09, w=to(p); vec3 N=normalize(vec3((w-to(p+vec2(e,0.)))/e*.34,1.,-(w-to(p+vec2(0.,e)))/e*.34)); vec3 V=normalize(q);
  float chuq=smoothstep(1.03,1.42,d+.035*(n(p*.35)-.5));
  vec3 qum=vec3(.86,.78,.56)*(.92+.16*n(p*2.3+N.xz*2.)); qum+=vec3(.30,.32,.24)*tor(p+N.xz*1.5);
  vec3 c=mix(mix(qum,vec3(.30,.78,.76),.55+.45*smoothstep(1.03,1.13,d)),vec3(.05,.47,.62),chuq); c=mix(c,vec3(.025,.30,.50),smoothstep(1.35,2.5,d)); c+=vec3(.10,.13,.10)*tor(p*.8)*(1.-chuq);
  float fr=.03+.97*pow(1.-max(dot(N,V),0.),5.); c=mix(c,vec3(.72,.86,.96),clamp(fr*1.7,0.,.6)); c*=.93+.16*(w-.55);
  vec3 H=normalize(V+normalize(vec3(-.45,.68,.58))); float y=pow(max(dot(N,H),0.),260.); c+=vec3(1.,.95,.82)*y*1.5;
  float k=d+.010*sin(a*23.+t*.5)+.016*(n(p*1.2+t*.1)-.5), kel=.018*sin(t*.55+3.*n(vec2(a*3.,1.)));
  float zich=.45+.55*n(p*5.5+vec2(t*.25,-t*.2)); float f1=smoothstep(.019,.001,abs(k-1.050-kel))*zich, f2=smoothstep(.013,.0,abs(k-1.105-kel*1.6))*smoothstep(.45,.75,n(p*2.6-t*.12))*.55;
  c=mix(c,vec3(.97,.99,1.),clamp(f1+f2,0.,.9));
  c*=1.-.14*smoothstep(.52,.78,n(p*vec2(.085,-.085)+vec2(t*.022,t*.012)));
  gl_FragColor=vec4(c,1.); }`;
// Pishgan rasm ustiga: suzib o'tayotgan bulut soyasi; yerda maysa va qumning mayda tuzilishi
const jonla = (m: THREE.Material, vaqt: { value: number }, tuzilish?: THREE.Texture) => {
  m.onBeforeCompile = (s) => {
    s.uniforms.t = vaqt; if (tuzilish) s.uniforms.tz = { value: tuzilish };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 dunyo;").replace("#include <project_vertex>", "#include <project_vertex>\n#ifdef USE_INSTANCING\n dunyo=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;\n#else\n dunyo=(modelMatrix*vec4(transformed,1.)).xyz;\n#endif");
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 dunyo; uniform float t; ${tuzilish ? "uniform sampler2D tz;" : ""}\n${SHOVQIN}`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        ${tuzilish ? "{ vec2 u=dunyo.xz; vec3 a=texture2D(tz,u*.42).rgb, b=texture2D(tz,vec2(u.y,-u.x)*.17+.3).rgb; float yashil=smoothstep(.0,.05,diffuseColor.g-diffuseColor.r); float g=mix(a.g,a.r*.62+b.r*.38,yashil); diffuseColor.rgb*=mix(1.,g*2.,mix(.30,.95,yashil)); }" : ""}
        diffuseColor.rgb*=1.-.17*smoothstep(.52,.78,n(dunyo.xz*.085+vec2(t*.022,t*.012)));`);
  };
  m.customProgramCacheKey = () => (tuzilish ? "yer" : "oddiy");
};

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

/** Daraxt, buta va gullar: kamera burchagida olingan suratlar, hammasi bitta chaqiruvda chiziladi va shabadada tebranadi */
function osimliklar(royxat: Osimlik[], kesim: Record<string, number[]>, rasm: THREE.Texture, vaqt: { value: number }, tinch: boolean, tashla: { dispose: () => void }[]) {
  const pos: number[] = [], uv: number[] = [], tol: number[] = [], ind: number[] = [];
  for (const [nom, x, y, z, k] of [...royxat].sort((a, b) => b[3] - a[3])) { // yaqindagisi avval: orqadagisi ortiqcha chizilmaydi
    const q = kesim[nom];
    if (!q) continue;
    const [u, v, uw, vh, ox, oy, w, h] = q as [number, number, number, number, number, number, number, number], i = pos.length / 3, faza = (x * 0.7 + z * 0.4) % 6.28, kuch = nom[0] === "g" ? 0.012 : 0.022;
    for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) { pos.push(x + (ox + a * w) * k, y + (oy + c * h) * k, z); uv.push(u + a * uw, v + c * vh); tol.push(Math.max(0, oy + c * h) * k * kuch, faza); }
    ind.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("tol", new THREE.Float32BufferAttribute(tol, 2)); g.setIndex(ind);
  rasm.colorSpace = THREE.SRGBColorSpace; rasm.anisotropy = 2;
  const m = new THREE.MeshBasicMaterial({ map: rasm, alphaTest: 0.32, alphaToCoverage: true, side: THREE.DoubleSide });
  jonla(m, vaqt);
  const asl = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { asl.call(m, s, r); if (!tinch) s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 tol; uniform float t;").replace("#include <begin_vertex>", "#include <begin_vertex>\n transformed.x+=tol.x*(sin(t*1.5+tol.y)+.5*sin(t*3.1+tol.y*2.));"); };
  m.customProgramCacheKey = () => "osimlik";
  tashla.push(g, m);
  return new THREE.Mesh(g, m);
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
  const rasm = (nom: string) => new THREE.TextureLoader().loadAsync(`${MANZIL}${nom}?${NASHR}`);
  Promise.all([yukla(), rasm(`orol-${katta ? "t" : "k"}.webp`), rasm("osimlik.webp"), rasm("yer.webp"), fetch(`${MANZIL}osimlik.json?${NASHR}`).then((r) => r.json() as Promise<Record<string, number[]>>)]).then(([{ bosh: b, shakl }, rang, barg, tuzilish, kesim]) => {
    shakl.forEach((g) => tashla.push(g)); tashla.push(rang, barg, tuzilish);
    if (!tirik) { tashla.forEach((x) => x.dispose()); return; }
    rang.colorSpace = THREE.SRGBColorSpace; rang.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy());
    const mat = new THREE.MeshBasicMaterial({ map: rang });
    const ikki = new THREE.MeshBasicMaterial({ map: rang, side: THREE.DoubleSide });
    const soyaRasm = (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d")!, r = x.createRadialGradient(32, 32, 4, 32, 32, 30); r.addColorStop(0, "rgba(20,14,8,.55)"); r.addColorStop(1, "rgba(20,14,8,0)"); x.fillStyle = r; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
    const soya = new THREE.MeshBasicMaterial({ map: soyaRasm, transparent: true, depthWrite: false });
    tuzilish.wrapS = tuzilish.wrapT = THREE.RepeatWrapping; tuzilish.anisotropy = 4;
    const zamin = new THREE.MeshBasicMaterial({ map: rang });
    jonla(mat, vaqt); jonla(zamin, vaqt, tuzilish);
    tashla.push(mat, ikki, zamin, soyaRasm, soya);
    const yasa = (nom: string) => { const o = new THREE.Mesh(shakl.get(nom)!, nom === "yer" ? mat : ikki); o.scale.setScalar(b.qismlar.find((q) => q.nom === nom)!.m); return o; };
    const asl = (nom: string) => b.qismlar.find((q) => q.nom === nom)!.asl;
    sahna.add(yasa("yer")); const z = yasa("zamin"); z.material = zamin; sahna.add(z);
    sahna.add(osimliklar(b.osim, kesim, barg, vaqt, tinch, tashla));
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
