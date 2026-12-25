// Kirish sahifasi: haqiqiy sinfxona surati (Unsplash, bepul litsenziya: photo-1580582932707-520aed937b7b) va kim kirishini tanlash. Tugma bosilsa panel ochiladi:
// o'quvchi va ro'yxatdan o'tish (maktab → sinf → ism → 4 xonali ID), o'qituvchi (5 xonali ID + parol),
// Ro'yxatdan o'tishda avval kim ekani so'raladi: o'quvchi yoki o'qituvchi (staff-signup.tsx).
// Face ID (maktab → yuz). Panel faqat tugma bosilganda ko'rinadi.

import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/lib/use-auth";
import { IdPasswordForm } from "./id-password-form";
import { KodKataklar, TogriMuhr, togriKutish, type KodNatija } from "./kod-kataklar";
import { Guirlanda } from "@/components/qish-bezak";
import { LoginFace } from "./login-face";
import { StaffSignup } from "./staff-signup";
import { CheckCircle2, ChevronLeft, ChevronRight, X, GraduationCap, Loader2, Hash, Eye, EyeOff, Presentation, ScanFace, Search, UserPlus, UsersRound } from "lucide-react";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const RASM = import.meta.env.BASE_URL + "imagine/kirish/";
const QADAM: StStep[] = ["school", "class", "student", "pin"];

