// Kiosk sozlamalari: kamera ustida turmaydigan hamma narsa shu oynada.
import type { ReactNode } from "react";
import { ArrowDownLeft, ArrowUpRight, SwitchCamera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import type { Detector } from "@/lib/face";
import { uzDayText } from "@/lib/uz-date";
import { PRECISION, shortName, type KioskEvent, type Mode, type Precision } from "./kiosk-model";

const MODES: [Mode, string][] = [["auto", "Avto"], ["in", "Keldi"], ["out", "Ketdi"]];
const DETECTORS: [Detector, string][] = [["tiny", "Tez"], ["ssd", "Aniq"]];

function Choice<T extends string>({ label, options, value, onChange, note, disabled }: {
  label: string; options: [T, string][]; value: T; onChange: (v: T) => void; note?: string; disabled?: boolean;
}) {
  return (
    <div role="group" aria-label={label}>
      <div className="mb-1.5 text-sm font-medium">{label}</div>
      <div className="flex gap-1 rounded-lg bg-muted p-1">
        {options.map(([k, text]) => (
          <button key={k} type="button" disabled={disabled} aria-pressed={value === k} onClick={() => onChange(k)}
            className={`flex-1 rounded-md py-2 text-sm font-medium transition disabled:opacity-50 ${value === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
            {text}
          </button>
        ))}
      </div>
      {note && <div className="mt-1 text-xs text-muted-foreground">{note}</div>}
    </div>
  );
}

const Toggle = ({ label, note, on, onChange }: { label: ReactNode; note?: string; on: boolean; onChange: () => void }) => (
  <label className="flex items-center justify-between gap-3">
    <span className="text-sm font-medium">{label}{note && <span className="block text-xs font-normal text-muted-foreground">{note}</span>}</span>
    <Switch checked={on} onCheckedChange={onChange} />
  </label>
);

export function KioskSettings(p: {
  open: boolean; onClose: () => void;
  running: boolean; clock: string; dayOpen: boolean; minStay: number;
  counts: { arrived: number; left: number; enrolled: number };
  events: KioskEvent[];
  mode: Mode; onMode: (m: Mode) => void;
  precision: Precision; onPrecision: (k: Precision) => void;
  detector: Detector; onToggleDetector: () => void;
  cameras: { deviceId: string; label: string }[]; camId: string;
  onPickCamera: (id: string) => void; onSwitchCamera: () => void;
  voice: boolean; onToggleVoice: () => void;
  diag: boolean; onToggleDiag: () => void;
}) {
  return (
    <Dialog open={p.open} onOpenChange={(v) => { if (!v) p.onClose(); }}>
      <DialogContent className="dark w-[calc(100%-2rem)] max-w-md max-h-[85dvh] overflow-y-auto rounded-2xl p-5 text-foreground">
        <DialogTitle>Sozlamalar</DialogTitle>
        <DialogDescription>{uzDayText()} · {p.clock}</DialogDescription>
        <div className="text-sm">
          Keldi <b>{p.counts.arrived}</b> · Ketdi <b>{p.counts.left}</b> · Jami <b>{p.counts.enrolled}</b>
          {!p.dayOpen && <div className="mt-1 text-amber-400">Hozir davomat vaqti emas: ota-onaga xabar yuborilmaydi</div>}
        </div>

        <Choice label="Rejim" options={MODES} value={p.mode} onChange={p.onMode}
          note={p.mode === "auto" ? `Kelganda "keldi", ${p.minStay} daqiqadan keyin "ketdi"` : undefined} />
        <Choice label="Aniqlik darajasi" value={p.precision} onChange={p.onPrecision} disabled={p.running}
          options={(Object.keys(PRECISION) as Precision[]).map((k) => [k, PRECISION[k].label])}
          note={p.running ? "Kamera ochilishidan oldin tanlanadi" : PRECISION[p.precision].note} />

        {p.running && (
          <>
            <Choice label="Yuz qidirish" options={DETECTORS} value={p.detector} onChange={(d) => { if (d !== p.detector) p.onToggleDetector(); }} />
            <div>
              <div className="mb-1.5 text-sm font-medium">Kamera</div>
              <div className="flex gap-2">
                {p.cameras.length > 1 && (
                  <select value={p.camId} onChange={(e) => p.onPickCamera(e.target.value)} aria-label="Kamerani tanlash"
                    className="min-w-0 flex-1 rounded-md border bg-background px-3 text-sm">
                    {p.cameras.map((c) => <option key={c.deviceId} value={c.deviceId}>{c.label}</option>)}
                  </select>
                )}
                <Button variant="outline" className={p.cameras.length > 1 ? "" : "flex-1"} onClick={p.onSwitchCamera}>
                  <SwitchCamera className="w-4 h-4 mr-1.5" /> Old / orqa
                </Button>
              </div>
            </div>
          </>
        )}

        <Toggle label="Ovoz" on={p.voice} onChange={p.onToggleVoice} />
        <Toggle label="Diagnostika" note="Masofa, farq, ms va sabab kamera ustida ko'rinadi" on={p.diag} onChange={p.onToggleDiag} />

        {p.events.length > 0 && (
          <div>
            <div className="mb-1.5 text-sm font-medium">So'nggi harakatlar</div>
            <div className="divide-y rounded-lg border text-sm">
              {p.events.map((e) => (
                <div key={e.key} className="flex items-center gap-2 px-3 py-2">
                  {e.kind === "in" || e.kind === "late"
                    ? <ArrowDownLeft className={`w-4 h-4 shrink-0 ${e.kind === "late" ? "text-amber-400" : "text-emerald-400"}`} />
                    : <ArrowUpRight className={`w-4 h-4 shrink-0 ${e.kind === "early" ? "text-amber-400" : "text-sky-400"}`} />}
                  <span className="min-w-0 flex-1 truncate">{shortName(e.name)} · {e.class_name}</span>
                  <span className="tabular-nums text-muted-foreground">{e.time}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
