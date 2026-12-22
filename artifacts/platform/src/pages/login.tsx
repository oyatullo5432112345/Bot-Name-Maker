// Kirish sahifasi: o'quvchi (maktab → sinf → ism → 4 xonali ID),
// o'qituvchi (5 xonali ID + parol) va Face ID (maktab → yuz).

import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/use-auth";
import { IdPasswordForm } from "@/components/id-password-form";
import { LoginFace } from "@/components/login-face";
import { ChevronRight, ArrowLeft, Loader2, ScanFace, GraduationCap, UserRound, Hash } from "lucide-react";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const BG = import.meta.env.BASE_URL + "login-bg.jpg";

type Screen = "home" | "st-school" | "st-class" | "st-student" | "st-pin" | "teacher" | "face-school" | "face";
interface School { id: number; nom: string; }
interface Student { login: string; full_name: string; }
type ClassRow = { class_name: string };

export default function Login() {
  const [, setLocation] = useLocation();
  const { login: authLogin } = useAuth();

  const [screen, setScreen] = useState<Screen>("home");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [schools, setSchools] = useState<School[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [school, setSchool] = useState<School | null>(null);
  const [className, setClassName] = useState("");
  const [student, setStudent] = useState<Student | null>(null);
  const [pin, setPin] = useState("");

  useEffect(() => {
    fetch(`${API_BASE}/maktablar/public`).then(r => r.ok ? r.json() : []).then(setSchools).catch(() => setSchools([]));
  }, []);

  function done(d: Record<string, unknown> & { token: string }) {
    authLogin(d as unknown as Parameters<typeof authLogin>[0]);
    setLocation("/dashboard");
  }

  function go(s: Screen) { setError(""); setScreen(s); }

  async function pickSchool(s: School, next: "st-class" | "face") {
    setSchool(s);
    if (next === "face") { go("face"); return; }
    setLoading(true);
    const r = await fetch(`${API_BASE}/classes/public?maktab_id=${s.id}`).catch(() => null);
    const data = r && r.ok ? (await r.json()) as ClassRow[] : [];
    setClasses(data.map(c => c.class_name));
    setLoading(false);
    go("st-class");
  }

  async function pickClass(cn: string) {
    if (!school) return;
    setClassName(cn);
    setLoading(true);
    const r = await fetch(`${API_BASE}/students/public?maktab_id=${school.id}&class_name=${encodeURIComponent(cn)}`).catch(() => null);
    setStudents(r && r.ok ? await r.json() : []);
    setLoading(false);
    go("st-student");
  }

  async function submitPin() {
    if (!student || pin.length < 4) return;
    setLoading(true);
    setError("");
    try {
      const r = await fetch(`${API_BASE}/auth/pin-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login: student.login, pin }),
      });
      const d = (await r.json().catch(() => ({}))) as Record<string, unknown> & { error?: string; token?: string };
      if (!r.ok || !d.token) { setError(d.error || "ID noto'g'ri"); setPin(""); return; }
      localStorage.setItem("talim_auth_token", d.token);
      done(d as Record<string, unknown> & { token: string });
    } catch {
      setError("Internet aloqasini tekshiring.");
    } finally {
      setLoading(false);
    }
  }

  const titleFor: Partial<Record<Screen, string>> = {
    "st-school": "Maktabingizni tanlang",
    "st-class": school?.nom ?? "Sinfni tanlang",
    "st-student": `${className} sinf`,
    "st-pin": student?.full_name ?? "",
    teacher: "O'qituvchi kirishi",
    "face-school": "Maktabingizni tanlang",
    face: "Yuz orqali kirish",
  };

  return (
    <div
      className="min-h-[100dvh] relative flex flex-col text-white"
      style={{ background: `#0b1d4a url(${BG}) center top / cover no-repeat` }}
    >
      {/* Pastki qism o'qilishi uchun qoraytirilgan gradient */}
      <div className="absolute inset-0 pointer-events-none"
        style={{ background: "linear-gradient(180deg, rgba(8,20,60,0) 35%, rgba(8,20,60,0.85) 70%, rgba(8,20,60,0.95) 100%)" }} />

      <div className="relative z-10 flex-1 flex flex-col justify-end px-5 pb-8 pt-24">
        {screen !== "home" && (
          <button onClick={() => {
            const back: Partial<Record<Screen, Screen>> = {
              "st-school": "home", "st-class": "st-school", "st-student": "st-class", "st-pin": "st-student",
              teacher: "home", "face-school": "home", face: "face-school",
            };
            setPin(""); go(back[screen] ?? "home");
          }}
            className="flex items-center gap-1 text-white/80 text-sm mb-3 self-start">
            <ArrowLeft className="w-4 h-4" /> Orqaga
          </button>
        )}

        <h1 className="text-2xl font-bold mb-4 drop-shadow">
          {screen === "home" ? "Avtorizatsiya" : titleFor[screen]}
        </h1>

        {error && (
          <div role="alert" className="mb-3 p-3 rounded-xl text-sm bg-red-500/30 border border-red-300/50">{error}</div>
        )}

        {screen === "home" && (
          <div className="space-y-3">
            <Choice icon={<GraduationCap className="w-5 h-5" />} label="O'quvchi" onClick={() => go("st-school")} />
            <Choice icon={<UserRound className="w-5 h-5" />} label="O'qituvchi" onClick={() => go("teacher")} />
            <button onClick={() => go("face-school")}
              className="w-full h-14 mt-6 rounded-2xl border border-cyan-300/70 text-white font-semibold flex items-center justify-center gap-2 backdrop-blur active:scale-[0.98] transition"
              style={{ background: "rgba(255,255,255,0.06)" }}>
              <ScanFace className="w-5 h-5" /> Face ID orqali kirish
            </button>
          </div>
        )}

        {(screen === "st-school" || screen === "face-school") && (
          <List items={schools.map(s => ({ key: String(s.id), label: s.nom, onClick: () => pickSchool(s, screen === "face-school" ? "face" : "st-class") }))}
            empty="Maktablar topilmadi" loading={loading} />
        )}

        {screen === "st-class" && (
          <List items={classes.map(c => ({ key: c, label: `${c} sinf`, onClick: () => pickClass(c) }))} empty="Sinflar topilmadi" loading={loading} />
        )}

        {screen === "st-student" && (
          <List items={students.map(s => ({ key: s.login, label: s.full_name, onClick: () => { setStudent(s); setPin(""); go("st-pin"); } }))}
            empty="O'quvchilar topilmadi" loading={loading} />
        )}

        {screen === "st-pin" && (
          <div>
            <label className="flex items-center gap-1.5 text-white/80 text-sm mb-2"><Hash className="w-3.5 h-3.5" /> 4 xonali ID</label>
            <input
              type="password"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={4}
              autoFocus
              value={pin}
              onChange={(e) => { setPin(e.target.value.replace(/\D/g, "").slice(0, 4)); setError(""); }}
              onKeyDown={(e) => { if (e.key === "Enter") void submitPin(); }}
              placeholder="••••"
              className="w-full h-14 px-4 rounded-2xl bg-white text-[#1d3b8b] text-center text-2xl font-bold tracking-[0.5em] outline-none focus:ring-4 focus:ring-cyan-300/50"
            />
            <button onClick={submitPin} disabled={pin.length < 4 || loading}
              className="w-full h-14 mt-4 rounded-2xl bg-white text-[#1d3b8b] font-bold disabled:opacity-40 flex items-center justify-center gap-2 active:scale-[0.98] transition">
              {loading && <Loader2 className="w-5 h-5 animate-spin" />} Kirish
            </button>
            <p className="text-white/60 text-xs mt-3">ID ni maktab yoki sinf rahbaringizdan oling.</p>
          </div>
        )}

        {screen === "teacher" && (
          <div className="rounded-3xl p-5 bg-slate-900/50 backdrop-blur-xl border border-white/15">
            <IdPasswordForm onSuccess={done} onLegacy={() => go("home")} />
          </div>
        )}

        {screen === "face" && school && (
          <LoginFace maktabId={school.id} onSuccess={done} onBack={() => go("face-school")} />
        )}
      </div>
    </div>
  );
}

function Choice({ icon, label, onClick }: { icon: React.ReactNode; label: string; onClick: () => void }) {
  return (
    <button onClick={onClick}
      className="w-full h-14 rounded-2xl bg-white text-[#1d3b8b] font-semibold flex items-center justify-between px-5 shadow-lg active:scale-[0.98] transition">
      <span className="flex items-center gap-3">{icon}{label}</span>
      <ChevronRight className="w-5 h-5 opacity-50" />
    </button>
  );
}

function List({ items, empty, loading }: { items: { key: string; label: string; onClick: () => void }[]; empty: string; loading: boolean }) {
  if (loading) return <div className="flex justify-center py-10"><Loader2 className="w-7 h-7 animate-spin" /></div>;
  if (!items.length) return <p className="text-white/70 py-6">{empty}</p>;
  return (
    <div className="space-y-2 max-h-[55dvh] overflow-y-auto pr-1">
      {items.map(i => (
        <button key={i.key} onClick={i.onClick}
          className="w-full min-h-14 py-3 rounded-2xl bg-white text-[#1d3b8b] font-semibold text-left px-5 flex items-center justify-between active:scale-[0.98] transition">
          <span className="break-words">{i.label}</span>
          <ChevronRight className="w-5 h-5 opacity-50 shrink-0" />
        </button>
      ))}
    </div>
  );
}