type Sheet = null | "student" | "register" | "teacher" | "teacher-signup" | "face";
type StStep = "role" | "school" | "class" | "student" | "pin" | "done";
interface School { id: number; nom: string; }
interface Student { login: string; full_name: string; }
interface ClassRow { class_name: string; }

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
    setClasses(data.map(c => c.class_name).sort((a, b) => a.localeCompare(b, "uz", { numeric: true })));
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

  const qadam = studentFlow ? QADAM.indexOf(stStep) : -1;
  function orqaga() {
    setError("");
    setNotice("");
    setNatija(null);
    if (sheet === "face") setSchool(null);
    else setStStep(QADAM[qadam - 1]!);
  }

  return (
    <div className="relative min-h-[100dvh] overflow-hidden bg-[#0a1122] text-white" style={{ fontFamily: "Inter, sans-serif" }}>
      <picture aria-hidden className="absolute inset-x-0 top-0 block h-[62dvh] lg:h-full">
        <source media="(min-width: 1024px)" srcSet={`${RASM}sinfxona.webp`} />
        <img src={`${RASM}sinfxona-tik.webp`} alt="" fetchPriority="high" className="h-full w-full object-cover object-[50%_30%] lg:object-center" />
      </picture>
      {/* Yozuvlar o'qiladigan bo'lishi uchun rasm chetlari qoraytiriladi */}
      <div aria-hidden className="absolute inset-x-0 top-0 h-[62dvh] bg-[linear-gradient(rgba(10,17,34,.72),transparent_24%,transparent_52%,#0a1122)] lg:h-full lg:bg-[linear-gradient(90deg,transparent_45%,rgba(10,17,34,.78)),linear-gradient(rgba(10,17,34,.6),transparent_22%)]" />
      <Guirlanda className="relative -mb-11 sm:-mb-14" />
      <main className="relative isolate mx-auto flex min-h-[100dvh] max-w-md flex-col px-4 pb-6 pt-4 in-data-[season=winter]:pt-14 md:max-w-xl lg:max-w-none lg:px-12 lg:py-8 lg:in-data-[season=winter]:pt-16">
        <header className="flex items-center gap-3">
          <img src={import.meta.env.BASE_URL + "imagine/belgi.webp"} alt="" className="h-12 w-12 rounded-xl" />
          <span className="text-lg font-semibold leading-tight">Ta‘lim <span className="block text-sm font-medium text-white/80">Platforma</span></span>
        </header>

        <div className="relative mt-auto pt-[24dvh] lg:my-auto lg:ml-auto lg:w-[27rem] lg:rounded-2xl lg:border lg:border-white/15 lg:bg-[#0a1122]/85 lg:p-8 lg:shadow-2xl lg:backdrop-blur-md">
          {/* Past ekranda sarlavha surat ustiga chiqsa ham o'qiladi */}
          <div aria-hidden className="absolute -inset-x-4 -bottom-6 top-[calc(24dvh-4.5rem)] -z-10 bg-[linear-gradient(transparent,rgba(10,17,34,.88)_5rem,#0a1122_11rem)] md:hidden" />
          <h1 className="text-[1.75rem] font-bold leading-tight tracking-tight">Platformaga kirish</h1>
          <p className="mb-4 mt-1 text-sm text-white/75">Kim ekaningizni tanlang</p>
          {linkNotice && (
            <p role="status" className="mb-3 rounded-xl bg-white px-4 py-3 text-sm font-medium text-[#14307f]">{linkNotice}</p>
          )}
          <div className="grid grid-cols-2 gap-3">
            <KimKarta onClick={() => openSheet("student")} label="O‘quvchi" izoh="4 xonali ID bilan" Belgi={GraduationCap} />
            <KimKarta onClick={() => openSheet("teacher")} label="O‘qituvchi" izoh="ID va parol bilan" Belgi={Presentation} />
          </div>
          <div className="mt-3 divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/15 bg-[#111b33]">
            <Qator onClick={() => openSheet("register")} label="Ro‘yxatdan o‘tish" izoh="Birinchi marta kirayotganlar uchun" Belgi={UserPlus} />
            <Qator onClick={() => openSheet("face")} label="Face ID orqali kirish" izoh="Yuzingizni kameraga ko‘rsating" Belgi={ScanFace} />
            <Qator onClick={() => setLocation("/ota-ona")} label="Ota-onalar uchun" izoh="Farzandingiz davomati va baholari" Belgi={UsersRound} />
          </div>
        </div>
      </main>

      {/* Tugma bosilganda ochiladigan panel: telefonda pastdan, kompyuterda o'rtada */}
        {sheet && (
          <div className="fixed inset-0 z-40 flex items-end justify-center lg:items-center">
            <div className="absolute inset-0 bg-[#050912]/70" onClick={closeSheet} />
            <section
              className="relative flex max-h-[86dvh] w-full max-w-md flex-col rounded-t-3xl border-t border-white/15 bg-[#0f1930] px-5 pb-7 pt-5 shadow-2xl lg:rounded-2xl lg:border"
              style={{ animation: "talimSheetUp .28s ease-out" }}
              role="dialog"
              aria-label={sheetTitle}
            >
              <div className="mb-3 flex items-center gap-3">
                {(qadam > 0 || (sheet === "face" && school)) && (
                  <button onClick={orqaga} aria-label="Orqaga" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10">
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                )}
                <h2 className="min-w-0 flex-1 break-words text-lg font-semibold leading-snug">{sheetTitle}</h2>
                <button onClick={closeSheet} aria-label="Yopish" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10">
                  <X className="h-5 w-5" />
                </button>
              </div>
              {qadam >= 0 && (
                <div role="img" aria-label={`${qadam + 1}-qadam, jami 4 ta`} className="mb-4 grid grid-cols-4 gap-1.5">
                  {QADAM.map((q, i) => <span key={q} className={`h-1.5 rounded-full transition-colors ${i <= qadam ? "bg-blue-400" : "bg-white/20"}`} />)}
                </div>
              )}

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
                  <StaffSignup onSuccess={done} onLogin={() => openSheet("teacher")} />
                )}

                {studentFlow && stStep === "school" && (
                  <List loading={loading} empty="Maktablar topilmadi"
                    items={schools.map(s => ({ key: String(s.id), label: s.nom, onClick: () => pickSchool(s) }))} />
                )}

                {studentFlow && stStep === "class" && (
                  loading || !classes.length ? <List loading={loading} empty="Sinflar topilmadi" items={[]} /> : (
                    <div className="grid grid-cols-3 gap-2">
                      {classes.map(c => (
                        <button key={c} onClick={() => pickClass(c)} aria-label={`${c} sinf`}
                          className="min-h-14 rounded-xl border border-white/12 bg-white/[.07] px-1 text-lg font-semibold transition active:scale-[0.97]">{c}</button>
                      ))}
                    </div>
                  )
                )}

                {studentFlow && stStep === "student" && (
                  <List qidirish loading={loading} empty="O‘quvchilar topilmadi"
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
                      className="relative overflow-hidden w-full h-14 mt-4 rounded-xl bg-blue-600 text-white font-bold disabled:opacity-40 flex items-center justify-center gap-2">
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
                    <button onClick={closeSheet} className="w-full h-14 mt-5 rounded-xl bg-blue-600 text-white font-bold">Davom etish</button>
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
          </div>
        )}

      <style>{`@keyframes talimSheetUp { from { transform: translateY(60%); opacity: 0; } }
        @media (prefers-reduced-motion: reduce) { [role="dialog"] { animation: none !important; } }`}</style>
    </div>
  );
}

