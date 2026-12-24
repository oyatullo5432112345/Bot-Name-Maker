// Face ID kiosk uchun "kuzatuvchi": bir kadrda bir nechta yuz, tez harakat va yon burilishda
// ham barqaror tanish. Kadrlar orasida har bir yuzni kuzatamiz, ovozlarni yig'amiz,
// ikkita ishonchli kadr (yoki bitta juda aniq kadr) bo'lsa — tasdiqlaymiz.

import { distance, matchIndex, type Box, type FaceIndex, type FaceResult, type Person } from "@/lib/face";

export interface Track {
  id: number;
  box: Box;
  desc: Float32Array;
  prev: Float32Array | null; // shu yuzning oldingi kadrdagi izi (iz keskin o'zgargan bo'lsa — null)
  first: number; // birinchi ko'rilgan vaqt (ms)
  last: number; // oxirgi ko'rilgan vaqt
  described: number; // izi oxirgi marta hisoblangan vaqt
  frames: number;
  matched: boolean; // hech bo'lmasa bir marta ishonchli mos kelgan
  logins: { login: string; t: number }[]; // shu yuz uchun oxirgi mosliklar
  unknownShown: boolean;
}

const SAME_FACE = 0.55; // ikki kadrdagi iz shundan yaqin — bitta odam
let nextTrackId = 1;

function centerDist(a: Box, b: Box): number {
  return Math.hypot(a.x + a.width / 2 - (b.x + b.width / 2), a.y + a.height / 2 - (b.y + b.height / 2));
}

/**
 * Yangi kadrdagi yuzlarni oldingi kuzatuvlarga bog'laydi.
 * Asosiy belgi — yuz izining o'xshashligi (tez harakatda joy keskin o'zgarsa ham ishlaydi),
 * yordamchi belgi — kadrdagi joylashuv (bosh burilib iz o'zgarsa).
 * Natijasi ma'lum (`settled`) kuzatuv faqat izi bo'yicha davom etadi: joyi bir xil-u izi boshqa bo'lsa,
 * navbatdagi odam kelgan — unga yangi kuzatuv ochiladi, eskisi tugaydi.
 */
export function associate(prev: Track[], faces: FaceResult[], now: number, ttlMs = 1000, settled: (t: Track) => boolean = () => false): { tracks: Track[]; pairs: [FaceResult, Track][]; expired: Track[] } {
  let alive = prev.filter((t) => now - t.last <= ttlMs);
  const expired = prev.filter((t) => now - t.last > ttlMs);
  const cands: { fi: number; ti: number; cost: number }[] = [];
  faces.forEach((f, fi) =>
    alive.forEach((t, ti) => {
      const dd = distance(f.descriptor, t.desc);
      const cd = centerDist(f.box, t.box) / Math.max(f.box.width, t.box.width, 1);
      if (dd < SAME_FACE || (cd < 2.5 && dd < 0.75 && !settled(t))) cands.push({ fi, ti, cost: dd + 0.15 * cd });
    })
  );
  cands.sort((a, b) => a.cost - b.cost);
  const usedF = new Set<number>();
  const usedT = new Set<number>();
  const pairs: [FaceResult, Track][] = [];
  for (const c of cands) {
    if (usedF.has(c.fi) || usedT.has(c.ti)) continue;
    usedF.add(c.fi);
    usedT.add(c.ti);
    const t = alive[c.ti]!;
    const f = faces[c.fi]!;
    t.prev = distance(f.descriptor, t.desc) < SAME_FACE ? t.desc : null;
    t.box = f.box;
    t.desc = f.descriptor;
    t.last = now;
    t.described = now;
    t.frames++;
    pairs.push([f, t]);
  }
  const free = alive.filter((t, ti) => !usedT.has(ti) && settled(t));
  faces.forEach((f, fi) => {
    if (usedF.has(fi)) return;
    const gone = free.filter((t) => iou(t.box, f.box) > HELD_IOU);
    if (gone.length) {
      alive = alive.filter((t) => !gone.includes(t));
      expired.push(...gone);
    }
    const t: Track = {
      id: nextTrackId++,
      box: f.box,
      desc: f.descriptor,
      prev: null,
      first: now,
      last: now,
      described: now,
      frames: 1,
      matched: false,
      logins: [],
      unknownShown: false,
    };
    alive.push(t);
    pairs.push([f, t]);
  });
  return { tracks: alive, pairs, expired };
}

