// O'qituvchining ro'yxatdan o'tishi: rahbariyat bergan ID → platforma tanidi → o'zi yaratgan parol.
import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, LockKeyhole } from "lucide-react";
import { BOSH_TELEFON, TelefonMaydoni, toliqTelefon } from "./telefon-maydoni";
import { KodKataklar, TogriMuhr, togriKutish, type KodNatija } from "./kod-kataklar";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const INPUT = "w-full h-14 px-4 rounded-xl border border-white/30 bg-[#0a1122] text-white text-lg font-semibold outline-none focus:ring-2 focus:ring-inset focus:ring-cyan-300";
const TUGMA = "relative overflow-hidden w-full h-14 rounded-xl bg-blue-600 text-white font-bold disabled:opacity-40 flex items-center justify-center gap-2";

type Session = Record<string, unknown> & { token: string };
interface Men { full_name: string; maktab: string }

/** Serverdagi qoida bilan bir xil (staff-signup.routes.ts) */
function passwordProblem(p: string): string | null {
  if (p.length < 8) return "Parol kamida 8 belgi bo'lsin";
  if (/\s/.test(p)) return "Parolda bo'sh joy bo'lmasin";
  if (/^\d+$/.test(p)) return "Parolda kamida bitta harf bo'lsin";
  return null;
}

/** Shu telefonning belgisi: bitta Wi-Fi'da bir ustozning xatosi hamkasblarini bloklab qo'ymasin */
function qurilma(): string {
  const K = "talim_qurilma";
  let v = localStorage.getItem(K);
  if (!v) { v = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""); localStorage.setItem(K, v); }
  return v;
}

const soat = (s: number) => {
  const h = Math.floor(s / 3600), m = String(Math.floor((s % 3600) / 60)).padStart(2, "0"), q = String(s % 60).padStart(2, "0");
  return h ? `${h}:${m}:${q}` : `${m}:${q}`;
};