function KimKarta({ onClick, label, izoh, Belgi }: { onClick: () => void; label: string; izoh: string; Belgi: typeof UserPlus }) {
  return (
    <button onClick={onClick} aria-label={label}
      className="flex flex-col items-start rounded-2xl bg-white p-4 text-left text-[#0f1930] shadow-lg shadow-black/30 transition hover:bg-blue-50 active:scale-[.98]">
      <Belgi className="h-8 w-8 text-[#1d4ed8]" strokeWidth={1.75} />
      <span className="mt-3 text-lg font-bold leading-tight">{label}</span>
      <span className="mt-0.5 text-sm text-slate-600">{izoh}</span>
    </button>
  );
}

function Qator({ onClick, label, izoh, Belgi }: { onClick: () => void; label: string; izoh: string; Belgi: typeof UserPlus }) {
  return (
    <button onClick={onClick} aria-label={label} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition hover:bg-white/5 active:bg-white/10">
      <Belgi className="h-5 w-5 shrink-0 text-blue-300" />
      <span className="min-w-0 flex-1"><span className="block font-semibold">{label}</span><span className="block text-xs text-white/75">{izoh}</span></span>
      <ChevronRight className="h-5 w-5 shrink-0 text-white/60" />
    </button>
  );
}

function List({ items, empty, loading, qidirish }: {
  items: { key: string; label: string; onClick: () => void }[]; empty: string; loading: boolean;
  /** Ro'yxat uzun bo'lsa ism bo'yicha qidiruv chiqadi */
  qidirish?: boolean;
}) {
  const [q, setQ] = useState("");
  if (loading) return <div className="flex justify-center py-10"><Loader2 className="w-7 h-7 animate-spin" /></div>;
  if (!items.length) return <p className="text-white/70 py-6">{empty}</p>;
  const topildi = items.filter(i => i.label.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="space-y-2">
      {qidirish && items.length > 8 && (
        <label className="relative block">
          <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-white/70" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ismingizni yozing" aria-label="Ism bo‘yicha qidirish"
            className="h-12 w-full rounded-2xl border border-white/30 bg-[#0a1122] pl-12 pr-4 text-base text-white outline-none placeholder:text-white/60 focus:ring-2 focus:ring-cyan-300/60" />
        </label>
      )}
      {!topildi.length && <p className="py-4 text-white/70">Bunday ism topilmadi</p>}
      {topildi.map(i => (
        <button key={i.key} onClick={i.onClick}
          className="w-full min-h-14 py-3 rounded-xl border border-white/12 bg-white/[.07] font-semibold text-left px-4 flex items-center justify-between active:scale-[0.98] transition">
          <span className="break-words">{i.label}</span>
          <ChevronRight className="w-5 h-5 opacity-50 shrink-0" />
        </button>
      ))}
    </div>
  );
}
