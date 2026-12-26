import { useOrqaga } from "@/lib/orqaga";
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/use-auth";
import {
  Loader2, Plus, Pencil, Trophy, School, Users,
  ChevronLeft, ListPlus, Medal, BarChart3,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AmalMenyu, Karta, Royxat } from "@/components/royxat";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { downloadIshtirokchiTemplate, ishtirokchiFileToText } from "./results-file";
import { FileSpreadsheet, Upload } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { api } from "@/lib/face";
import { failToast, MEDAL, send } from "./olympiad-api";
import { Ball, Filtr, Guruh, Nishon, Orin, Qidiruv, SON, Sonlar, TANLA } from "./qismlar";

interface Maktab { id: string; nomi: string; tuman: string; jami_ball: number; yil: number; }
interface Ishtirokchi {
  id: string; maktab_id: string; maktab_nomi: string; ism: string;
  fan: string; ball: number; orin: number | null; yil: number; holat: string;
}

const FANLAR = [
  "Matematika","Fizika","Kimyo","Biologiya","Informatika","Ingliz tili",
  "Rus tili","Ona tili","Adabiyot","Tarix","Geografiya","Huquq",
  "Iqtisodiyot","Astronomiya","Chizmachilik",
];
export default function TumanReyting() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canEdit = user?.role === "admin" || user?.role === "mudir";
  const TUMAN = "Toshloq tumani";

  const [maktablar, setMaktablar] = useState<Maktab[]>([]);
  const [ishtirokchilar, setIshtirokchilar] = useState<Ishtirokchi[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<"reyting"|"maktab">("reyting");
  const [selectedMaktab, setSelectedMaktab] = useState<Maktab | null>(null);
  const [searchMaktab, setSearchMaktab] = useState("");
  const [searchIsh, setSearchIsh] = useState("");
  const [fanFilter, setFanFilter] = useState("");
  const royxatga = () => { setView("reyting"); setSelectedMaktab(null); setFanFilter(""); };
  useOrqaga(view === "maktab" ? royxatga : null);

  const [maktabDialog, setMaktabDialog] = useState(false);
  const [maktabEdit, setMaktabEdit] = useState<Maktab | null>(null);
  const [mNomi, setMNomi] = useState(""); const [mSaving, setMSaving] = useState(false);

  const [ishDialog, setIshDialog] = useState(false);
  const [ishEdit, setIshEdit] = useState<Ishtirokchi | null>(null);
  const [iIsm, setIIsm] = useState(""); const [iFan, setIFan] = useState("");
  const [iBall, setIBall] = useState(""); const [iOrin, setIOrin] = useState("");
  const [iSaving, setISaving] = useState(false);

  const [fanDialog, setFanDialog] = useState(false);
  const [fanNomi, setFanNomi] = useState("");
  const [fanStudents, setFanStudents] = useState([
    { ism: "", ball: "", orin: "" },
    { ism: "", ball: "", orin: "" },
    { ism: "", ball: "", orin: "" },
  ]);
  const [fanSaving, setFanSaving] = useState(false);

  const [bulkDialog, setBulkDialog] = useState(false);
  const [bulkText, setBulkText] = useState("");
  const [bulkFan, setBulkFan] = useState(FANLAR[0]);
  const [bulkSaving, setBulkSaving] = useState(false);
  const [bulkFileMsg, setBulkFileMsg] = useState("");

  async function importBulkFile(file: File) {
    try {
      const { text, count, errors } = await ishtirokchiFileToText(file, bulkFan ?? FANLAR[0]!);
      if (!count) { toast({ variant:"destructive", title:"Faylda ishtirokchi topilmadi", description: errors.slice(0,3).join(", ") || undefined }); return; }
      setBulkText(text);
      setBulkFileMsg(errors.length ? `${count} ta o'qildi, ${errors.length} ta qator o'tkazildi` : `${count} ta ishtirokchi o'qildi`);
      if (errors.length) toast({ variant:"destructive", title:`${errors.length} ta qator o'tkazildi`, description: errors.slice(0,3).join(", ") });
    } catch { toast({ variant:"destructive", title:"Faylni o'qib bo'lmadi. .xlsx yoki .csv yuklang." }); }
  }

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [m, i] = await Promise.all([
        api<Maktab[]>("/olimpiada/maktablar"),
        api<Ishtirokchi[]>("/olimpiada/ishtirokchilar"),
      ]);
      setMaktablar(m); setIshtirokchilar(i);
    } catch (e) { toast(failToast("Ma'lumot yuklanmadi", e)); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { void loadData(); }, [loadData]);

  const sortedMaktablar = [...maktablar].sort((a,b) => b.jami_ball - a.jami_ball);
  const filteredMaktablar = sortedMaktablar.filter(m =>
    m.nomi.toLowerCase().includes(searchMaktab.toLowerCase()) ||
    m.tuman.toLowerCase().includes(searchMaktab.toLowerCase())
  );
  const allFanlar = [...new Set(ishtirokchilar.map(i => i.fan))].sort();
  const maktabIsh = ishtirokchilar
    .filter(i => selectedMaktab ? i.maktab_id === selectedMaktab.id : true)
    .filter(i => i.ism.toLowerCase().includes(searchIsh.toLowerCase()) || i.fan.toLowerCase().includes(searchIsh.toLowerCase()))
    .filter(i => !fanFilter || i.fan === fanFilter);
  const totalIsh = ishtirokchilar.length;
  const totalFanlar = new Set(ishtirokchilar.map(i=>i.fan)).size;
  const goldMedals = ishtirokchilar.filter(i=>i.orin===1).length;
  const medalsOf = (maktabId: string) => {
    const mine = ishtirokchilar.filter(i => i.maktab_id === maktabId);
    return [1, 2, 3].map(o => mine.filter(i => i.orin === o).length);
  };
  // Fan bo'yicha kesim: g'olib (1-o'rin yoki eng yuqori ball), o'rtacha va eng yuqori ball
  const fanKesim = allFanlar.map(fan => {
    const items = ishtirokchilar.filter(i => i.fan === fan);
    const winner = [...items].sort((a, b) => (a.orin ?? 99) - (b.orin ?? 99) || b.ball - a.ball)[0];
    const avg = items.reduce((s, i) => s + Number(i.ball), 0) / items.length;
    return { fan, count: items.length, winner, max: Math.max(...items.map(i => Number(i.ball))), avg };
  });

  function openMaktabAdd() { setMaktabEdit(null); setMNomi(""); setMaktabDialog(true); }
  function openMaktabEdit(m: Maktab) { setMaktabEdit(m); setMNomi(m.nomi); setMaktabDialog(true); }

  async function saveMaktab() {
    if (mNomi.trim().length < 2) { toast({ variant:"destructive", title:"Maktab nomini kiriting" }); return; }
    setMSaving(true);
    try {
      if (maktabEdit) {
        await send(`/maktablar/${maktabEdit.id}`, "PATCH", {nomi:mNomi,tuman:TUMAN});
      } else {
        await send(`/maktablar`, "POST", {nomi:mNomi,tuman:TUMAN});
      }
      toast({ title: maktabEdit ? "Yangilandi" : "Maktab qo'shildi" });
      setMaktabDialog(false); void loadData();
    } catch (e) { toast(failToast("Saqlab bo'lmadi", e)); }
    finally { setMSaving(false); }
  }

  async function deleteMaktab(m: Maktab) {
    try { await send(`/maktablar/${m.id}`, "DELETE"); }
    catch (e) { toast(failToast("O'chirib bo'lmadi", e)); return; }
    toast({ title:"O'chirildi" });
    if (selectedMaktab?.id===m.id) { setSelectedMaktab(null); setView("reyting"); }
    void loadData();
  }

  function openFanAdd() {
    setFanNomi(""); setFanStudents([{ism:"",ball:"",orin:""},{ism:"",ball:"",orin:""},{ism:"",ball:"",orin:""}]); setFanDialog(true);
  }

  async function saveFanStudents() {
    if (!selectedMaktab) return;
    if (!fanNomi.trim()) { toast({ variant:"destructive", title:"Fan nomini kiriting" }); return; }
    const valid = fanStudents.filter(s=>s.ism.trim());
    if (!valid.length) { toast({ variant:"destructive", title:"Kamida 1 ta ism kiriting" }); return; }
    setFanSaving(true);
    try {
      for (const s of valid) {
        await send(`/ishtirokchilar`, "POST", { maktab_id:selectedMaktab.id, maktab_nomi:selectedMaktab.nomi,
            ism:s.ism.trim(), fan:fanNomi.trim(), ball:Number(s.ball)||0, orin:s.orin?Number(s.orin):null });
      }
      toast({ title:`${valid.length} ta ishtirokchi qo'shildi` });
      setFanDialog(false); void loadData();
    } catch (e) { toast(failToast("Saqlab bo'lmadi", e)); }
    finally { setFanSaving(false); }
  }

  function openIshAdd() { setIshEdit(null); setIIsm(""); setIFan(FANLAR[0]??""); setIBall(""); setIOrin(""); setIshDialog(true); }
  function openIshEdit(i: Ishtirokchi) { setIshEdit(i); setIIsm(i.ism); setIFan(i.fan); setIBall(String(i.ball)); setIOrin(i.orin?String(i.orin):""); setIshDialog(true); }

  async function saveIsh() {
    if (!iIsm.trim()) { toast({ variant:"destructive", title:"Ism kiriting" }); return; }
    if (!iBall||isNaN(Number(iBall))) { toast({ variant:"destructive", title:"Ball kiriting" }); return; }
    setISaving(true);
    try {
      if (ishEdit) {
        await send(`/ishtirokchilar/${ishEdit.id}`, "PATCH", { ism:iIsm, fan:iFan, ball:Number(iBall), orin:iOrin?Number(iOrin):null });
      } else {
        await send(`/ishtirokchilar`, "POST", { maktab_id:selectedMaktab!.id, maktab_nomi:selectedMaktab!.nomi,
            ism:iIsm, fan:iFan, ball:Number(iBall), orin:iOrin?Number(iOrin):null });
      }
      toast({ title: ishEdit?"Yangilandi":"Qo'shildi" });
      setIshDialog(false); void loadData();
    } catch (e) { toast(failToast("Saqlab bo'lmadi", e)); }
    finally { setISaving(false); }
  }

  async function deleteIsh(i: Ishtirokchi) {
    try { await send(`/ishtirokchilar/${i.id}`, "DELETE"); }
    catch (e) { toast(failToast("O'chirib bo'lmadi", e)); return; }
    toast({ title:"O'chirildi" }); void loadData();
  }

  async function saveBulk() {
    if (!selectedMaktab) return;
    const lines = bulkText.split("\n").map(l=>l.trim()).filter(Boolean);
    if (!lines.length) { toast({ variant:"destructive", title:"Ro'yxat bo'sh" }); return; }
    const items = lines.map(line => {
      const parts = line.split(/[,;|\t]+/).map(p=>p.trim());
      return { ism:parts[0]??"", fan:parts[1]??bulkFan??FANLAR[0], ball:Number(parts[2]??0), orin:parts[3]?Number(parts[3]):null };
    });
    setBulkSaving(true);
    try {
      const d = await send("/ishtirokchilar/bulk", "POST", { maktab_id:selectedMaktab.id, maktab_nomi:selectedMaktab.nomi, ishtirokchilar:items }) as { inserted:number; errors:string[] };
      if (d.inserted>0) { toast({ title:`✅ ${d.inserted} ta qo'shildi` }); setBulkDialog(false); setBulkText(""); void loadData(); }
      if (d.errors?.length) toast({ variant:"destructive", title:`${d.errors.length} ta xato`, description:d.errors.slice(0,3).join(", ") });
    } catch (e) { toast(failToast("Saqlab bo'lmadi", e)); }
    finally { setBulkSaving(false); }
  }

  if (loading) return <div className="flex justify-center py-16"><Loader2 className="w-7 h-7 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-5">
      {view === "reyting" && (
        <>
          {maktablar.length > 0 && <Sonlar qatorlar={[
            { icon: School, nom: "Maktablar", son: maktablar.length },
            { icon: Users, nom: "Ishtirokchilar", son: totalIsh },
            { icon: BarChart3, nom: "Fanlar", son: totalFanlar },
            { icon: Medal, nom: "Oltin medallar", son: goldMedals },
          ]} />}
          <Guruh nom="Maktablar reytingi">
            <div className="flex gap-2">
              <Qidiruv matn="Maktab nomi" qiymat={searchMaktab} yoz={setSearchMaktab} />
              {canEdit && <Button onClick={openMaktabAdd} className="h-11 shrink-0 rounded-xl"><Plus className="mr-1 h-4 w-4" /> Maktab</Button>}
            </div>
            <Royxat rasm="maktablar" yuklanmoqda={false} bosh={filteredMaktablar.length === 0 && (searchMaktab ? "Bunday maktab topilmadi" : "Hali maktab qo'shilmagan")}>
              {filteredMaktablar.map((m) => (
                <Karta key={m.id} belgi={<Orin orin={sortedMaktablar.indexOf(m) + 1} />}
                  menyu={<div className="flex items-start"><Ball ball={m.jami_ball} />{canEdit && <AmalMenyu kim={m.nomi} amallar={[{ nom: "Tahrirlash", icon: Pencil, bajar: () => openMaktabEdit(m) }]}
                    ochirish={{ matn: `"${m.nomi}" va uning barcha ishtirokchilari reytingdan o'chadi.`, bajar: () => void deleteMaktab(m) }} />}</div>}>
                  <button onClick={() => { setSelectedMaktab(m); setView("maktab"); setFanFilter(""); }} className="block w-full text-left">
                    <span className="block break-words font-bold leading-snug">{m.nomi}</span>
                    <span className="block text-sm text-muted-foreground">{ishtirokchilar.filter((i) => i.maktab_id === m.id).length} ishtirokchi</span>
                    <span className="mt-1 flex gap-3 text-sm tabular-nums">{medalsOf(m.id).map((n, k) => <span key={k}>{MEDAL[k]} {n}</span>)}</span>
                  </button>
                </Karta>
              ))}
            </Royxat>
          </Guruh>
          {fanKesim.length > 0 && (
            <Guruh nom="Fanlar bo'yicha">
              <Royxat rasm="olimpiada" yuklanmoqda={false}>
                {fanKesim.map((f) => (
                  <Karta key={f.fan} belgi={<Orin orin={1} />}>
                    <div className="flex items-start justify-between gap-2"><p className="font-bold leading-snug">{f.fan}</p><Nishon rang="kulrang">{f.count} ta</Nishon></div>
                    {f.winner && <p className="mt-0.5 break-words text-sm">{f.winner.ism}<span className="text-muted-foreground">, {f.winner.maktab_nomi}</span></p>}
                    <p className="mt-1 text-sm text-muted-foreground">Eng yuqori <b className="text-primary">{f.max}</b>, o'rtacha <b className="text-foreground">{f.avg.toFixed(1)}</b></p>
                  </Karta>
                ))}
              </Royxat>
            </Guruh>
          )}
        </>
      )}

      {view === "maktab" && selectedMaktab && (
        <>
          <div className="flex items-start gap-3">
            <Button variant="outline" size="icon" className="orqaga-havola h-11 w-11 shrink-0 rounded-xl" aria-label="Reytingga qaytish" onClick={royxatga}>
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <div className="min-w-0 flex-1">
              <h2 className="break-words text-xl font-bold leading-tight">{selectedMaktab.nomi}</h2>
              <p className="text-sm text-muted-foreground">
                {[selectedMaktab.tuman, `${maktabIsh.length} ishtirokchi`, `${new Set(ishtirokchilar.filter((i) => i.maktab_id === selectedMaktab.id).map((i) => i.fan)).size} fan`].filter(Boolean).join(", ")}
              </p>
            </div>
            <Ball ball={selectedMaktab.jami_ball} />
          </div>
          {canEdit && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button className="h-11 w-full sm:w-auto"><Plus className="mr-1.5 h-4 w-4" /> Ishtirokchi qo'shish</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-64">
                <DropdownMenuItem className="min-h-11" onClick={openFanAdd}><Trophy className="mr-2 h-4 w-4" /> Bitta fandan bir nechta</DropdownMenuItem>
                <DropdownMenuItem className="min-h-11" onClick={openIshAdd}><Plus className="mr-2 h-4 w-4" /> Bitta ishtirokchi</DropdownMenuItem>
                <DropdownMenuItem className="min-h-11" onClick={() => setBulkDialog(true)}><ListPlus className="mr-2 h-4 w-4" /> Ro'yxat yoki fayldan</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          )}
          <div className="grid grid-cols-[1.4fr_1fr] gap-2">
            <Qidiruv matn="Ism yoki fan" qiymat={searchIsh} yoz={setSearchIsh} />
            <Filtr nom="Barcha fanlar" qiymat={fanFilter} tanla={setFanFilter} variantlar={allFanlar} />
          </div>
          <Royxat rasm="oquvchi" yuklanmoqda={false} bosh={maktabIsh.length === 0 && "Ishtirokchilar yo'q"}>
            {maktabIsh.map((i) => (
              <Karta key={i.id} belgi={<Orin orin={i.orin} />}
                menyu={<div className="flex items-start"><Ball ball={i.ball} />{canEdit && <AmalMenyu kim={i.ism} amallar={[{ nom: "Tahrirlash", icon: Pencil, bajar: () => openIshEdit(i) }]}
                  ochirish={{ matn: `${i.ism} natijasi o'chadi.`, bajar: () => void deleteIsh(i) }} />}</div>}>
                <p className="break-words font-bold leading-snug">{i.ism}</p>
                <p className="text-sm text-muted-foreground">{i.fan}</p>
              </Karta>
            ))}
          </Royxat>
        </>
      )}

      {/* Dialogs */}
      <Dialog open={maktabDialog} onOpenChange={setMaktabDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>{maktabEdit?"Maktabni tahrirlash":"Yangi maktab"}</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2">
            <Input value={mNomi} onChange={e => setMNomi(e.target.value)} placeholder="Maktab nomi" />
            <div className="flex gap-2">
              <Button onClick={saveMaktab} disabled={mSaving} className="flex-1">{mSaving&&<Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}Saqlash</Button>
              <Button variant="outline" onClick={() => setMaktabDialog(false)}>Bekor</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={fanDialog} onOpenChange={setFanDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Fan va ishtirokchilar qo'shish</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2">
            <div>
              <label className="text-sm font-medium mb-1 block">Fan nomi</label>
              <select className={TANLA} value={fanNomi} onChange={e => setFanNomi(e.target.value)}>
                <option value="">Tanlang...</option>
                {FANLAR.map(f => <option key={f} value={f}>{f}</option>)}
              </select>
            </div>
            {fanStudents.map((s,i) => (
              <div key={i} className="grid grid-cols-[1fr_68px_68px] gap-2">
                <Input placeholder={`${i+1}-o'quvchi ismi`} value={s.ism} onChange={e => setFanStudents(fs => fs.map((f,j)=>j===i?{...f,ism:e.target.value}:f))} />
                <Input type="number" className={`px-2 ${SON}`} placeholder="Ball" value={s.ball} onChange={e => setFanStudents(fs => fs.map((f,j)=>j===i?{...f,ball:e.target.value}:f))} />
                <Input type="number" className={`px-2 ${SON}`} placeholder="O'rin" value={s.orin} onChange={e => setFanStudents(fs => fs.map((f,j)=>j===i?{...f,orin:e.target.value}:f))} />
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => setFanStudents(fs=>[...fs,{ism:"",ball:"",orin:""}])}><Plus className="w-4 h-4 mr-1" />Qator qo'shish</Button>
            <div className="flex gap-2">
              <Button onClick={saveFanStudents} disabled={fanSaving} className="flex-1">{fanSaving&&<Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}Saqlash</Button>
              <Button variant="outline" onClick={() => setFanDialog(false)}>Bekor</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={ishDialog} onOpenChange={setIshDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>{ishEdit?"Tahrirlash":"Ishtirokchi qo'shish"}</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2">
            <Input placeholder="Ism" value={iIsm} onChange={e => setIIsm(e.target.value)} />
            <select className={TANLA} value={iFan} onChange={e => setIFan(e.target.value)}>
              {FANLAR.map(f=><option key={f} value={f}>{f}</option>)}
            </select>
            <div className="grid grid-cols-2 gap-3">
              <Input type="number" placeholder="Ball" value={iBall} onChange={e => setIBall(e.target.value)} />
              <Input type="number" placeholder="O'rin (ixtiyoriy)" value={iOrin} onChange={e => setIOrin(e.target.value)} />
            </div>
            <div className="flex gap-2">
              <Button onClick={saveIsh} disabled={iSaving} className="flex-1">{iSaving&&<Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}Saqlash</Button>
              <Button variant="outline" onClick={() => setIshDialog(false)}>Bekor</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkDialog} onOpenChange={setBulkDialog}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Omaviy qo'shish</DialogTitle></DialogHeader>
          <p className="text-sm text-muted-foreground">Har qatorda: Ism, Fan, Ball, O'rin (vergul/nuqta-vergul/tab bilan)</p>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={downloadIshtirokchiTemplate}>
              <FileSpreadsheet className="w-4 h-4 mr-1.5" /> Shablon
            </Button>
            <label className="inline-flex items-center justify-center rounded-md border px-3 h-9 text-sm font-medium cursor-pointer hover:bg-accent">
              <Upload className="w-4 h-4 mr-1.5" /> Fayldan yuklash (.xlsx / .csv)
              <input type="file" accept=".xlsx,.xls,.csv" className="hidden"
                onChange={e => { const f = e.target.files?.[0]; if (f) void importBulkFile(f); e.currentTarget.value = ""; }} />
            </label>
          </div>
          {bulkFileMsg && <p className="text-xs text-primary">{bulkFileMsg}</p>}
          <div>
            <label className="text-sm font-medium mb-1 block">Standart fan (ism/ball/o'rin formatida bo'lsa)</label>
            <select className={`${TANLA} mb-2`} value={bulkFan} onChange={e => setBulkFan(e.target.value)}>
              {FANLAR.map(f=><option key={f} value={f}>{f}</option>)}
            </select>
            <textarea rows={8} className="w-full border rounded-lg px-3 py-2 text-sm bg-background resize-none focus:outline-none focus:ring-2 focus:ring-primary/30 font-mono"
              placeholder={"Ali Valiyev, Matematika, 95, 1\nVali Aliyev, Fizika, 87, 2"}
              value={bulkText} onChange={e => setBulkText(e.target.value)} />
          </div>
          <div className="flex gap-2">
            <Button onClick={saveBulk} disabled={bulkSaving} className="flex-1">{bulkSaving&&<Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}Qo'shish</Button>
            <Button variant="outline" onClick={() => setBulkDialog(false)}>Bekor</Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
