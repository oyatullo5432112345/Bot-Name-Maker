// Kirish sahifasi: maket asosida. Tugmalar bosilganda pastdan panel ochiladi:
// o'quvchi va ro'yxatdan o'tish (maktab → sinf → ism → 4 xonali ID), o'qituvchi (5 xonali ID + parol),
// Ro'yxatdan o'tishda avval kim ekani so'raladi: o'quvchi yoki o'qituvchi (staff-signup.tsx).
// Face ID (maktab → yuz). Panel faqat tugma bosilganda ko'rinadi.

import { useEffect, useState, type CSSProperties } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/use-auth";
import { IdPasswordForm } from "./id-password-form";
import { KodKataklar, TogriMuhr, togriKutish, type KodNatija } from "./kod-kataklar";
import { LoginFace } from "./login-face";
import { StaffSignup } from "./staff-signup";
import { CheckCircle2, ChevronRight, X, Loader2, Hash, Eye, EyeOff } from "lucide-react";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const BG = import.meta.env.BASE_URL + "login-bg.jpg";

type Sheet = null | "student" | "register" | "teacher" | "teacher-signup" | "face";
type StStep = "role" | "school" | "class" | "student" | "pin" | "done";
interface School { id: number; nom: string; }
interface Student { login: string; full_name: string; }
interface ClassRow { class_name: string; }

// Maketdagi o'lchamlar (746 x 1217 px asosida, konteyner eniga nisbatan %)
const pct = (px: number) => `calc(${px} / 746 * 100cqw)`;

