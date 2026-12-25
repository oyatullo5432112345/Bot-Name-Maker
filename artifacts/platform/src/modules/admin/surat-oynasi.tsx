// Maktab suratini qo'yish: telefondan yoki kompyuterdan tanlanadi, barmoq bilan suriladi, yaqinlashtiriladi va shu ko'rinishda saqlanadi.
import { useEffect, useRef, useState, type PointerEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ImagePlus, Loader2, Trash2, ZoomIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { toast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { LAVHA_KALIT, maktabSurati, useLavhalar } from "@/lib/maktab-surati";
import { tasdiqla } from "@/lib/tasdiq";
import { showError } from "./school-types";

const EN = 1280, BOY = 720;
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
  const { w, h, ortiqX, ortiqY } = olcham(img, j, EN, BOY);
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.fillStyle = "#fff"; g.fillRect(0, 0, EN, BOY);
  g.drawImage(img, -ortiqX * j.x, -ortiqY * j.y, w, h);
}

export function SuratOynasi({ school, onClose }: { school: { id: number; nom: string }; onClose: () => void }) {
  const qc = useQueryClient();
  const { data } = useLavhalar();
  const versiya = data?.find((m) => m.id === school.id)?.rasm;
  const hozirgi = maktabSurati(school.id, versiya);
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
    try {
      await ish();
      await qc.invalidateQueries({ queryKey: LAVHA_KALIT });
      toast({ title: matn });
      onClose();
    } catch (e) { showError(e); setBand(false); }
  }
  const saqla = () => bajar(() => api(`/maktablar/${school.id}/rasm`, { method: "PUT", body: JSON.stringify({ rasm: tuval.current!.toDataURL("image/jpeg", 0.85) }) }), "Surat qo'yildi");
  async function olibTashla() {
    if (await tasdiqla({ savol: `${school.nom} surati olib tashlansinmi?`, matn: school.id === 3 ? "O'rniga saytdagi dastlabki surat turadi." : "O'rniga maktab stikeri turadi.", tugma: "Olib tashlash" }))
      void bajar(() => api(`/maktablar/${school.id}/rasm`, { method: "DELETE" }), "Surat olib tashlandi");
  }

  return (
    <Dialog open onOpenChange={(o) => { if (!o && !band) onClose(); }}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto" onInteractOutside={(e) => { if (img) e.preventDefault(); }}>
        <DialogHeader>
          <DialogTitle>{school.nom}: surati</DialogTitle>
          <DialogDescription>{img ? "Suratni surib, maktab nomini o'rtaga keltiring." : "Kirish sahifasida va shu maktabning bosh sahifasida ko'rinadi."}</DialogDescription>
        </DialogHeader>
        <input ref={fayl} type="file" accept="image/*" className="hidden" aria-label="Surat fayli" onChange={(e) => void tanla(e.target.files?.[0])} />
        {img ? (
          <>
            <canvas ref={tuval} width={EN} height={BOY} role="img" aria-label="Suratning saqlanadigan ko'rinishi"
              className="aspect-video w-full cursor-grab touch-none rounded-xl bg-muted active:cursor-grabbing"
              onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); tutgan.current = { x: e.clientX, y: e.clientY }; }}
              onPointerMove={sur} onPointerUp={() => { tutgan.current = null; }} onPointerCancel={() => { tutgan.current = null; }} />
            <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
              <ZoomIn className="h-5 w-5 shrink-0 text-muted-foreground" /><span className="sr-only">Yaqinlashtirish</span>
              <input type="range" min={1} max={3} step={0.02} value={joy.z} onChange={(e) => setJoy({ ...joy, z: Number(e.target.value) })} className="h-11 w-full accent-[hsl(var(--primary))]" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" className="h-11" disabled={band} onClick={() => fayl.current?.click()}>Boshqa surat</Button>
              <Button className="h-11" disabled={band} onClick={() => void saqla()}>{band && <Loader2 className="h-4 w-4 animate-spin" />} Saqlash</Button>
            </div>
          </>
        ) : (
          <>
            {hozirgi ? <img src={hozirgi} alt={`${school.nom} hozirgi surati`} className="aspect-video w-full rounded-xl object-cover object-top" />
              : <div className="grid aspect-video w-full place-items-center rounded-xl bg-[radial-gradient(circle_at_50%_60%,#e6f1ff,#9cc3f5)]"><img src={`${import.meta.env.BASE_URL}imagine/stiker-maktab.webp`} alt="" className="h-28" /></div>}
            <Button className="h-12" disabled={band} onClick={() => fayl.current?.click()}><ImagePlus className="h-5 w-5" /> {hozirgi ? "Suratni almashtirish" : "Surat tanlash"}</Button>
            {versiya && <Button variant="ghost" className="h-11 text-destructive hover:text-destructive" disabled={band} onClick={() => void olibTashla()}><Trash2 className="h-4 w-4" /> Suratni olib tashlash</Button>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
