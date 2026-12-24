// Maktab qurilmalari: Face ID plansheti va turniket bor-yo'qligi, qurilma qo'shish, kaliti va oxirgi hodisalar. Turniketga buyruq yuborilmaydi.
import { useCallback, useEffect, useState } from "react";
import { DoorOpen, FileSpreadsheet, KeyRound, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Eslatma, Sorov, Tanlov } from "@/components/forma";
import { API_BASE, api, authHeaders } from "@/lib/face";
import { Creds } from "./school-dialogs";
import { post, showError, type School } from "./school-types";

interface Qurilma { id: string; nom: string; yonalish: "kirish" | "chiqish" | "ikkala"; faol: boolean; oxirgi_signal: string | null; aloqada: boolean }
interface Hodisa { id: number; qurilma: string; tur: string; vaqt: string; shaxs: string; xato: boolean; natija: string }
const YONALISH = { ikkala: "Kirish va chiqish", kirish: "Faqat kirish", chiqish: "Faqat chiqish" } as const;
const TUR: Record<string, string> = { kirish: "Kirdi", chiqish: "Chiqdi", nomalum: "O'tdi" };
const payt = (iso: string) => new Date(iso).toLocaleString("ru-RU", { timeZone: "Asia/Tashkent", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

export function TurniketDialog({ school, onClose, onSaved }: { school: School; onClose: () => void; onSaved: () => Promise<void> }) {
  const [bor, setBor] = useState(!!school.turniket_bor);
  const [planshet, setPlanshet] = useState(!!school.planshet_bor);
  const [malumot, setMalumot] = useState<{ qurilmalar: Qurilma[]; hodisalar: Hodisa[]; davomat: boolean } | null>(null);
  const [forma, setForma] = useState(false);
  const [nom, setNom] = useState("");
  const [yonalish, setYonalish] = useState<Qurilma["yonalish"]>("ikkala");
  const [kalit, setKalit] = useState("");
  const [yangila, setYangila] = useState<Qurilma | null>(null);
  const [band, setBand] = useState(false);

  const yukla = useCallback(async () => {
    try { setMalumot(await api(`/maktablar/${school.id}/turniketlar`)); } catch (e) { showError(e); }
  }, [school.id]);
  useEffect(() => { void yukla(); }, [yukla]);

  async function bajar(ish: () => Promise<unknown>) {
    setBand(true);
    try { await ish(); await yukla(); } catch (e) { showError(e); }
    setBand(false);
  }
  const belgila = (v: boolean) => bajar(async () => {
    await api(`/maktablar/${school.id}/turniket`, post({ bor: v }));
    setBor(v);
    await onSaved();
  });
  const belgilaPlanshet = (v: boolean) => bajar(async () => {
    await api(`/maktablar/${school.id}/planshet`, post({ bor: v }));
    setPlanshet(v);
    await onSaved();
  });
  const qosh = () => bajar(async () => {
    const { token } = await api<{ token: string }>(`/maktablar/${school.id}/turniketlar`, post({ nom, yonalish }));
    setKalit(token); setForma(false); setNom(""); setBor(true);
    await onSaved();
  });
  const davomat = (yoq: boolean) => bajar(() => api(`/maktablar/${school.id}/turniket-davomat`, post({ yoq })));
  const raqamlar = () => bajar(async () => {
    const r = await fetch(`${API_BASE}/maktablar/${school.id}/turniket-raqamlar`, { method: "POST", headers: authHeaders() });
    if (!r.ok) throw new Error(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? "Yuklab bo'lmadi");
    const url = URL.createObjectURL(await r.blob());
    const a = Object.assign(document.createElement("a"), { href: url, download: `turniket_raqamlari_${school.id}.xlsx` });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  });
  const yangiKalit = (q: Qurilma) => bajar(async () => setKalit((await api<{ token: string }>(`/turniketlar/${q.id}/kalit`, post())).token));

  const manzil = `${window.location.origin}/api/turniket/hodisa`;
  return (
    <>
      <Dialog open onOpenChange={(o) => { if (!o) onClose(); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto [&>*]:min-w-0" onInteractOutside={(e) => { if (kalit) e.preventDefault(); }}>
          <DialogHeader>
            <DialogTitle>{school.nom}: qurilmalar</DialogTitle>
            <DialogDescription>Bu maktab eshigida nima turibdi va davomat undan yozilsinmi.</DialogDescription>
          </DialogHeader>

          {kalit ? (
            <>
              <Eslatma tus="sariq">Manzilni hozir saqlang. Oyna yopilgach u qayta ko'rsatilmaydi.</Eslatma>
              <Creds rows={[["Manzil", `${manzil}/${kalit}`]]} />
              <p className="text-sm text-muted-foreground">Shu manzilni turniket sozlamasidagi hodisa yuborish (HTTP Listening) bo'limiga yozing.</p>
              <Button className="h-11" onClick={() => setKalit("")}>Saqlab oldim</Button>
            </>
          ) : (
            <>
              <label className="flex min-h-12 items-center justify-between gap-3 rounded-xl border px-4 py-2 font-medium">
                Face ID plansheti bor
                <Switch checked={planshet} disabled={band} onCheckedChange={(v) => void belgilaPlanshet(v)} />
              </label>
              <label className="flex min-h-12 items-center justify-between gap-3 rounded-xl border px-4 py-2 font-medium">
                Turniket bor
                <Switch checked={bor} disabled={band} onCheckedChange={(v) => void belgila(v)} />
              </label>

              {!malumot ? <Loader2 className="mx-auto my-4 h-6 w-6 animate-spin text-muted-foreground" /> : bor && (
                <>
                  {malumot.qurilmalar.length > 0 && (
                    <ul className="divide-y rounded-xl border">
                      {malumot.qurilmalar.map((q) => (
                        <li key={q.id} className="space-y-2 p-4">
                          <div className="flex items-center gap-3">
                            <DoorOpen className="h-5 w-5 shrink-0 text-primary" />
                            <div className="min-w-0 flex-1">
                              <p className="break-words font-medium">{q.nom}</p>
                              <p className="text-sm text-muted-foreground">{YONALISH[q.yonalish]}</p>
                            </div>
                            <Switch checked={q.faol} disabled={band} aria-label={`${q.nom}: ishlaydi`}
                              onCheckedChange={(faol) => void bajar(() => api(`/turniketlar/${q.id}`, { method: "PATCH", body: JSON.stringify({ faol }) }))} />
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-sm ${q.aloqada ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}>
                              {!q.faol ? "O'chirib qo'yilgan" : q.aloqada ? "Aloqada" : q.oxirgi_signal ? `Oxirgi aloqa: ${payt(q.oxirgi_signal)}` : "Hali ulanmagan"}
                            </span>
                            <Button variant="ghost" className="h-11" disabled={band} onClick={() => setYangila(q)}><KeyRound className="h-4 w-4" /> Yangi manzil</Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}

                  {forma ? (
                    <form className="space-y-3 rounded-xl border p-4" onSubmit={(e) => { e.preventDefault(); void qosh(); }}>
                      <div className="space-y-1.5"><Label htmlFor="t-nom">Turniket nomi</Label>
                        <Input id="t-nom" className="h-11" maxLength={60} placeholder="Asosiy eshik" value={nom} onChange={(e) => setNom(e.target.value)} /></div>
                      <div className="space-y-1.5"><Label>Yo'nalishi</Label>
                        <Tanlov nom="Yo'nalishi" qiymat={yonalish} tanla={(v) => setYonalish(v)} variantlar={Object.entries(YONALISH) as [Qurilma["yonalish"], string][]} /></div>
                      <Button type="submit" className="h-11 w-full" disabled={band || !nom.trim()}>{band && <Loader2 className="h-4 w-4 animate-spin" />} Qo'shish</Button>
                    </form>
                  ) : <Button variant="outline" className="h-11" onClick={() => setForma(true)}><Plus className="h-4 w-4" /> Turniket qo'shish</Button>}

                  {malumot.qurilmalar.length > 0 && (
                    <section className="space-y-3 rounded-xl border p-4">
                      <label className="flex min-h-11 items-center justify-between gap-3 font-medium">
                        O'tganlar davomatga yozilsin
                        <Switch checked={malumot.davomat} disabled={band} onCheckedChange={(v) => void davomat(v)} />
                      </label>
                      <p className="text-sm text-muted-foreground">Birinchi o'tish "keldi", darslar tugagandan keyingi chiqish "ketdi" bo'ladi. Tanaffusda chiqib kirganlar hisobga olinmaydi.</p>
                      <Button variant="outline" className="h-11 w-full" disabled={band} onClick={() => void raqamlar()}><FileSpreadsheet className="h-4 w-4" /> Raqamlar ro'yxati (Excel)</Button>
                      <p className="text-sm text-muted-foreground">Turniketga odam qo'shilganda "Employee ID" ga shu ro'yxatdagi raqam yoziladi. Kirish IDsini yozmang.</p>
                    </section>
                  )}

                  {malumot.hodisalar.length > 0 && (
                    <section>
                      <h3 className="mb-1 font-medium">Oxirgi hodisalar</h3>
                      <ul className="divide-y text-sm">
                        {malumot.hodisalar.map((h) => (
                          <li key={h.id} className="flex items-center justify-between gap-3 py-2.5">
                            <span className="min-w-0 break-words">{h.xato ? "Tushunarsiz xabar" : TUR[h.tur]}{h.shaxs && `, raqami ${h.shaxs}`}<span className="block text-muted-foreground">{h.qurilma}{h.natija && <>, <b className="font-semibold text-foreground">{h.natija}</b></>}</span></span>
                            <span className="shrink-0 tabular-nums text-muted-foreground">{payt(h.vaqt)}</span>
                          </li>
                        ))}
                      </ul>
                    </section>
                  )}
                </>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
      {yangila && (
        <Sorov savol="Yangi manzil olinsinmi?" matn={`${yangila.nom} eski manzil bilan ishlamay qoladi. Yangisini turniketga qayta yozish kerak bo'ladi.`} tugma="Yangi manzil olish"
          yop={() => setYangila(null)} bajar={() => { const q = yangila; setYangila(null); void yangiKalit(q); }} />
      )}
    </>
  );
}
