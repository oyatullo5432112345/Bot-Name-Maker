// PDF bilan ishlash: ochish, sahifani chizish, matnini va mundarijasini olish. pdf.js faqat kitob ochilganda yuklanadi.
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import ishchi from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import type { PDFDocumentProxy } from "pdfjs-dist";

pdfjs.GlobalWorkerOptions.workerSrc = ishchi;

export interface Bob { nom: string; sahifa: number; ichki: boolean }
export interface Abzas { matn: string; sarlavha: boolean; t: number; p: number }
/** Sahifadagi bitta satr, joyi sahifaga nisbatan 0..1 */
export interface Satr { matn: string; t: number; p: number; x1: number; x2: number }

export class Kitob {
  private chizilgan = new Map<string, Promise<HTMLCanvasElement>>();
  private constructor(private doc: PDFDocumentProxy, readonly nisbat: number) {}
  get sahifalar() { return this.doc.numPages; }

  static async och(url: string, foiz: (f: number) => void): Promise<Kitob> {
    const ish = pdfjs.getDocument({ url, isEvalSupported: false });
    ish.onProgress = ({ loaded, total }: { loaded: number; total: number }) => { if (total) foiz(Math.min(100, Math.round((loaded / total) * 100))); };
    const doc = await ish.promise;
    const v = (await doc.getPage(1)).getViewport({ scale: 1 });
    return new Kitob(doc, v.height / v.width);
  }
  yop() { void this.doc.loadingTask.destroy(); }

  /** Sahifani rasmga chizadi. Oxirgi 12 tasi xotirada turadi, shuning uchun varaqlash kutmaydi */
  chiz(n: number, eni: number): Promise<HTMLCanvasElement> {
    const kalit = `${n}:${eni}`, bor = this.chizilgan.get(kalit);
    if (bor) { this.chizilgan.delete(kalit); this.chizilgan.set(kalit, bor); return bor; }
    const ish = (async () => {
      const page = await this.doc.getPage(n);
      const viewport = page.getViewport({ scale: eni / page.getViewport({ scale: 1 }).width });
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvasContext: canvas.getContext("2d", { alpha: false })!, viewport }).promise;
      return canvas;
    })();
    ish.catch(() => this.chizilgan.delete(kalit));
    this.chizilgan.set(kalit, ish);
    for (const k of this.chizilgan.keys()) { if (this.chizilgan.size <= 12) break; this.chizilgan.delete(k); }
    return ish;
  }

  private satrlar = new Map<number, Promise<{ qatorlar: { x: number; ox: number; y: number; h: number; matn: string }[]; eni: number; boyi: number }>>();
  private xomSatr(n: number) {
    const bor = this.satrlar.get(n);
    if (bor) return bor;
    const ish = (async () => {
      const page = await this.doc.getPage(n), [, , eni, boyi] = page.view as [number, number, number, number];
      const { items } = await page.getTextContent();
      const qatorlar: { x: number; ox: number; y: number; h: number; matn: string }[] = [];
      for (const it of items) {
        if (!("str" in it) || !it.str) continue;
        const x = it.transform[4] as number, y = it.transform[5] as number, h = it.height;
        const oxirgi = qatorlar[qatorlar.length - 1];
        if (oxirgi && (h === 0 || Math.abs(oxirgi.y - y) < Math.max(oxirgi.h, h) * 0.5)) { oxirgi.matn += it.str; oxirgi.h = Math.max(oxirgi.h, h); if (it.str.trim()) oxirgi.ox = Math.max(oxirgi.ox, x + it.width); }
        else if (it.str.trim()) qatorlar.push({ x, ox: x + it.width, y, h, matn: it.str });
      }
      return { qatorlar: qatorlar.filter((q) => !/^\s*\d{1,4}\s*$/.test(q.matn)), eni, boyi };
    })();
    ish.catch(() => this.satrlar.delete(n));
    this.satrlar.set(n, ish);
    return ish;
  }

  /** Marker uchun satrlar joyi */
  async satr(n: number): Promise<Satr[]> {
    const { qatorlar, eni, boyi } = await this.xomSatr(n);
    return qatorlar.map((q) => ({ matn: q.matn.trim(), t: 1 - (q.y + q.h * 0.95) / boyi, p: 1 - (q.y - q.h * 0.3) / boyi, x1: q.x / eni, x2: q.ox / eni }));
  }

  /** Sahifadagi abzaslar. Skaner qilingan kitobda matn bo'lmaydi: bo'sh ro'yxat qaytadi */
  async matn(n: number): Promise<Abzas[]> {
    // Sahifa raqami matnga kirmaydi
    const { qatorlar: toza, boyi } = await this.xomSatr(n);
    if (!toza.length) return [];
    const orta = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)] ?? 0;
    const boy = orta(toza.map((q) => q.h)), chap = Math.min(...toza.map((q) => q.x));
    const oraliq = orta(toza.slice(1).map((q, i) => toza[i]!.y - q.y).filter((d) => d > 0)) || boy * 1.4;
    const natija: Abzas[] = [];
    toza.forEach((q, i) => {
      const oldin = toza[i - 1], sarlavha = q.h > boy * 1.2, songgi = natija[natija.length - 1];
      const davomi = oldin && songgi && songgi.sarlavha === sarlavha && oldin.y - q.y < Math.max(oraliq, sarlavha ? q.h * 1.4 : 0) * 1.35 && oldin.y > q.y && (sarlavha || q.x - chap < boy * 0.6);
      const matn = q.matn.trim(), p = 1 - (q.y - q.h * 0.3) / boyi;
      if (!davomi) { natija.push({ matn, sarlavha, t: 1 - (q.y + q.h * 0.95) / boyi, p }); return; }
      songgi.p = p;
      songgi.matn += /[\u00AD-]$/.test(songgi.matn) ? matn : ` ${matn}`;
    });
    return natija.map((a) => ({ ...a, matn: a.matn.replace(/\u00AD/g, "").replace(/\s+/g, " ") }));
  }

  async mundarija(): Promise<Bob[]> {
    const natija: Bob[] = [];
    type Band = Awaited<ReturnType<PDFDocumentProxy["getOutline"]>>[number];
    const yur = async (bandlar: Band[], ichki: boolean) => {
      for (const b of bandlar) {
        const joy = typeof b.dest === "string" ? await this.doc.getDestination(b.dest) : b.dest;
        const ref = joy?.[0] as Parameters<PDFDocumentProxy["getPageIndex"]>[0] | undefined;
        if (ref) await this.doc.getPageIndex(ref).then((i) => natija.push({ nom: b.title, sahifa: i + 1, ichki }), () => {});
        if (!ichki && b.items?.length) await yur(b.items as Band[], true);
      }
    };
    await yur((await this.doc.getOutline()) ?? [], false);
    return natija;
  }
}
