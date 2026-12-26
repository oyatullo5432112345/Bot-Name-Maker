import { useOrqaga } from "@/lib/orqaga";
import { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/use-auth";
import {
  Plus, Loader2, ChevronLeft, CalendarDays,
  PlayCircle, CheckCircle2, Clock, X, type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AmalMenyu, Karta, Royxat } from "@/components/royxat";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";
import { uzSana } from "@/lib/uz-date";
import { failToast, send } from "./olympiad-api";
import ZakovatSavollar from "./zakovat-savollar";
import { Ball, Nishon, Orin, type Rang } from "./qismlar";

interface Session { id: string; nomi: string; sana: string | null; raundlar_soni: number; savollar_soni: number; holat: string; created_at: string; jamoalar: number; }
interface Team { id: string; session_id: string; jamoa_nomi: string; azolar: string[]; }
interface Score { id: string; session_id: string; team_id: string; raund: number; ball: number; }

const HOLAT_INFO: Record<string, { icon: LucideIcon; nom: string; rang: Rang }> = {
  tayyorlanmoqda: { icon: Clock, nom: "Tayyorlanmoqda", rang: "kok" },
  jarayonda:      { icon: PlayCircle, nom: "Jarayonda", rang: "yashil" },
  tugagan:        { icon: CheckCircle2, nom: "Tugagan", rang: "kulrang" },
};

function Holat({ holat, sana }: { holat: string; sana: string | null }) {
  const { icon: Icon, nom, rang } = HOLAT_INFO[holat] ?? HOLAT_INFO.tayyorlanmoqda!;
  return (
    <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
      <Nishon rang={rang}><Icon className="h-3.5 w-3.5" /> {nom}</Nishon>
      {sana && <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4" /> {uzSana(sana)}</span>}
    </span>
  );
}

export default function ZakovatTab() {
  const { user } = useAuth();
  const { toast } = useToast();
  const canEdit = user?.role === "admin" || user?.role === "mudir";

  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSession, setActiveSession] = useState<string | null>(null);

  const [createDialog, setCreateDialog] = useState(false);
  const [cNomi, setCNomi] = useState(""); const [cSana, setCSana] = useState("");
  const [cRaund, setCRaund] = useState("3"); const [cSavol, setCSavol] = useState("5");
  const [cSaving, setCSaving] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    try {
      setSessions(await api<Session[]>("/olimpiada/zakovat"));
    } catch (e) { toast(failToast("Yuklab bo'lmadi", e)); }
    finally { setLoading(false); }
  }, [toast]);

  useEffect(() => { void loadSessions(); }, [loadSessions]);

  async function createSession() {
    if (!cNomi.trim()) { toast({ variant: "destructive", title: "Nom majburiy" }); return; }
    setCSaving(true);
    try {
      await send("/zakovat", "POST", { nomi: cNomi.trim(), sana: cSana||null, raundlar_soni: Number(cRaund), savollar_soni: Number(cSavol) });
      toast({ title: "Zakovat sessiyasi yaratildi ✅" });
      setCreateDialog(false); setCNomi(""); setCSana(""); setCRaund("3"); setCSavol("5");
      void loadSessions();
    } catch (e) { toast(failToast("Saqlab bo'lmadi", e)); }
    finally { setCSaving(false); }
  }

  async function delSession(id: string) {
    try {
      await send(`/zakovat/${id}`, "DELETE");
      toast({ title: "O'chirildi" });
    } catch (e) { toast(failToast("O'chirib bo'lmadi", e)); }
    void loadSessions();
  }

  if (activeSession) {
    return <SessionDetail sessionId={activeSession} onBack={() => { setActiveSession(null); void loadSessions(); }} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-bold">Jamoaviy intellektual o'yin</h2>
        {canEdit && <Button className="h-11 shrink-0 rounded-xl" onClick={() => setCreateDialog(true)}><Plus className="mr-1 h-4 w-4" /> Yangi o'yin</Button>}
      </div>

      <Royxat rasm="olimpiada" yuklanmoqda={loading} bosh={sessions.length === 0 && "Hali Zakovat o'yini yaratilmagan"}>
        {sessions.map((s) => (
          <Karta key={s.id}
            belgi={<span className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-blue-800 font-bold leading-none text-white">{s.jamoalar}<span className="mt-0.5 text-xs font-medium">jamoa</span></span>}
            menyu={canEdit && <AmalMenyu kim={s.nomi} amallar={[]} ochirish={{ matn: `"${s.nomi}" o'yini, jamoalari va ballari o'chadi.`, bajar: () => void delSession(s.id) }} />}>
            <button onClick={() => setActiveSession(s.id)} className="block w-full text-left">
              <span className="block break-words font-bold leading-snug">{s.nomi}</span>
              <span className="mt-0.5 block text-sm text-muted-foreground">{s.raundlar_soni} raund, har birida {s.savollar_soni} ta savol</span>
              <Holat holat={s.holat} sana={s.sana} />
            </button>
          </Karta>
        ))}
      </Royxat>

      {/* Create dialog */}
      <Dialog open={createDialog} onOpenChange={setCreateDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Yangi Zakovat o'yini</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2">
            <div>
              <label className="text-sm font-medium mb-1 block">Nomi *</label>
              <Input value={cNomi} onChange={e => setCNomi(e.target.value)} placeholder="Masalan: Zakovat 2026 — Bahor" />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">Sana</label>
              <Input type="date" value={cSana} onChange={e => setCSana(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-sm font-medium mb-1 block">Raundlar soni</label>
                <Input type="number" min={1} max={10} value={cRaund} onChange={e => setCRaund(e.target.value)} />
              </div>
              <div>
                <label className="text-sm font-medium mb-1 block">Har raundda savollar</label>
                <Input type="number" min={1} max={20} value={cSavol} onChange={e => setCSavol(e.target.value)} />
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <Button onClick={createSession} disabled={cSaving} className="flex-1">
                {cSaving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />} Yaratish
              </Button>
              <Button variant="outline" onClick={() => setCreateDialog(false)}><X className="w-4 h-4" /></Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// ── Session detail ────────────────────────────────────────────────────────────

function SessionDetail({ sessionId, onBack }: { sessionId: string; onBack: () => void }) {
  useOrqaga(onBack);
  const { user } = useAuth();
  const { toast } = useToast();
  const canEdit = user?.role === "admin" || user?.role === "mudir";

  const [data, setData] = useState<{ session: Session; teams: Team[]; scores: Score[] } | null>(null);

  const [teamDialog, setTeamDialog] = useState(false);
  const [tNomi, setTNomi] = useState(""); const [tAzolar, setTAzolar] = useState("");
  const [tSaving, setTSaving] = useState(false);

  const [editingScore, setEditingScore] = useState<{ teamId: string; raund: number; val: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setData(await api<{ session: Session; teams: Team[]; scores: Score[] }>(`/olimpiada/zakovat/${sessionId}`));
    } catch (e) { toast(failToast("Yuklab bo'lmadi", e)); }
  }, [sessionId, toast]);

  useEffect(() => { void load(); }, [load]);

  async function addTeam() {
    if (!tNomi.trim()) { toast({ variant: "destructive", title: "Jamoa nomi majburiy" }); return; }
    setTSaving(true);
    const azolarArr = tAzolar.split(",").map(s => s.trim()).filter(Boolean);
    try {
      await send(`/zakovat/${sessionId}/teams`, "POST", { jamoa_nomi: tNomi.trim(), azolar: azolarArr });
      toast({ title: "Jamoa qo'shildi ✅" });
      setTeamDialog(false); setTNomi(""); setTAzolar(""); void load();
    } catch (e) { toast(failToast("Saqlab bo'lmadi", e)); }
    finally { setTSaving(false); }
  }

  async function delTeam(id: string) {
    try {
      await send(`/zakovat/teams/${id}`, "DELETE");
      toast({ title: "O'chirildi" });
    } catch (e) { toast(failToast("O'chirib bo'lmadi", e)); }
    void load();
  }

  async function saveScore(teamId: string, raund: number, ball: string) {
    try {
      await send(`/zakovat/${sessionId}/score`, "POST", { team_id: teamId, raund, ball: Number(ball) });
      setEditingScore(null); void load();
    } catch (e) { toast(failToast("Saqlab bo'lmadi", e)); }
  }

  async function changeHolat(holat: string) {
    try {
      await send(`/zakovat/${sessionId}`, "PATCH", { holat });
    } catch (e) { toast(failToast("Saqlab bo'lmadi", e)); }
    void load();
  }

  if (!data) return <div className="flex justify-center py-16"><Loader2 className="w-7 h-7 animate-spin text-primary" /></div>;

  const { session, teams, scores } = data;
  const raundlar = Array.from({ length: session.raundlar_soni }, (_, i) => i + 1);

  // Jami ball per team
  const teamTotals = teams.map(t => ({
    ...t,
    jami: scores.filter(s => s.team_id === t.id).reduce((acc, s) => acc + s.ball, 0),
  })).sort((a, b) => b.jami - a.jami);

  function getScore(teamId: string, raund: number) {
    return scores.find(s => s.team_id === teamId && s.raund === raund)?.ball ?? null;
  }

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <Button variant="outline" size="icon" className="orqaga-havola h-11 w-11 shrink-0 rounded-xl" onClick={onBack} aria-label="O'yinlarga qaytish"><ChevronLeft className="h-5 w-5" /></Button>
        <div className="min-w-0 flex-1">
          <h2 className="break-words text-xl font-bold leading-tight">{session.nomi}</h2>
          <Holat holat={session.holat} sana={session.sana} />
        </div>
      </div>
      {canEdit && (
        <div className="flex gap-2">
          {session.holat === "tayyorlanmoqda" && <Button variant="outline" className="h-11 flex-1 sm:flex-none" onClick={() => changeHolat("jarayonda")}><PlayCircle className="mr-1.5 h-4 w-4" /> Boshlash</Button>}
          {session.holat === "jarayonda" && <Button variant="outline" className="h-11 flex-1 sm:flex-none" onClick={() => changeHolat("tugagan")}><CheckCircle2 className="mr-1.5 h-4 w-4" /> Yakunlash</Button>}
          <Button className="h-11 flex-1 sm:flex-none" onClick={() => setTeamDialog(true)}><Plus className="mr-1.5 h-4 w-4" /> Jamoa qo'shish</Button>
        </div>
      )}

      {canEdit && session.holat !== "tugagan" && <ZakovatSavollar oyin={session.id} raundlar={session.raundlar_soni} soni={session.savollar_soni} />}

      {canEdit && teams.length > 0 && session.holat !== "tugagan" && <p className="text-sm text-muted-foreground">Ball yozish uchun raund katagini bosing.</p>}
      <Royxat rasm="xodim" yuklanmoqda={false} bosh={teams.length === 0 && "Hali jamoa qo'shilmagan"}>
        {teamTotals.map((t, idx) => (
          <Karta key={t.id} belgi={<Orin orin={idx + 1} />}
            menyu={canEdit && <AmalMenyu kim={t.jamoa_nomi} amallar={[]} ochirish={{ matn: `"${t.jamoa_nomi}" jamoasi va ballari o'chadi.`, bajar: () => void delTeam(t.id) }} />}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="break-words font-bold leading-snug">{t.jamoa_nomi}</p>
                {t.azolar.length > 0 && <p className="text-sm text-muted-foreground">{t.azolar.join(", ")}</p>}
              </div>
              <Ball ball={t.jami} />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {raundlar.map((r) => {
                const sc = getScore(t.id, r);
                const katak = <><span className="block text-xs font-medium opacity-70">{r}-raund</span><span className="font-bold">{sc ?? "—"}</span></>;
                const uslub = `min-h-11 min-w-[54px] rounded-xl px-1.5 text-center text-sm leading-tight tabular-nums ${sc !== null ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`;
                if (editingScore?.teamId === t.id && editingScore.raund === r) return (
                  <Input key={r} autoFocus type="number" aria-label={`${t.jamoa_nomi}, ${r}-raund bali`} className="h-11 w-[72px] text-center" value={editingScore.val}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setEditingScore((prev) => prev && { ...prev, val: e.target.value })}
                    onBlur={() => void saveScore(editingScore.teamId, editingScore.raund, editingScore.val)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") e.currentTarget.blur();
                      if (e.key === "Escape") setEditingScore(null);
                    }} />
                );
                return canEdit
                  ? <button key={r} className={uslub} onClick={() => setEditingScore({ teamId: t.id, raund: r, val: String(sc ?? 0) })}>{katak}</button>
                  : <span key={r} className={`${uslub} flex flex-col justify-center`}>{katak}</span>;
              })}
            </div>
          </Karta>
        ))}
      </Royxat>

      {/* Add team dialog */}
      <Dialog open={teamDialog} onOpenChange={setTeamDialog}>
        <DialogContent>
          <DialogHeader><DialogTitle>Yangi jamoa</DialogTitle></DialogHeader>
          <div className="space-y-3 pt-2">
            <div>
              <label className="text-sm font-medium mb-1 block">Jamoa nomi *</label>
              <Input value={tNomi} onChange={e => setTNomi(e.target.value)} placeholder="Masalan: Sherlar" />
            </div>
            <div>
              <label className="text-sm font-medium mb-1 block">A'zolar (vergul bilan ajrating)</label>
              <Input value={tAzolar} onChange={e => setTAzolar(e.target.value)} placeholder="Ali, Vali, Guli" />
            </div>
            <div className="flex gap-2 pt-1">
              <Button onClick={addTeam} disabled={tSaving} className="flex-1">
                {tSaving && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />} Qo'shish
              </Button>
              <Button variant="outline" onClick={() => setTeamDialog(false)}><X className="w-4 h-4" /></Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