/** Ikki ramkaning ustma-ustligi: 0 — tegmaydi, 1 — bir xil */
export function iou(a: Box, b: Box): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / (a.width * a.height + b.width * b.height - w * h);
}

/** Kadrdagi bitta yuz bilan nima qilamiz: iz hisoblanadi (full) yoki tejaladi */
export interface FacePlan {
  box: Box;
  kind: "full" | "small" | "held" | "blurry";
  track: Track | null; // held va blurry uchun — shu joydagi kuzatuv
  sharp: number;
}

export interface PlanOpts {
  now: number;
  minFace: number;
  /** Natijasi ma'lum kuzatuv (tasdiqlangan yoki "Rad etildi" ko'rsatilayotgan) */
  settled: (t: Track) => boolean;
  sharpness: (b: Box) => number;
  /** Shu kamerada tanilgan yuzlarning odatdagi tiniqligi; 0 — hali noma'lum */
  sharpRef: number;
  /** Oldingi kadrda xira yuz tashlab ketilganmi (ketma-ket ikki marta tashlanmaydi) */
  skippedBlur: boolean;
}

const HELD_IOU = 0.5;
const HELD_MS = 1000; // tanilgan yuz ham shu vaqtdan uzoq tekshiruvsiz qolmaydi (o'rniga boshqa odam kelishi mumkin)
const BLUR_RATIO = 0.07; // odatdagi tiniqlikning shu ulushidan past — kadr yaroqsiz darajada xira

/**
 * Qaysi yuzlarga iz hisoblash kerak. Tanilgan yuz faqat yonida hali tanilmagan odam bo'lsa tejaladi:
 * yolg'iz tursa, har kadr tekshiriladi — navbatdagi o'quvchi uning o'rniga kelsa kechikmasin.
 */
export function planFrame(boxes: Box[], tracks: Track[], o: PlanOpts): FacePlan[] {
  const free = new Set(tracks);
  const plans = boxes.map((box): FacePlan => {
    if (box.width < o.minFace) return { box, kind: "small", track: null, sharp: 0 };
    let track: Track | null = null;
    let top = HELD_IOU;
    for (const t of free) {
      const v = iou(box, t.box);
      if (v > top) { top = v; track = t; }
    }
    if (track) free.delete(track);
    const held = !!track && o.settled(track) && o.now - track.described < HELD_MS;
    return { box, kind: held ? "held" : "full", track, sharp: 0 };
  });
  if (!plans.some((p) => p.kind === "full")) for (const p of plans) if (p.kind === "held") p.kind = "full";
  for (const p of plans) {
    if (p.kind !== "full") continue;
    p.sharp = o.sharpness(p.box);
    const settled = !!p.track && o.settled(p.track);
    if (!settled && !o.skippedBlur && p.sharp < o.sharpRef * BLUR_RATIO) p.kind = "blurry";
  }
  return plans;
}

const AREA_SCALE = 2.2; // qidiruv joyi yuzdan shuncha katta: kadrlar orasida yuz yarim eniga siljisa ham sig'adi
const AREA_IN_A_ROW = 2; // ko'pi bilan shuncha kadr ketma-ket; keyingisi to'liq — yangi kelgan odam ko'rinsin

/**
 * Keyingi kadrda yuzni qayerdan qidiramiz: oldingi kadrda bittagina, hali tanilmagan yuz bo'lsa —
 * faqat uning atrofidan. null — to'liq kadr.
 */
