// Ekrandagi o'zbekcha matnni ruschaga almashtiradi. Faqat ko'rinish o'zgaradi: ma'lumot, qidiruv va serverga ketadigan qiymatlar o'zbekcha qoladi.
// Lug'at alohida fayllarda va faqat rus tili tanlanganda yuklanadi. Lug'atda yo'q matn (ism, e'lon, savol) o'z holicha turadi.
import asosiy from "./asosiy.txt?raw";
import dars from "./dars.txt?raw";
import fanlar from "./fanlar.txt?raw";
import server from "./server.txt?raw";
import oyin from "./oyin.txt?raw";
import davomat from "./davomat.txt?raw";
import mezon from "./mezon.txt?raw";
import ariza from "./ariza.txt?raw";
import tolov from "./tolov.txt?raw";

interface Qolip { re: RegExp; kalit: string; ru: string; uzunlik: number }
const aniq = new Map<string, string>();
const kichik = new Map<string, string>();
const qoliplar: Qolip[] = [];

const tekis = (s: string) => s.replace(/[‘’ʻʼ`]/g, "'").replace(/\s+/g, " ").trim();

for (const qator of [asosiy, dars, fanlar, server, oyin, davomat, mezon, ariza, tolov].join("\n").split("\n")) {
  const i = qator.indexOf(" => ");
  if (qator.startsWith("#") || i < 0) continue;
  const uz = tekis(qator.slice(0, i)), ru = qator.slice(i + 4);
  if (!uz.includes("{0}")) { aniq.set(uz, ru); if (!kichik.has(uz.toLowerCase())) kichik.set(uz.toLowerCase(), ru); continue; }
  const bolaklar = uz.split(/\{\d\}/);
  // Qisqa qolip ("{0} kun") faqat raqamdan boshlangan qiymatga mos keladi, aks holda begona matnga tegib ketardi
  const qisqa = bolaklar.join("").replace(/[^A-Za-z]/g, "").length < 8 && !/[:,«"]/.test(uz);
  const re = uz.split(/(\{\d\})/).map((b) => (/^\{\d\}$/.test(b) ? (qisqa ? "(\\d\\S*)" : "(.+?)") : b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))).join("");
  qoliplar.push({ re: new RegExp(`^${re}$`), kalit: bolaklar.reduce((a, b) => (b.length > a.length ? b : a)), ru: raqamla(uz, ru), uzunlik: bolaklar.join("").length });
}
qoliplar.sort((a, b) => b.uzunlik - a.uzunlik);

/** O'zbekchadagi {n} tartibini regex guruhlari tartibiga keltiradi */
function raqamla(uz: string, ru: string): string {
  const tartib = [...uz.matchAll(/\{(\d)\}/g)].map((m) => m[1]);
  return ru.replace(/\{(\d)\}/g, (_, n: string) => `{${tartib.indexOf(n)}}`);
}

/** 1 ученик, 2 ученика, 5 учеников */
const shakl = (n: number, s: string[]) => { const y = n % 100, b = n % 10; return (y > 10 && y < 20 ? s[2] : b === 1 ? s[0] : b > 1 && b < 5 ? s[1] : s[2])!; };
const oxirgiSon = (s: string): number | null => { const m = /(\d[\d\s\u00a0]*)\D{0,2}$/.exec(s); return m ? Number(m[1]!.replace(/\D/g, "")) : null; };

function toldir(ru: string, qiymat: string[], oldin: () => number | null): string {
  let son: number | null = null;
  return ru.replace(/\{(\d)\}|\[([^\]]+)\]/g, (_, n: string | undefined, variant: string | undefined) => {
    if (n !== undefined) { const q = qiymat[Number(n)] ?? ""; son = oxirgiSon(q); return ozgartir(q) ?? q; }
    const s = variant!.split("|"), k = son ?? oldin();
    return k === null ? s[0]! : shakl(k, s);
  });
}

const OYLAR: Record<string, string> = { yanvar: "января", fevral: "февраля", mart: "марта", aprel: "апреля", may: "мая", iyun: "июня", iyul: "июля", avgust: "августа", sentabr: "сентября", oktabr: "октября", noyabr: "ноября", dekabr: "декабря" };
const oy = Object.keys(OYLAR).join("|");
const YILLI = new RegExp(`(\\d{4})-yil (\\d{1,2})-(${oy})(?![a-z'])`, "gi"), KUNLI = new RegExp(`(\\d{1,2})-(${oy})(?![a-z'])`, "gi");
const sanalar = (s: string) => s.replace(YILLI, (_, y: string, k: string, o: string) => `${k} ${OYLAR[o.toLowerCase()]} ${y}`).replace(KUNLI, (_, k: string, o: string) => `${k} ${OYLAR[o.toLowerCase()]}`);

function bitta(s: string, oldin: () => number | null): string | null {
  const a = aniq.get(s);
  if (a !== undefined) return toldir(a, [], oldin);
  const k = kichik.get(s.toLowerCase());
  if (k !== undefined) {
    const t = toldir(k, [], oldin);
    return s[0] === s[0]!.toLowerCase() ? t[0]!.toLowerCase() + t.slice(1) : s === s.toUpperCase() && s.length > 3 ? t.toUpperCase() : t[0]!.toUpperCase() + t.slice(1);
  }
  // "🔑 Kunlik kirish": oldidagi belgi joyida qoladi
  const belgi = /^([^\p{L}\p{N}"«({[+-]+)(.+)$/u.exec(s);
  if (belgi) { const t = bitta(belgi[2]!, oldin); return t === null ? null : belgi[1]! + t; }
  for (const q of qoliplar) {
    if (!s.includes(q.kalit)) continue;
    const m = q.re.exec(s);
    if (m) return toldir(q.ru, m.slice(1), oldin);
  }
  return null;
}

const xotira = new Map<string, string | null>();
/** Bitta matn: ruschasi yoki null (tarjimasi yo'q) */
export function ozgartir(xom: string, oldin: () => number | null = () => null): string | null {
  if (!/[a-z]/i.test(xom) || /[а-яё]/i.test(xom)) return null;
  const songa = /^\s*[a-z]/.test(xom); // kichik harfdan boshlansa oldidagi songa bog'liq bo'lishi mumkin, eslab qolinmaydi
  if (!songa && xotira.has(xom)) return xotira.get(xom)!;
  const s = tekis(xom);
  let t = bitta(s, oldin);
  if (t === null) {
    const d = sanalar(s);
    // "5-A sinf, 3-maktab", "25-dekabr, juma": bo'laklab
    const b = d.length < 120 ? d.split(/([,;:·•|]\s|\. )/) : [d];
    const n = b.length > 1 ? b.map((x, i) => (i % 2 ? x : bitta(x.trim(), oldin) ?? x)).join("") : d;
    t = n === s ? null : n;
  }
  const natija = t === null ? null : (/^\s*/.exec(xom)![0] && " ") + t + (/\s$/.test(xom) ? " " : "");
  if (!songa) { if (xotira.size > 5000) xotira.clear(); xotira.set(xom, natija); }
  return natija;
}

const ATRIBUT = ["placeholder", "title", "aria-label", "alt"];
const TASHQARI = "script,style,textarea,[contenteditable=true],[translate=no]";

function matn(n: Text) {
  const ota = n.parentElement;
  if (!n.data.trim() || !ota || ota.closest(TASHQARI)) return;
  const t = ota.dataset["ru"] ?? ozgartir(n.data, () => oxirgiSon((n.previousSibling ?? ota.previousSibling)?.textContent ?? ""));
  if (t !== null && t !== n.data) n.data = t;
}
function atributlar(e: Element) {
  for (const a of ATRIBUT) {
    const v = e.getAttribute(a), t = v && ozgartir(v);
    if (t && t !== v) e.setAttribute(a, t);
  }
}
function daraxt(ildiz: Node) {
  if (ildiz.nodeType === Node.TEXT_NODE) return matn(ildiz as Text);
  if (ildiz.nodeType !== Node.ELEMENT_NODE) return;
  atributlar(ildiz as Element);
  const w = document.createTreeWalker(ildiz, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  while (w.nextNode()) { const n = w.currentNode; if (n.nodeType === Node.TEXT_NODE) matn(n as Text); else atributlar(n as Element); }
}

export function boshla() {
  document.documentElement.lang = "ru";
  daraxt(document.body);
  new MutationObserver((l) => {
    for (const m of l) {
      if (m.type === "childList") m.addedNodes.forEach(daraxt);
      else if (m.type === "characterData") matn(m.target as Text);
      else atributlar(m.target as Element);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATRIBUT });
}
