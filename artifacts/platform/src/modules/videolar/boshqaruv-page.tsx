// Bosh admin: video yuklash, Instagram va YouTube havolasi, savol
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Eye, EyeOff, Loader2, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { BolimSarlavha, BoshRasm } from "@/components/bolim-sarlavha";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { api, API_BASE } from "@/lib/face";
import { useOrqaga } from "@/lib/orqaga";
import { tasdiqla } from "@/lib/tasdiq";
import { useBandlik } from "@/lib/yangilanish";

interface Video { id: number; sarlavha: string; instagram: string | null; youtube: string | null; fayl: string | null; soniya: number | null; savol: string | null; variantlar: string[]; javob: number | null; korinadi: boolean; kordi: number; togri: number }
interface Tanlangan { fayl: File; soniya: number; rasm: string | null; url: string }

/** Telefon ocha oladigan videomi, uzunligi va muqovasi */
function videoOqi(fayl: File): Promise<Tanlangan> {
  return new Promise((hal, rad) => {
    const v = document.createElement("video"), url = URL.createObjectURL(fayl);
    let bitdi = false;
    const tugat = (rasm: string | null) => { if (!bitdi) { bitdi = true; hal({ fayl, soniya: v.duration, rasm, url }); } };
    v.muted = true; v.playsInline = true; v.preload = "auto";
    v.onerror = () => { if (!bitdi) { bitdi = true; URL.revokeObjectURL(url); rad(new Error("Bu videoni ochib bo'lmadi. MP4 video tanlang.")); } };
    v.onloadedmetadata = () => {
      if (!Number.isFinite(v.duration) || !v.videoWidth) { v.onerror?.("" as never); return; }
      setTimeout(() => tugat(null), 5000); // muqova chiqmasa ham video yuklanadi
      v.currentTime = Math.min(1, v.duration / 2);
    };
    v.onseeked = () => {
      const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement("canvas");
      c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k);
      try { c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height); tugat(c.toDataURL("image/jpeg", 0.75)); } catch { tugat(null); }
    };
    v.src = url;
  });
}

async function yukla(f: File, foiz: (n: number) => void): Promise<string> {
  const { fayl, bolak, eng_katta } = await api<{ fayl: string; bolak: number; eng_katta: number }>("/videolar/fayl", { method: "POST" });
  if (f.size > eng_katta) throw new Error("Video 25 MB dan katta. Qisqartirib yoki siqib qayta yuklang.");
  for (let n = 0; n * bolak < f.size; n++) {
    for (let urinish = 0; ; urinish++) { // internet uzilsa shu bo'lak qayta ketadi
      try { await api(`/videolar/fayl/${fayl}/${n}`, { method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: f.slice(n * bolak, (n + 1) * bolak) }); break; }
      catch (e) { if (urinish >= 3 || (e as { status?: number }).status) throw e; await new Promise((h) => setTimeout(h, 1500 * (urinish + 1))); }
    }
    foiz(Math.min(100, Math.round(((n + 1) * bolak * 100) / f.size)));
  }
  return fayl;
}