export function searchArea(boxes: Box[], tracks: Track[], o: {
  settled: (t: Track) => boolean; inARow: number; width: number; height: number;
}): Box | null {
  const b = boxes[0];
  if (boxes.length !== 1 || !b || o.inARow >= AREA_IN_A_ROW) return null;
  const t = tracks.find((x) => iou(x.box, b) > 0.9);
  if (!t || o.settled(t)) return null;
  const side = Math.round(Math.min(Math.max(b.width, b.height) * AREA_SCALE, o.width, o.height));
  const put = (mid: number, max: number) => Math.round(Math.max(0, Math.min(max - side, mid - side / 2)));
  return { x: put(b.x + b.width / 2, o.width), y: put(b.y + b.height / 2, o.height), width: side, height: side };
}

export interface FrameMatch<P extends Person> {
  face: FaceResult;
  p: P | null; // ishonchli mos kelgan odam (yoki null)
  d: number; // eng yaqin masofa
  gap: number; // ikkinchi eng yaqin (boshqa) odamgacha farq
  strong: boolean; // juda aniq — bitta kadr yetarli
}

/**
 * Kadrdagi har bir yuzni bazadan qidiradi.
 * Bir kadrda bitta odam ikki joyda bo'la olmaydi — eng yaqini qoladi.
 * Profil (|yaw| > 0.5) yoki chegaraga yaqin moslik "kuchli" hisoblanmaydi — 2 kadr kerak.
 */
export function matchFrame<P extends Person>(faces: FaceResult[], idx: FaceIndex<P>, threshold: number, margin: number): FrameMatch<P>[] {
  const res: FrameMatch<P>[] = faces.map((f) => {
    const { best, second } = matchIndex(f.descriptor, idx);
    const ok = !!best && best.d < threshold && second - best.d > margin;
    return {
      face: f,
      p: ok ? best!.p : null,
      d: best?.d ?? Infinity,
      gap: best ? second - best.d : 0,
      strong: ok && best!.d < threshold * 0.8 && Math.abs(f.yaw) < 0.5,
    };
  });
  const byLogin = new Map<string, number>();
  res.forEach((r, i) => {
    if (!r.p) return;
    const login = r.p.login;
    const j = byLogin.get(login);
    if (j === undefined) {
      byLogin.set(login, i);
      return;
    }
    const other = res[j]!;
    if (other.d <= r.d) {
      r.p = null;
      r.strong = false;
    } else {
      other.p = null;
      other.strong = false;
      byLogin.set(login, i);
    }
  });
  return res;
}

/**
 * Bitta kadr yetmagan yuz uchun: oldingi kadr bilan o'rtacha iz, o'sha chegara va farq bilan.
 * 60 kishining haqiqiy namunalarida: o'zini tanish 47–49 → 52, begonaga adashish ko'paymadi.
 * `taken` — shu kadrda boshqa yuzga berilgan odamlar.
 */
export function matchMerged<P extends Person>(face: FaceResult, prev: Float32Array, idx: FaceIndex<P>, threshold: number, margin: number, taken: ReadonlySet<string>): FrameMatch<P> | null {
  const descriptor = face.descriptor.map((v, i) => (v + prev[i]!) / 2);
  const m = matchFrame([{ ...face, descriptor }], idx, threshold, margin)[0]!;
  return m.p && !taken.has(m.p.login) ? { ...m, face, strong: false } : null;
}

/** Oxirgi ~1,5 soniyadagi ovozlar (har bir o'quvchi uchun) */
export class VoteBook {
  private m = new Map<string, { t: number; w: number }[]>();

  constructor(private windowMs = 1500) {}

  add(login: string, w: number, now: number): number {
    const arr = (this.m.get(login) ?? []).filter((v) => now - v.t < this.windowMs);
    arr.push({ t: now, w });
    this.m.set(login, arr);
    return arr.reduce((s, v) => s + v.w, 0);
  }

  clear(login: string): void {
    this.m.delete(login);
  }

  prune(now: number): void {
    for (const [k, arr] of this.m) {
      const a = arr.filter((v) => now - v.t < this.windowMs);
      if (a.length) this.m.set(k, a);
      else this.m.delete(k);
    }
  }
}