export default function Login() {
  const [, setLocation] = useLocation();
  const { login: authLogin } = useAuth();

  const [sheet, setSheet] = useState<Sheet>(null);
  const [stStep, setStStep] = useState<StStep>("school");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [linkNotice, setLinkNotice] = useState("");
  const [registered, setRegistered] = useState<(Record<string, unknown> & { token: string }) | null>(null);
  const [schools, setSchools] = useState<School[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [school, setSchool] = useState<School | null>(null);
  const [className, setClassName] = useState("");
  const [student, setStudent] = useState<Student | null>(null);
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [natija, setNatija] = useState<KodNatija | null>(null);

  useEffect(() => {
    // Google Fonts: maketdagi Rubik shrifti
    const id = "rubik-font";
    if (!document.getElementById(id)) {
      const l = document.createElement("link");
      l.id = id; l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=Rubik:wght@500;600&display=swap";
      document.head.appendChild(l);
    }
    const params = new URLSearchParams(window.location.search);
    if (params.has("register")) openSheet("register");
    const magic = params.get("token");
    if (magic) void loginByLink(magic);
    fetch(`${API_BASE}/maktablar/public`).then(r => (r.ok ? r.json() : [])).then(setSchools).catch(() => setSchools([]));
  }, []);

  function done(d: Record<string, unknown> & { token: string }) {
    authLogin(d as unknown as Parameters<typeof authLogin>[0]);
    setLocation("/dashboard");
  }

  // Botdagi "Platformaga kirish" tugmasi, havola 15 daqiqa amal qiladi
  async function loginByLink(token: string) {
    window.history.replaceState(null, "", window.location.pathname); // havola tarixda qolmasin
    setLinkNotice("Kirilmoqda…");
    try {
      const r = await fetch(`${API_BASE}/auth/bot-login?token=${encodeURIComponent(token)}`);
      const d = (await r.json().catch(() => ({}))) as Record<string, unknown> & { token?: string };
      if (r.ok && d.token) { done(d as Record<string, unknown> & { token: string }); return; }
      setLinkNotice("Havola eskirgan. Botga /start yuborib, yangisini oling yoki ID bilan kiring.");
    } catch {
      setLinkNotice("Internet aloqasini tekshiring va havolani qayta oching.");
    }
  }

  function openSheet(s: Exclude<Sheet, null>) {
    setError("");
    setNotice("");
    setPin("");
    setNatija(null);
    if (s === "student") setStStep("school");
    if (s === "register") setStStep("role");
    if (s === "face") setSchool(null);
    setSheet(s);
  }

  function closeSheet() {
    if (registered) { done(registered); return; }
    setSheet(null);
    setError("");
    setNotice("");
    setPin("");
  }

  async function pickSchool(s: School) {
    setSchool(s);
    setError("");
    if (sheet === "face") return; // yuz kirish uchun maktab tanlandi, LoginFace ko'rsatiladi
    setLoading(true);
    const r = await fetch(`${API_BASE}/classes/public?maktab_id=${s.id}`).catch(() => null);
    const data = r && r.ok ? ((await r.json()) as ClassRow[]) : [];
    setClasses(data.map(c => c.class_name));
    setLoading(false);
    setStStep("class");
  }

  async function pickClass(cn: string) {
    if (!school) return;
    setClassName(cn);
    setLoading(true);
    const r = await fetch(`${API_BASE}/students/public?maktab_id=${school.id}&class_name=${encodeURIComponent(cn)}`).catch(() => null);
    setStudents(r && r.ok ? await r.json() : []);
    setLoading(false);
    setStStep("student");
  }

  async function submitPin() {
    if (!student || pin.length < 4 || loading || natija?.tur === "togri") return;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      const r = await fetch(`${API_BASE}/auth/${isRegister ? "register" : "pin-login"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login: student.login, pin }),
      });
      const d = (await r.json().catch(() => ({}))) as Record<string, unknown> & { error?: string; code?: string; token?: string };
      // Boshqa tugmani bosib qo'ygan bo'lsa: ism va ID saqlanadi, faqat amal almashadi
      if (d.code === "not_registered") { setSheet("register"); setNotice("ID to'g'ri! Endi ro'yxatdan o'tishni tasdiqlang."); return; }
      if (d.code === "already_registered") { setSheet("student"); setNotice("Siz ro'yxatdan o'tgansiz. Kirish tugmasini bosing."); return; }
      if (!r.ok || !d.token) { setError(d.error || "ID noto'g'ri"); setPin(""); if (r.status === 401) setNatija({ tur: "xato", kod: pin }); return; }
      localStorage.setItem("talim_auth_token", d.token);
      setNatija({ tur: "togri", kod: pin });
      if (isRegister) setRegistered(d as Record<string, unknown> & { token: string });
      await togriKutish();
      if (isRegister) { setStStep("done"); return; }
      done(d as Record<string, unknown> & { token: string });
    } catch {
      setError("Internet aloqasini tekshiring.");
    } finally {
      setLoading(false);
    }
  }

  const isRegister = sheet === "register";
  const studentFlow = sheet === "student" || isRegister;
  const sheetTitle =
    sheet === "teacher" ? "O'qituvchi kirishi"
    : sheet === "teacher-signup" ? "O'qituvchi: ro'yxatdan o'tish"
    : isRegister && stStep === "role" ? "Siz kimsiz?"
    : sheet === "face" ? (school ? "Yuz orqali kirish" : "Maktabingizni tanlang")
    : stStep === "done" ? "Tayyor!"
    : stStep === "school" ? (isRegister ? "Ro'yxatdan o'tish: maktabingiz" : "Maktabingizni tanlang")
    : stStep === "class" ? (school?.nom ?? "Sinfni tanlang")
    : stStep === "student" ? `${className} sinf`
    : student?.full_name ?? "";

  return (
    <div className="min-h-[100dvh] flex items-center justify-center" style={{ background: "linear-gradient(#152d83, #1a3a9f)" }}>
      <main
        className="relative overflow-hidden"
        style={{
          width: "min(100vw, calc(100dvh * 746 / 1217))",
          aspectRatio: "746 / 1217",
          minHeight: "100dvh", // uzun telefonda tugmalar kattaroq, bo'sh joy qolmaydi
          containerType: "inline-size",
          background: "linear-gradient(#152d83 65.7%, #18318e 72.3%, #173396 88.7%, #1a3a9f 99.8%)",
          color: "#fff",
          fontFamily: "Rubik, sans-serif",
        } as CSSProperties}
      >
        {/* Fon: kesilgan maket rasmi (logotip, globus, kitoblar) */}
        <img
          src={BG}
          alt=""
          className="absolute top-0 left-0 w-full"
          style={{ WebkitMaskImage: "linear-gradient(#000 92%, transparent)", maskImage: "linear-gradient(#000 92%, transparent)" }}
        />

        <h1 className="absolute w-full text-center font-semibold"
          style={{ top: pct(830), fontSize: "max(3.7cqw, 18px)" }}>
          Avtorizatsiya
        </h1>

        {linkNotice && (
          <p role="status" className="absolute inset-x-[5%] top-[4%] rounded-2xl bg-white/95 text-[#14307f] text-center text-sm font-medium px-4 py-3">
            {linkNotice}
          </p>
        )}

        {/* Tugmalar qolgan joyga cho'ziladi: uzun telefonda balandroq */}
        <div className="absolute flex flex-col" style={{ top: pct(895), left: "2.55%", width: "96.1%", bottom: "1.2%", gap: "max(1.2cqw, 6px)" }}>
          <MainButton onClick={() => openSheet("student")} label="O‘quvchi" icon="student" />
          <MainButton onClick={() => openSheet("teacher")} label="O‘qituvchi" icon="teacher" />
          <MainButton onClick={() => openSheet("register")} label="Ro‘yxatdan o‘tish" icon="register" variant="outline" />
          <MainButton onClick={() => openSheet("face")} label="Face ID orqali kirish" icon="face" variant="outline" />
        </div>

        {/* Pastdan ochiladigan panel: faqat tugma bosilganda */}
        {sheet && (
          <>
            <div className="absolute inset-0" style={{ background: "rgba(5,12,40,0.45)" }} onClick={closeSheet} />
            <section
              className="absolute left-0 right-0 bottom-0 flex flex-col rounded-t-[5cqw] shadow-2xl"
              style={{
                maxHeight: "78%",
                background: "linear-gradient(#1a3a9f, #142f86)",
                borderTop: "0.3cqw solid rgba(127,224,245,0.55)",
                padding: "5cqw 5cqw 7cqw",
                animation: "talimSheetUp .28s ease-out",
              }}
              role="dialog"
              aria-label={sheetTitle}
            >
              <div className="flex items-center justify-between mb-[3cqw]">
                <h2 className="font-semibold" style={{ fontSize: "max(4.2cqw, 17px)" }}>{sheetTitle}</h2>
                <button onClick={closeSheet} aria-label="Yopish"
                  className="w-[9cqw] h-[9cqw] rounded-full flex items-center justify-center" style={{ background: "rgba(255,255,255,0.12)" }}>
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="overflow-y-auto overflow-x-hidden" style={{ minHeight: 0 }}>
                {error && (
                  <div role="alert" className="mb-3 p-3 rounded-xl text-sm bg-red-500/30 border border-red-300/50">{error}</div>
                )}

                {notice && (
                  <div role="status" className="mb-3 p-3 rounded-xl text-sm bg-emerald-400/25 border border-emerald-200/50">{notice}</div>
                )}

                {isRegister && stStep === "role" && (
                  <List loading={false} empty=""
                    items={[
                      { key: "student", label: "O‘quvchiman", onClick: () => setStStep("school") },
                      { key: "teacher", label: "O‘qituvchiman", onClick: () => openSheet("teacher-signup") },
                    ]} />
                )}

                {sheet === "teacher-signup" && (
                  <StaffSignup schools={schools} onSuccess={done} onLogin={() => openSheet("teacher")} />
                )}

                {studentFlow && stStep === "school" && (
                  <List loading={loading} empty="Maktablar topilmadi"
                    items={schools.map(s => ({ key: String(s.id), label: s.nom, onClick: () => pickSchool(s) }))} />
                )}

                {studentFlow && stStep === "class" && (
                  <List loading={loading} empty="Sinflar topilmadi"
                    items={classes.map(c => ({ key: c, label: `${c} sinf`, onClick: () => pickClass(c) }))} />
                )}

                {studentFlow && stStep === "student" && (
                  <List loading={loading} empty="O‘quvchilar topilmadi"
                    items={students.map(s => ({ key: s.login, label: s.full_name, onClick: () => { setStudent(s); setPin(""); setNatija(null); setStStep("pin"); } }))} />
                )}

                {studentFlow && stStep === "pin" && (
                  <div data-kod>
                    <div className="flex items-center justify-between mb-2 text-white/80 text-sm">
                      <span className="flex items-center gap-1.5"><Hash className="w-3.5 h-3.5" /> 4 xonali ID</span>
                      <button type="button" onClick={() => setShowPin(v => !v)} className="flex items-center gap-1.5 min-h-10 px-2">
                        {showPin ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />} {showPin ? "Yashirish" : "Ko‘rsatish"}
                      </button>
                    </div>
                    <KodKataklar katak={4} yashirin={!showPin} natija={natija} value={pin}
                      onChange={(v) => { setPin(v); setError(""); }}
                      autoComplete="one-time-code" autoFocus aria-label="4 xonali ID" aria-invalid={!!error}
                      onKeyDown={(e) => { if (e.key === "Enter") void submitPin(); }} />
                    <button data-kod-tugma onClick={submitPin} disabled={pin.length < 4 || (loading && natija?.tur !== "togri")}
                      className="relative overflow-hidden w-full h-14 mt-4 rounded-2xl bg-white text-[#14307f] font-bold disabled:opacity-40 flex items-center justify-center gap-2">
                      {loading && <Loader2 className="w-5 h-5 animate-spin" />} {isRegister ? "Ro'yxatdan o'tish" : "Kirish"}
                      <TogriMuhr natija={natija} />
                    </button>
                    <p className="text-white/60 text-xs mt-3">{isRegister ? "ID ni sinf rahbaringiz beradi. Keyin har safar shu ID bilan kirasiz." : "ID esingizda yo'qmi? Sinf rahbaringizdan so'rang."}</p>
                    <button onClick={() => { setError(""); setNotice(""); setStStep("student"); }} className="mt-3 text-white/70 text-sm underline">Ismni qayta tanlash</button>
                  </div>
                )}

                {isRegister && stStep === "done" && (
                  <div className="text-center py-2">
                    <CheckCircle2 className="w-14 h-14 mx-auto text-emerald-300" />
                    <p className="font-semibold mt-3">{student?.full_name}, ro‘yxatdan o‘tdingiz</p>
                    <p className="text-white/70 text-sm mt-2">ID raqamingizni eslab qoling va hech kimga aytmang. Keyingi safar <b>O‘quvchi</b> tugmasini bosib, shu ID bilan kirasiz.</p>
                    <button onClick={closeSheet} className="w-full h-14 mt-5 rounded-2xl bg-white text-[#14307f] font-bold">Davom etish</button>
                  </div>
                )}

                {sheet === "teacher" && (
                  <IdPasswordForm onSuccess={done} onRegister={() => openSheet("teacher-signup")} />
                )}

                {sheet === "face" && !school && (
                  <List loading={loading} empty="Maktablar topilmadi"
                    items={schools.map(s => ({ key: String(s.id), label: s.nom, onClick: () => pickSchool(s) }))} />
                )}

                {sheet === "face" && school && (
                  <LoginFace maktabId={school.id} onSuccess={done} onBack={() => setSchool(null)} />
                )}
              </div>
            </section>
          </>
        )}
      </main>

      <style>{`@keyframes talimSheetUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
        @media (prefers-reduced-motion: reduce) { [role="dialog"] { animation: none !important; } }`}</style>
    </div>
  );
}

function MainButton({ onClick, label, icon, variant }: {
  onClick: () => void; label: string; icon: "student" | "teacher" | "face" | "register"; variant?: "outline";
}) {
  const outline = variant === "outline";
  return (
    <button
      onClick={onClick}
      className="flex-1 max-h-14 w-full flex items-center justify-center font-semibold active:opacity-80"
      style={{
        borderRadius: "max(1.6cqw, 10px)",
        border: outline ? "0.28cqw solid #4bb4e0" : "0",
        background: outline ? "rgba(70,130,220,0.18)" : "#fff",
        color: outline ? "#fff" : "#14307f",
        fontSize: "max(2.65cqw, 16px)",
        gap: "1.6cqw",
      }}
    >
      <Icon kind={icon} outline={outline} />
      {label}
    </button>
  );
}

function Icon({ kind, outline }: { kind: "student" | "teacher" | "face" | "register"; outline: boolean }) {
  const common = { width: "max(4cqw, 22px)", height: "max(4cqw, 22px)", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, style: { color: outline ? "#7fe0f5" : "#14307f" } };
  if (kind === "student") return (
    <svg {...common} style={{ ...common.style, fill: "currentColor", stroke: "none" }}>
      <path d="M2 6l10-4 10 4-10 4zM7 9h10v2a5 5 0 01-10 0zM3 23c0-5 3-7 6-7l3 3 3-3c3 0 6 2 6 7z" />
    </svg>
  );
  if (kind === "teacher") return (
    <svg {...common} style={{ ...common.style, fill: "currentColor", stroke: "none" }}>
      <circle cx="9" cy="6" r="4" /><path d="M2 22v-5c0-3 3-5 7-5l2 1v9z" />
      <path d="M13 15l4 1 5-1v7l-5 1-4-1zM17 16v7" fill="none" stroke="currentColor" strokeWidth={2} />
    </svg>
  );
  if (kind === "register") return (
    <svg {...common}><circle cx="9" cy="7" r="4" /><path d="M2 21c0-4 3-7 7-7s7 3 7 7M19 8v6M16 11h6" /></svg>
  );
  return (
    <svg {...common}>
      <path d="M2 7V3q0-1 1-1h4M17 2h4q1 0 1 1v4M22 17v4q0 1-1 1h-4M7 22H3q-1 0-1-1v-4M8 8v2M16 8v2M12 8v5h-1M8 16q4 3 8 0" />
    </svg>
  );
}

export function List({ items, empty, loading }: { items: { key: string; label: string; onClick: () => void }[]; empty: string; loading: boolean }) {
  if (loading) return <div className="flex justify-center py-10"><Loader2 className="w-7 h-7 animate-spin" /></div>;
  if (!items.length) return <p className="text-white/70 py-6">{empty}</p>;
  return (
    <div className="space-y-2">
      {items.map(i => (
        <button key={i.key} onClick={i.onClick}
          className="w-full min-h-14 py-3 rounded-2xl bg-white text-[#14307f] font-semibold text-left px-5 flex items-center justify-between active:scale-[0.98] transition">
          <span className="break-words">{i.label}</span>
          <ChevronRight className="w-5 h-5 opacity-50 shrink-0" />
        </button>
      ))}
    </div>
  );
}
