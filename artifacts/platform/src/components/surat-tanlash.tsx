// Surat qo'yish oynasi (maktab, sinf, profil): telefondan yoki kompyuterdan tanlanadi, barmoq bilan suriladi, yaqinlashtiriladi va shu ko'rinishda saqlanadi.
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from "react";
import { ImagePlus, Loader2, Trash2, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { tasdiqla } from "@/lib/tasdiq";

const chek = (n: number) => Math.min(1, Math.max(0, n));

/** Suratning ramkadagi joyi: x va y 0–1 (qaysi chetiga yaqin), z yaqinlashtirish */
interface Joy { x: number; y: number; z: number }
const BOSH: Joy = { x: 0.5, y: 0.3, z: 1 };

function olcham(img: HTMLImageElement, j: Joy, en: number, boy: number) {
  const s = Math.max(en / img.naturalWidth, boy / img.naturalHeight) * j.z;
  const w = img.naturalWidth * s, h = img.naturalHeight * s;
  return { w, h, ortiqX: w - en, ortiqY: h - boy };
}

function chiz(c: HTMLCanvasElement, img: HTMLImageElement, j: Joy) {
  const EN = c.width, BOY = c.height;
  const { w, h, ortiqX, ortiqY } = olcham(img, j, EN, BOY);
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.fillStyle = "#fff"; g.fillRect(0, 0, EN, BOY);
  g.drawImage(img, -ortiqX * j.x, -ortiqY * j.y, w, h);
}

/** JPEG data URL: hajmi chegaradan oshsa, sifati biroz pasaytiriladi */
function jpeg(c: HTMLCanvasElement, eng: number): string {
  let url = "";
  for (let q = 0.85; q > 0.3; q -= 0.1) { url = c.toDataURL("image/jpeg", q); if (url.length * 0.75 < eng) break; }
  return url;
}

export interface SuratTanlashProps {
  nom: string; izoh: string; maslahat: string;
  /** Hozirgi surat manzili; bo'lmasa `bosh` ko'rsatiladi */
  hozirgi?: string | null; bosh: ReactNode;
  en: number; boy: number;
  /** Baytlarda eng katta hajm */
  eng: number;
  doira?: boolean;
  saqla: (rasm: string) => Promise<unknown>;
  olibTashla?: { matn: string; bajar: () => Promise<unknown> } | false;
  onClose: () => void;
}

export function SuratTanlash({ nom, izoh, maslahat, hozirgi, bosh, en, boy, eng, doira, saqla, olibTashla, onClose }: SuratTanlashProps) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [joy, setJoy] = useState<Joy>(BOSH);
  const [band, setBand] = useState(false);
  const fayl = useRef<HTMLInputElement>(null), tuval = useRef<HTMLCanvasElement>(null);
  const tutgan = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => { if (img && tuval.current) chiz(tuval.current, img, joy); }, [img, joy]);

  async function tanla(f: File | undefined) {
    if (!f) return;
    const url = URL.createObjectURL(f);
    const i = new Image();
    i.src = url;
    try { await i.decode(); setJoy(BOSH); setImg(i); }
    catch { toast({ variant: "destructive", title: "Bu suratni ochib bo'lmadi", description: "JPG yoki PNG surat tanlang." }); }
    finally { URL.revokeObjectURL(url); if (fayl.current) fayl.current.value = ""; }
  }

  function sur(e: PointerEvent<HTMLCanvasElement>) {
    const old = tutgan.current;
    if (!old || !img) return;
    const r = e.currentTarget.getBoundingClientRect();
    const { ortiqX, ortiqY } = olcham(img, joy, r.width, r.height);
    const dx = e.clientX - old.x, dy = e.clientY - old.y;
    tutgan.current = { x: e.clientX, y: e.clientY };
    setJoy((j) => ({ ...j, x: ortiqX > 1 ? chek(j.x - dx / ortiqX) : j.x, y: ortiqY > 1 ? chek(j.y - dy / ortiqY) : j.y }));
  }

  async function bajar(ish: () => Promise<unknown>, matn: string) {
    setBand(true);
    try { await ish(); toast({ title: matn }); onClose(); }
    catch (e) { toast({ variant: "destructive", title: "Bajarilmadi", description: (e as Error).message }); setBand(false); }
  }
  async function ochir() {
    if (olibTashla && await tasdiqla({ savol: "Surat olib tashlansinmi?", matn: olibTashla.matn, tugma: "Olib tashlash" }))
      void bajar(olibTashla.bajar, "Surat olib tashlandi");
  }
  const shakl = doira ? "mx-auto max-w-64 rounded-full" : "rounded-xl";
  const nisbat = { aspectRatio: `${en} / ${boy}` };

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !band) onClose(); }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto" onInteractOutside={(e) => { if (img) e.preventDefault(); }}>
        <DialogHeader>
          <DialogTitle>{nom}</DialogTitle>
          <DialogDescription>{img ? maslahat : izoh}</DialogDescription>
        </DialogHeader>
        <input ref={fayl} type="file" accept="image/*" className="hidden" aria-label="Surat fayli" onChange={(e) => void tanla(e.target.files?.[0])} />
        {img ? (
          <>
            <canvas ref={tuval} width={en} height={boy} style={nisbat} role="img" aria-label="Suratning saqlanadigan ko'rinishi"
              className={`w-full cursor-grab touch-none bg-muted active:cursor-grabbing ${shakl}`}
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); tutgan.current = { x: e.clientX, y: e.clientY }; }}
              onPointerMove={sur} onPointerUp={() => { tutgan.current = null; }} onPointerCancel={() => { tutgan.current = null; }} />
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
              <ZoomIn className="h-5 w-5 shrink-0 text-muted-foreground" /><span className="sr-only">Yaqinlashtirish</span>
              <input type="range" min={1} max={3} step={0.02} value={joy.z} onChange={(e) => setJoy({ ...joy, z: Number(e.target.value) })} className="h-11 w-full accent-[hsl(var(--primary))]" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="h-11" disabled={band} onClick={() => fayl.current?.click()}>Boshqa surat</Button>
              <Button className="h-11" disabled={band} onClick={() => void bajar(() => saqla(jpeg(tuval.current!, eng)), "Surat qo'yildi")}>{band && <Loader2 className="h-4 w-4 animate-spin" />} Saqlash</Button>
            </div>
          </>
        ) : (
          <>
            {hozirgi ? <img src={hozirgi} alt="Hozirgi surat" style={nisbat} className={`w-full object-cover object-top ${shakl}`} />
              : <div style={nisbat} className={`grid w-full place-items-center bg-[radial-gradient(circle_at_50%_60%,#e6f1ff,#9cc3f5)] ${shakl}`}>{bosh}</div>}
            <Button className="h-12" disabled={band} onClick={() => fayl.current?.click()}><ImagePlus className="h-5 w-5" /> {hozirgi ? "Suratni almashtirish" : "Surat tanlash"}</Button>
            {olibTashla && <Button variant="ghost" className="h-11 text-destructive hover:text-destructive" disabled={band} onClick={() => void ochir()}><Trash2 className="h-4 w-4" /> Suratni olib tashlash</Button>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
