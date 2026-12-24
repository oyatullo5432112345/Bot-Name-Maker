// O'qituvchining ro'yxatdan o'tishi: maktab → ism → rahbariyat bergan ID → o'zi yaratgan parol.
import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2, Search } from "lucide-react";
import { KodKataklar, TogriMuhr, togriKutish, type KodNatija } from "./kod-kataklar";
import { List } from "./login-page";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";
const INPUT = "w-full h-14 px-4 rounded-2xl bg-white text-[#14307f] text-lg font-semibold outline-none focus:ring-4 focus:ring-cyan-300/50";

type Session = Record<string, unknown> & { token: string };
interface Named { id: string; full_name: string }

/** Serverdagi qoida bilan bir xil (staff-signup.routes.ts) */
function passwordProblem(p: string): string | null {
  if (p.length < 8) return "Parol kamida 8 belgi bo'lsin";
  if (/\s/.test(p)) return "Parolda bo'sh joy bo'lmasin";
  if (/^\d+$/.test(p)) return "Parolda kamida bitta harf bo'lsin";
  return null;
}

export function StaffSignup({ schools, onSuccess, onLogin }: {
  schools: { id: number; nom: string }[];
  onSuccess: (d: Session) => void;
  onLogin: () => void;
}) {
  const [names, setNames] = useState<Named[] | null>(null);
  const [search, setSearch] = useState("");
  const [me, setMe] = useState<Named | null>(null);
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [repeat, setRepeat] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [natija, setNatija] = useState<KodNatija | null>(null);
  const [session, setSession] = useState<Session | null>(null);

  async function pickSchool(id: number) {
    setLoading(true);
    setError("");
    const r = await fetch(`${API_BASE}/staff-signup/names?maktab_id=${id}`).catch(() => null);
    if (r?.ok) setNames(await r.json());
    else setError("Ro'yxatni yuklab bo'lmadi. Internetni tekshirib, qayta urining.");
    setLoading(false);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!me || loading || natija?.tur === "togri") return;
    const problem = !/^\d{4,8}$/.test(loginId) ? "ID ni to'g'ri yozing"
      : passwordProblem(password) ?? (password !== repeat ? "Ikkala parol bir xil emas" : null);
    if (problem) { setError(problem); return; }
    setLoading(true);
    setError("");
    try {
      const r = await fetch(`${API_BASE}/staff-signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staff_id: me.id, login_id: loginId, password }),
      });
      const d = (await r.json().catch(() => ({}))) as Partial<Session> & { error?: string };
      if (!r.ok || !d.token) { setError(d.error ?? "Ro'yxatdan o'tib bo'lmadi. Qayta urinib ko'ring."); if (r.status === 401) setNatija({ tur: "xato", kod: loginId }); return; }
      localStorage.setItem("talim_auth_token", d.token);
      setNatija({ tur: "togri", kod: loginId });
      await togriKutish();
      setSession(d as Session);
    } catch {
      setError("Internet aloqasini tekshiring.");
    } finally {
      setLoading(false);
    }
  }

  if (session) return (
    <div className="text-center py-2">
      <CheckCircle2 className="w-14 h-14 mx-auto text-emerald-300" />
      <p className="font-semibold mt-3">{me?.full_name}, ro‘yxatdan o‘tdingiz</p>
      <p className="text-white/70 text-sm mt-2">Keyingi safar <b>O‘qituvchi</b> tugmasini bosib, ID <b>{loginId}</b> va o‘zingiz yaratgan parol bilan kirasiz.</p>
      <button onClick={() => onSuccess(session)} className="w-full h-14 mt-5 rounded-2xl bg-white text-[#14307f] font-bold">Davom etish</button>
    </div>
  );

  return (
    <div>
      {error && <div role="alert" className="mb-3 p-3 rounded-xl text-sm bg-red-500/30 border border-red-300/50">{error}</div>}

      {!names && (
        <>
          <p className="text-white/70 text-sm mb-3">Maktabingizni tanlang</p>
          <List loading={loading} empty="Maktablar topilmadi"
            items={schools.map((s) => ({ key: String(s.id), label: s.nom, onClick: () => void pickSchool(s.id) }))} />
        </>
      )}

      {names && !me && (
        <>
          {names.length > 0 && <p className="text-white/80 text-base mb-3">Ismingizni tanlang. Oldin kirgan bo‘lsangiz ham qayta o‘tasiz.</p>}
          {names.length > 8 && (
            <label className="relative block mb-3">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-[#14307f]/60" />
              <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Ismingizni yozing" aria-label="Ism bo‘yicha qidirish" className={`${INPUT} pl-12`} />
            </label>
          )}
          <List loading={false} empty={search ? "Bunday ism topilmadi" : "Bu maktabda hamma o‘qituvchi ro‘yxatdan o‘tgan yoki hali qo‘shilmagan."}
            items={names.filter((n) => n.full_name.toLowerCase().includes(search.trim().toLowerCase())).map((n) => ({ key: n.id, label: n.full_name, onClick: () => { setMe(n); setNatija(null); setError(""); } }))} />
          <p className="text-white/70 text-sm mt-4">
            Ismingiz yo‘qmi? Ro‘yxatdan o‘tgan bo‘lsangiz, ID va parolingiz bilan kiring. Parolni unutgan bo‘lsangiz, direktor yoki zavuchga ayting.
          </p>
          <button onClick={onLogin} className="mt-3 text-white/80 text-sm underline">Parolim bor, kirish</button>
          <button onClick={() => { setNames(null); setSearch(""); setError(""); }} className="mt-3 ml-5 text-white/80 text-sm underline">Boshqa maktab</button>
        </>
      )}

      {me && (
        <form data-kod onSubmit={submit} noValidate className="space-y-3">
          <p className="font-semibold">{me.full_name}</p>
          <label className="block">
            <span className="block text-white/80 text-sm mb-1.5">Kirish ID (5 xonali raqam). Oldingi ID ham bo‘ladi</span>
            <KodKataklar katak={5} maxLength={8} natija={natija} value={loginId}
              onChange={(v) => { setLoginId(v); setError(""); }}
              autoComplete="username" autoFocus aria-label="Kirish ID" />
          </label>
          <label className="block">
            <span className="block text-white/80 text-sm mb-1.5">O‘zingiz parol o‘ylab toping (kamida 8 belgi, harf ham bo‘lsin)</span>
            <input type={show ? "text" : "password"} value={password} onChange={(e) => { setPassword(e.target.value); setError(""); }}
              autoComplete="new-password" maxLength={64} className={INPUT} />
          </label>
          <label className="block">
            <span className="block text-white/80 text-sm mb-1.5">Parolni takrorlang</span>
            <input type={show ? "text" : "password"} value={repeat} onChange={(e) => { setRepeat(e.target.value); setError(""); }}
              autoComplete="new-password" maxLength={64} className={INPUT} />
          </label>
          <p className="text-white/70 text-sm">ID ni bilmasangiz, direktor yoki zavuchdan so‘rang.</p>
          <label className="flex items-center gap-2 text-white/80 text-sm">
            <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} className="w-4 h-4" /> Parolni ko‘rsatish
          </label>
          <button type="submit" data-kod-tugma disabled={loading && natija?.tur !== "togri"}
            className="relative overflow-hidden w-full h-14 rounded-2xl bg-white text-[#14307f] font-bold disabled:opacity-40 flex items-center justify-center gap-2">
            {loading && <Loader2 className="w-5 h-5 animate-spin" />} Ro‘yxatdan o‘tish
            <TogriMuhr natija={natija} />
          </button>
          <button type="button" onClick={() => { setMe(null); setError(""); }} className="text-white/70 text-sm underline">Ismni qayta tanlash</button>
        </form>
      )}
    </div>
  );
}