export function StaffSignup({ onSuccess, onLogin }: { onSuccess: (d: Session) => void; onLogin: () => void }) {
  const [loginId, setLoginId] = useState("");
  const [men, setMen] = useState<Men | null>(null);
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [telefon, setTelefon] = useState(BOSH_TELEFON);
  const [otgan, setOtgan] = useState(false);
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [natija, setNatija] = useState<KodNatija | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [gacha, setGacha] = useState(0);
  const [hozir, setHozir] = useState(() => Date.now());
  const kutish = Math.max(0, Math.ceil((gacha - hozir) / 1000));

  useEffect(() => {
    if (!gacha) return;
    const t = setInterval(() => { setHozir(Date.now()); if (Date.now() >= gacha) { setGacha(0); setError(""); } }, 500);
    return () => clearInterval(t);
  }, [gacha]);

  async function yubor<T>(yol: string, body: object): Promise<T | null> {
    const r = await fetch(`${API_BASE}/staff-signup${yol}`, {
      method: "POST", headers: { "Content-Type": "application/json", "X-Qurilma": qurilma() }, body: JSON.stringify(body),
    });
    const d = (await r.json().catch(() => ({}))) as T & { error?: string; kutish?: number; code?: string };
    if (r.ok) return d;
    if (d.code === "already_registered") { setOtgan(true); setMen(null); setLoginId(""); }
    setError(d.error ?? "Bo'lmadi. Qayta urinib ko'ring.");
    if (d.kutish) { setHozir(Date.now()); setGacha(Date.now() + d.kutish * 1000); }
    if (r.status === 401 || d.kutish) { setMen(null); setNatija({ tur: "xato", kod: loginId }); setLoginId(""); }
    return null;
  }

  async function bajar(ish: () => Promise<void>) {
    if (loading) return;
    setLoading(true);
    setError("");
    try { await ish(); } catch { setError("Internet aloqasini tekshiring."); } finally { setLoading(false); }
  }

  const tekshir = (e: FormEvent) => {
    e.preventDefault();
    if (kutish || natija?.tur === "togri" || loginId.length < 4) return;
    void bajar(async () => {
      const d = await yubor<Men>("/check", { login_id: loginId });
      if (!d) return;
      setNatija({ tur: "togri", kod: loginId });
      await togriKutish();
      setNatija(null);
      setMen(d);
    });
  };

  const saqla = (e: FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(password) ?? (password !== repeat ? "Ikkala parol bir xil emas" : null) ?? (toliqTelefon(telefon.matn) ? null : "Telefon raqamingizni to'liq yozing. Masalan: 90 123 45 67");
    if (problem) { setError(problem); return; }
    void bajar(async () => {
      const d = await yubor<Session>("", { login_id: loginId, password, telefon: telefon.matn, tg_kontakt: telefon.tgKontakt });
      if (!d) return;
      localStorage.setItem("talim_auth_token", d.token);
      setSession(d);
    });
  };

  if (session) return (
    <div className="text-center py-2">
      <CheckCircle2 className="w-14 h-14 mx-auto text-emerald-300" />
      <p className="font-semibold mt-3">{men?.full_name}, ro‘yxatdan o‘tdingiz</p>
      <p className="text-white/70 text-sm mt-2">Keyingi safar <b>O‘qituvchi</b> tugmasini bosib, ID <b>{loginId}</b> va o‘zingiz yaratgan parol bilan kirasiz.</p>
      <button onClick={() => onSuccess(session)} className="w-full h-14 mt-5 rounded-xl bg-blue-600 text-white font-bold">Davom etish</button>
    </div>
  );

  const xato = error && <div role="alert" className="mb-3 p-3 rounded-xl text-sm bg-red-500/30 border border-red-300/50">{error}</div>;

  if (otgan) return (
    <div className="py-2 text-center">
      <CheckCircle2 className="mx-auto h-14 w-14 text-emerald-300" />
      <p className="mt-3 font-semibold">Siz ro‘yxatdan o‘tgansiz</p>
      <p className="mt-2 text-sm text-white/70">Bu ID bilan qayta ro‘yxatdan o‘tib bo‘lmaydi. ID va o‘zingiz yaratgan parol bilan kiring.</p>
      <button type="button" onClick={onLogin} className={`${TUGMA} mt-5`}>Kirish</button>
      <button type="button" onClick={() => { setOtgan(false); setError(""); }} className="mt-2 min-h-11 text-sm text-white/80 underline">Boshqa ID yozish</button>
    </div>
  );

  if (men) return (
    <form onSubmit={saqla} noValidate>
      {xato}
      <div className="mb-4 flex items-center gap-3 rounded-2xl border border-emerald-200/50 bg-emerald-400/20 p-3">
        <CheckCircle2 className="h-7 w-7 shrink-0 text-emerald-300" />
        <span className="min-w-0"><b className="block break-words leading-snug">{men.full_name}</b><span className="text-sm text-white/80">{men.maktab}</span></span>
      </div>
      <div className="space-y-3">
        <input type="hidden" autoComplete="username" value={loginId} readOnly />
        <label className="block">
          <span className="block text-white/80 text-sm mb-1.5">Parol o‘ylab toping (kamida 8 belgi, harf ham bo‘lsin)</span>
          <input type={show ? "text" : "password"} value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }}
            autoComplete="new-password" autoFocus maxLength={64} className={INPUT} />
        </label>
        <label className="block">
          <span className="block text-white/80 text-sm mb-1.5">Parolni takrorlang</span>
          <input type={show ? "text" : "password"} value={repeat} onChange={(e) => { setRepeat(e.target.value); setError(""); }}
            autoComplete="new-password" maxLength={64} className={INPUT} />
        </label>
        <label className="flex min-h-11 items-center gap-2 text-white/80 text-sm">
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="w-5 h-5" /> Parolni ko‘rsatish
        </label>
        <TelefonMaydoni value={telefon} onChange={(v) => { setTelefon(v); setError(""); }} />
        <button type="submit" disabled={loading} className={TUGMA}>{loading && <Loader2 className="w-5 h-5 animate-spin" />} Parolni saqlash</button>
        <button type="button" onClick={() => { setMen(null); setLoginId(""); setPassword(""); setRepeat(""); setError(""); }} className="min-h-11 text-white/80 text-sm underline">Bu men emasman</button>
      </div>
    </form>
  );

  return (
    <form data-kod onSubmit={tekshir} noValidate>
      {xato}
      <p className="mb-2 text-white/80 text-sm">Direktor yoki zavuch bergan 5 xonali ID ni yozing</p>
      <KodKataklar katak={5} maxLength={8} natija={natija} value={loginId} onChange={(v) => { setLoginId(v); if (!kutish) setError(""); }}
        autoComplete="off" autoFocus aria-label="Kirish ID" aria-invalid={!!error} disabled={kutish > 0} />
      <button type="submit" data-kod-tugma disabled={kutish > 0 || loginId.length < 4 || (loading && natija?.tur !== "togri")} className={`${TUGMA} mt-4`}>
        {kutish > 0 ? <><LockKeyhole className="h-5 w-5" /> <span className="tabular-nums">{soat(kutish)}</span></> : <>{loading && <Loader2 className="w-5 h-5 animate-spin" />} Tekshirish</>}
        <TogriMuhr natija={natija} />
      </button>
      <p className="mt-3 text-white/70 text-sm">3 marta xato yozilsa, 5 daqiqa kutiladi. Keyingi har xatoda kutish vaqti ko‘payadi.</p>
      <button type="button" onClick={onLogin} className="mt-2 min-h-11 text-white/80 text-sm underline">Parolim bor, kirish</button>
    </form>
  );
}