function Forma({ eski, yop }: { eski: Video | null; yop: () => void }) {
  const qc = useQueryClient();
  const { toast } = useToast();
  const [m, setM] = useState({ sarlavha: eski?.sarlavha ?? "", instagram: eski?.instagram ?? "", youtube: eski?.youtube ?? "", savol: eski?.savol ?? "" });
  const [variantlar, setVariantlar] = useState([0, 1, 2].map((i) => eski?.variantlar[i] ?? "").concat(eski?.variantlar.slice(3) ?? []));
  const [javob, setJavob] = useState(eski?.javob ?? 0);
  const [yangi, setYangi] = useState<Tanlangan | null>(null), [band, setBand] = useState(false), [foiz, setFoiz] = useState(0), [tegdi, setTegdi] = useState(false);
  useBandlik(tegdi);
  useOrqaga(yop);
  useEffect(() => () => { if (yangi) URL.revokeObjectURL(yangi.url); }, [yangi]);
  const yoz = (k: keyof typeof m) => (e: { target: { value: string } }) => { setTegdi(true); setM({ ...m, [k]: e.target.value }); };
  const xato = (e: unknown) => toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message });
  const videoBor = !!yangi || !!eski?.fayl;

  const tanla = async (f?: File) => {
    if (!f) return;
    if (f.size > 25_000_000) { xato(new Error("Video 25 MB dan katta. Qisqartirib yoki siqib qayta yuklang.")); return; }
    setBand(true);
    try { setYangi(await videoOqi(f)); setTegdi(true); } catch (e) { xato(e); }
    setBand(false);
  };
  const saqla = async () => {
    setBand(true); setFoiz(0);
    try {
      const fayl = yangi ? await yukla(yangi.fayl, setFoiz) : eski?.fayl ?? null;
      // Bo'sh qoldirilgan javoblar tashlanadi, to'g'ri javob o'rni shunga qarab suriladi
      const toldi = variantlar.map((x, i) => ({ x: x.trim(), i })).filter((v) => v.x);
      await api(eski ? `/videolar/${eski.id}` : "/videolar", {
        method: eski ? "PUT" : "POST",
        body: JSON.stringify({ ...m, savol: videoBor ? m.savol : "", variantlar: toldi.map((v) => v.x), javob: toldi.findIndex((v) => v.i === javob), fayl, soniya: yangi ? Math.max(1, yangi.soniya) : eski?.soniya, rasm: yangi?.rasm ?? undefined }),
      });
      await qc.invalidateQueries({ queryKey: ["videolar"] });
      toast({ title: "Saqlandi" });
      yop();
    } catch (e) { xato(e); setBand(false); }
  };

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void saqla(); }}>
      <section className="space-y-4 rounded-2xl border bg-card p-4">
        <h2 className="text-lg font-bold">{eski ? "Videoni tahrirlash" : "Yangi video"}</h2>
        <div className="space-y-2"><Label htmlFor="v-nom">Sarlavha</Label><Input id="v-nom" className="h-12 text-base" maxLength={120} placeholder="Qisqa nom, masalan: Maktab telefonda" value={m.sarlavha} onChange={yoz("sarlavha")} /></div>
        <div className="space-y-2"><Label htmlFor="v-ig">Instagram havolasi</Label><Input id="v-ig" type="text" inputMode="url" autoCapitalize="off" className="h-12 text-base" placeholder="instagram.com/reel/..." value={m.instagram} onChange={yoz("instagram")} /></div>
        <div className="space-y-2"><Label htmlFor="v-yt">YouTube havolasi</Label><Input id="v-yt" type="text" inputMode="url" autoCapitalize="off" className="h-12 text-base" placeholder="youtu.be/..." value={m.youtube} onChange={yoz("youtube")} /></div>
      </section>

      <section className="space-y-4 rounded-2xl border bg-card p-4">
        <div><h2 className="text-lg font-bold">Savol uchun 3 tanga</h2><p className="text-sm leading-snug text-muted-foreground">Videoning o'zini yuklang va savol yozing. To'g'ri javob bergan o'quvchi 3 tanga oladi.</p></div>
        {videoBor && <video key={yangi?.url ?? eski?.fayl} src={yangi?.url ?? `${API_BASE}/videolar/fayl/${eski!.fayl}`} poster={yangi?.rasm ?? (yangi ? undefined : `${API_BASE}/videolar/rasm/${eski!.fayl}`)} controls playsInline preload="metadata" className="max-h-64 w-full rounded-xl bg-black object-contain" />}
        <Button asChild variant="outline" className="h-12 w-full text-base">
          <label className="cursor-pointer"><Upload className="h-5 w-5" /> {videoBor ? "Boshqa video tanlash" : "Video tanlash (25 MB gacha)"}<input type="file" accept="video/mp4,video/quicktime,.mp4,.mov" className="sr-only" disabled={band} onChange={(e) => { void tanla(e.target.files?.[0]); e.target.value = ""; }} /></label>
        </Button>
        {videoBor && (
          <>
            <div className="space-y-2"><Label htmlFor="v-savol">Savol</Label><Input id="v-savol" className="h-12 text-base" maxLength={300} value={m.savol} onChange={yoz("savol")} /></div>
            <fieldset className="space-y-2">
              <legend className="mb-2 text-sm font-medium">Javoblar (to'g'risini belgilang)</legend>
              {variantlar.map((x, i) => (
                <div key={i} className="flex gap-2">
                  <button type="button" aria-pressed={javob === i} aria-label={`${i + 1}-javob to'g'ri`} onClick={() => { setTegdi(true); setJavob(i); }} className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl border transition ${javob === i ? "border-emerald-600 bg-emerald-600 text-white" : "bg-background text-muted-foreground"}`}><Check className={`h-5 w-5 ${javob === i ? "" : "opacity-30"}`} /></button>
                  <Input aria-label={`${i + 1}-javob`} placeholder={`${i + 1}-javob`} className="h-12 min-w-0 text-base" maxLength={120} value={x} onChange={(e) => { setTegdi(true); setVariantlar(variantlar.map((y, k) => (k === i ? e.target.value : y))); }} />
                </div>
              ))}
              {variantlar.length < 4 && <Button type="button" variant="ghost" className="h-11" onClick={() => setVariantlar([...variantlar, ""])}><Plus className="h-4 w-4" /> Yana javob</Button>}
            </fieldset>
          </>
        )}
      </section>
      <div className="flex gap-2">
        <Button type="button" variant="outline" className="h-12 flex-1" disabled={band} onClick={yop}>Bekor qilish</Button>
        <Button type="submit" className="h-12 flex-1 text-base" disabled={band || !m.sarlavha.trim()}>{band && <Loader2 className="h-5 w-5 animate-spin" />} {band && yangi && foiz > 0 ? `${foiz}%` : "Saqlash"}</Button>
      </div>
    </form>
  );
}

export default function VideolarBoshqaruv() {
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data, error } = useQuery<Video[], Error>({ queryKey: ["videolar", "boshqaruv"], queryFn: () => api("/videolar/boshqaruv"), staleTime: 0 });
  const [ochiq, setOchiq] = useState<Video | "yangi" | null>(null);
  const amal = async (ish: () => Promise<unknown>) => {
    try { await ish(); await qc.invalidateQueries({ queryKey: ["videolar"] }); } catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
  };
  const ochir = async (v: Video) => {
    if (await tasdiqla({ savol: "Video o'chirilsinmi?", matn: "Video va savoli o'chadi. O'quvchilar olgan tangalar qoladi.", tugma: "O'chirish" })) await amal(() => api(`/videolar/${v.id}`, { method: "DELETE" }));
  };
  if (error) return <p role="alert" className="rounded-2xl border bg-card p-4 text-destructive">{error.message}</p>;
  return (
  <div className="flex flex-col gap-4 pb-12">
      <BolimSarlavha rasm="video" nom="Videolar" izoh="O'quvchilarning bosh sahifasida chiqadi" />
      {ochiq ? <Forma key={ochiq === "yangi" ? 0 : ochiq.id} eski={ochiq === "yangi" ? null : ochiq} yop={() => setOchiq(null)} /> : (
        <>
          <Button className="h-12 text-base min-[600px]:self-start min-[600px]:px-8" onClick={() => setOchiq("yangi")}><Plus className="h-5 w-5" /> Video qo'shish</Button>
          {!data ? <Loader2 className="mx-auto my-12 h-7 w-7 animate-spin text-muted-foreground" />
            : !data.length ? <div className="rounded-2xl border bg-card p-8 text-center"><BoshRasm rasm="video" /><p className="font-semibold">Hali video yo'q</p></div>
            : (
              <ul className="grid items-start gap-3 md:grid-cols-2 2xl:grid-cols-3">
                {data.map((v) => (
                  <li key={v.id} className="rounded-2xl border bg-card p-4">
                    <div className={`flex items-start gap-3 ${v.korinadi ? "" : "opacity-60"}`}>
                      {v.fayl && <img src={`${API_BASE}/videolar/rasm/${v.fayl}`} alt="" className="h-14 w-14 shrink-0 rounded-xl bg-muted object-cover" />}
                      <div className="min-w-0 flex-1">
                        <b className="line-clamp-2 break-words leading-snug">{v.sarlavha}</b>
                        <p className="mt-0.5 text-sm text-muted-foreground">{[v.instagram && "Instagram", v.youtube && "YouTube"].filter(Boolean).join(", ")}</p>
                        <p className="text-sm text-muted-foreground">{v.savol ? `${v.kordi} o'quvchi ko'rdi, ${v.togri} tasi to'g'ri javob berdi` : "Savolsiz"}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Button variant="outline" className="h-11 min-w-0 flex-1" onClick={() => setOchiq(v)}><Pencil className="h-4 w-4" /> Tahrirlash</Button>
                      <Button variant="outline" className="h-11 min-w-0 flex-1" onClick={() => void amal(() => api(`/videolar/${v.id}/korinish`, { method: "PUT", body: JSON.stringify({ korinadi: !v.korinadi }) }))}>{v.korinadi ? <><EyeOff className="h-4 w-4" /> Yashirish</> : <><Eye className="h-4 w-4" /> Ko'rsatish</>}</Button>
                      <Button variant="outline" size="icon" className="h-11 w-11 shrink-0 text-destructive" aria-label={`${v.sarlavha}: o'chirish`} onClick={() => void ochir(v)}><Trash2 className="h-4 w-4" /></Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
        </>
      )}
    </div>
  );
}
