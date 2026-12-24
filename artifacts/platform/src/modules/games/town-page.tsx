// Maktab olami — tanga bilan o'z milliy shaharchangni qurasan va kuchaytirasan.
// Urush yo'q; har bino daraja oshgani sari ko'rinishi boyib, Registon uslubidagi
// gumbaz va oltin bezaklar paydo bo'ladi.
import { useEffect, useState } from "react";
import { Link } from "wouter";
import { ArrowLeft, Loader2, Snowflake } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/face";

const INK = "#0E1230";
const INK2 = "#161B3C";
const PANEL = "#1B2150";
const GOLD = "#E8B04B";
const CREAM = "#F3EEE2";
const TEAL = "#1EA896";

interface Building { key: string; name: string; emoji: string; level: number; max: number; income: number; next_cost: number | null }
interface Avatar { id: string; name: string; emoji: string }
interface Unvon { title: string; emoji: string; color: string }
interface GameState { total: number; buildings: Building[]; avatar: string; avatars: Avatar[]; unvon?: Unvon; income_per_hour: number; accrued: number; cap_hours: number }

const ACCENT: Record<string, string> = {
  maktab: GOLD, kutubxona: TEAL, ingliz: "#4759C4",
  matematika: "#C0392B", milliy_kiyim: "#C2487E", qahramon: "#1F9D6B",
};
// 3D rasmli binolar
const PHOTOS: Record<string, string> = { maktab: "/imagine/maktab-karta.jpg", kutubxona: "/imagine/kutubxona-karta.jpg" };
const accentOf = (k: string) => ACCENT[k] ?? GOLD;

// Tepadagi muz sumalaklari
function IcicleHeader() {
  return (
    <svg viewBox="0 0 360 55" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 top-0 z-20 h-9 w-full" aria-hidden>
      <defs>
        <linearGradient id="iceGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.98" />
          <stop offset="55%" stopColor="#bae6fd" stopOpacity="0.92" />
          <stop offset="100%" stopColor="#7dd3fc" stopOpacity="0.78" />
        </linearGradient>
      </defs>
      <path
        d="M0,0 L360,0 L360,18 Q345,22 338,48 Q332,20 322,22 Q314,52 306,20 Q292,16 284,38 Q278,16 260,12 Q220,6 180,10 Q140,14 95,12 Q78,14 70,44 Q64,16 52,18 Q44,54 36,22 Q24,20 14,42 Q6,20 0,18 Z"
        fill="url(#iceGrad)"
      />
    </svg>
  );
}

// Qolgan binolar uchun qorli gumbaz/obida tasviri
function SnowyFacade({ level, max, color }: { level: number; max: number; color: string }) {
  const p = level / max;
  const bodyH = 46 + p * 46;
  const floors = Math.min(1 + Math.floor(level / 2), 5);
  const hasDome = level >= 4;
  const gold = level >= 7;
  const topY = 118 - bodyH;
  const windows: React.ReactElement[] = [];
  for (let f = 0; f < floors; f++) {
    for (let c = 0; c < 3; c++) {
      windows.push(
        <rect
          key={`${f}-${c}`}
          x={28 + c * 16}
          y={topY + 12 + f * ((bodyH - 16) / floors)}
          width="9"
          height={Math.max(7, (bodyH - 16) / floors - 6)}
          rx="2"
          fill="rgba(255,240,200,0.88)"
        />
      );
    }
  }
  return (
    <svg viewBox="0 0 100 120" className="mx-auto h-32 w-28 drop-shadow-[0_10px_18px_rgba(0,0,0,0.5)]" aria-hidden>
      <defs>
        <linearGradient id={`b-${color}-${level}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} />
          <stop offset="1" stopColor="rgba(0,0,0,0.35)" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="116" rx="34" ry="5" fill="rgba(240,249,255,0.4)" />
      <rect x="22" y={topY} width="56" height={bodyH} rx="4" fill={`url(#b-${color}-${level})`} stroke={gold ? GOLD : "rgba(255,255,255,0.22)"} strokeWidth={gold ? 2 : 1} />
      {windows}
      {hasDome ? (
        <>
          <path d={`M22 ${topY} Q50 ${topY - 26} 78 ${topY} Z`} fill={TEAL} stroke={gold ? GOLD : "#ffffff"} strokeWidth={gold ? 2 : 1.2} />
          <rect x="48" y={topY - 34} width="4" height="12" fill={GOLD} />
          <circle cx="50" cy={topY - 35} r="3" fill={GOLD} />
        </>
      ) : (
        <>
          <path d={`M18 ${topY} L50 ${topY - 16} L82 ${topY} Z`} fill={color} stroke="rgba(255,255,255,0.2)" strokeWidth="1" />
          {/* Tom ustidagi qor qatlami */}
          <path d={`M16 ${topY} L50 ${topY - 18} L84 ${topY} Q70 ${topY + 4} 50 ${topY - 12} Q30 ${topY + 4} 16 ${topY} Z`} fill="#f8fafc" />
        </>
      )}
      {gold && <rect x="40" y={118 - 20} width="20" height="20" rx="2" fill="rgba(0,0,0,0.3)" stroke={GOLD} strokeWidth="1.5" />}
    </svg>
  );
}

export default function MaktabOlami() {
  const { toast } = useToast();
  const [st, setSt] = useState<GameState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState("");
  const [pop, setPop] = useState("");
  const [liveAccrued, setLiveAccrued] = useState(0);

  useEffect(() => {
    void (async () => {
      try { const d = await api<GameState>("/tanga/game"); setSt(d); setLiveAccrued(d.accrued ?? 0); }
      catch (e) { toast({ variant: "destructive", title: "Yuklab bo'lmadi", description: (e as Error).message }); }
      finally { setLoading(false); }
    })();
  }, [toast]);

  const perHour = st ? st.buildings.reduce((s, b) => s + b.level, 0) : 0;
  const cap = perHour * (st?.cap_hours ?? 8);
  useEffect(() => {
    if (perHour <= 0) return;
    const t = setInterval(() => setLiveAccrued((a) => Math.min(a + perHour / 3600, cap)), 1000);
    return () => clearInterval(t);
  }, [perHour, cap]);

  const claimIdle = async () => {
    if (busy || !st || liveAccrued < 1) return;
    setBusy("claim");
    try {
      const r = await api<{ claimed: number; total: number }>("/tanga/game/claim", { method: "POST" });
      setSt({ ...st, total: r.total, accrued: 0 });
      setLiveAccrued(0);
      if (r.claimed > 0) toast({ title: `+${r.claimed} 🪙`, description: "Shaharcha daromadi yig'ildi!" });
    } catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBusy(""); }
  };

  const upgrade = async (b: Building) => {
    if (busy || !st || b.next_cost == null) return;
    if (st.total < b.next_cost) { toast({ variant: "destructive", title: "Tanga yetarli emas", description: `Kerak: ${b.next_cost} 🪙` }); return; }
    setBusy(b.key);
    try {
      const r = await api<{ level: number; total: number; next_cost: number | null }>("/tanga/game/upgrade", { method: "POST", body: JSON.stringify({ key: b.key }) });
      setSt({ ...st, total: r.total, buildings: st.buildings.map((x) => x.key === b.key ? { ...x, level: r.level, income: r.level, next_cost: r.next_cost } : x) });
      setPop(b.key); setTimeout(() => setPop(""), 500);
    } catch (e) { toast({ variant: "destructive", title: "Bo'lmadi", description: (e as Error).message }); }
    finally { setBusy(""); }
  };

  return (
    <div style={{ minHeight: "100vh", background: `linear-gradient(180deg, #241B4A 0%, ${INK2} 42%, ${INK} 100%)`, color: CREAM }}>
      <style>{`@keyframes mo-rise{0%{transform:translateY(6px) scale(.96)}60%{transform:translateY(-3px) scale(1.04)}100%{transform:translateY(0) scale(1)}} .mo-rise{animation:mo-rise .5s ease}`}</style>
      <div style={{ maxWidth: 520, margin: "0 auto", padding: "16px 16px 40px" }}>
        {/* Yuqori panel */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
          <Link href="/intellektual" style={{ display: "inline-flex", alignItems: "center", gap: 6, color: "rgba(243,238,226,0.7)", fontSize: 14 }}>
            <ArrowLeft size={18} /> O'yinlar
          </Link>
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, background: PANEL, border: `1px solid ${GOLD}55`, borderRadius: 999, padding: "6px 14px", fontWeight: 700, color: GOLD }}>🪙 {st?.total ?? "…"}</div>
          </div>
        </div>

        {/* Sarlavha */}
        <div style={{ textAlign: "center", marginBottom: 4 }}>
          <h1 style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.01em", margin: 0 }}>Maktab olami</h1>
          {st?.unvon && <p style={{ margin: "4px 0 0", fontSize: 13, color: st.unvon.color, fontWeight: 600 }}>{st.unvon.emoji} {st.unvon.title}</p>}
        </div>

        {loading ? (
          <div style={{ display: "flex", justifyContent: "center", padding: 60 }}><Loader2 className="animate-spin" color={GOLD} /></div>
        ) : !st ? (
          <div style={{ textAlign: "center", padding: 40, color: "rgba(243,238,226,0.6)" }}>Yuklab bo'lmadi</div>
        ) : (
          <>
            {/* Idle daromad */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: 14,
              background: `linear-gradient(135deg, ${PANEL}, ${INK2})`, border: `1px solid ${GOLD}33`, borderRadius: 16, padding: "11px 14px",
              boxShadow: "0 10px 30px rgba(0,0,0,0.3)" }}>
              <div>
                <div style={{ fontSize: 11.5, color: "rgba(243,238,226,0.6)" }}>Shaharcha daromadi</div>
                <div style={{ fontSize: 15, fontWeight: 800 }}>🪙 {perHour}<span style={{ fontSize: 12, fontWeight: 400, color: "rgba(243,238,226,0.55)" }}> / soat</span></div>
              </div>
              <button onClick={() => void claimIdle()} disabled={busy === "claim" || liveAccrued < 1}
                style={{ borderRadius: 12, padding: "10px 16px", fontWeight: 800, fontSize: 14, minWidth: 132, cursor: liveAccrued < 1 ? "default" : "pointer",
                  color: liveAccrued < 1 ? "rgba(243,238,226,0.5)" : INK,
                  background: liveAccrued < 1 ? "rgba(255,255,255,0.06)" : `linear-gradient(135deg, ${TEAL}, ${GOLD})`,
                  border: "1px solid rgba(255,255,255,0.12)", transition: "transform .1s" }}>
                {perHour <= 0 ? "Bino quring" : liveAccrued < 1 ? "Jamg'arilmoqda…" : `Yig'ish · 🪙 ${Math.floor(liveAccrued)}`}
              </button>
            </div>

            {/* Qishki 3D Binolar maydoni (1- va 2-rasmlar uslubida) */}
            <div className="mt-4 grid grid-cols-2 gap-3">
              {st.buildings.map((b) => {
                const col = accentOf(b.key);
                const maxed = b.next_cost == null;
                const afford = b.next_cost != null && st.total >= b.next_cost;
                const pct = Math.min(100, Math.round((b.level / b.max) * 100));

                const photo = PHOTOS[b.key];

                return (
                  <div
                    key={b.key}
                    className="relative overflow-hidden rounded-[26px] border border-sky-300/30 bg-gradient-to-b from-[#211d52] via-[#17193b] to-[#0e152b] p-4 pt-8 text-white shadow-[0_12px_32px_rgba(0,0,0,0.45)]"
                  >
                    {/* Tepadagi muz sumalaklari (3D rasmlarda bezak rasmning o'zida bor) */}
                    {!photo && <IcicleHeader />}

                    {/* Orqa fondagi qor parchalari */}
                    <Snowflake className="pointer-events-none absolute top-10 left-4 h-4 w-4 text-sky-200/40" />
                    <Snowflake className="pointer-events-none absolute top-14 right-5 h-5 w-5 text-sky-200/40" />

                    {/* Rasmning pastki qismida o'zgarmas "0/10" va narx chizilgan, shuning uchun faqat tepasi ko'rsatiladi */}
                    {photo ? (
                      <img src={photo} alt="" className={`relative z-10 -mx-4 -mt-8 aspect-[7/6] w-[calc(100%+2rem)] max-w-none object-cover object-top ${pop === b.key ? "mo-rise" : ""}`} />
                    ) : (
                      <div className={`relative z-10 flex h-36 items-center justify-center ${pop === b.key ? "mo-rise" : ""}`}>
                        <SnowyFacade level={b.level} max={b.max} color={col} />
                      </div>
                    )}

                    {/* Bino nomi va daraja (0/10) */}
                    <div className="relative z-10 mt-1 px-0.5">
                      <span className="flex min-h-10 items-end text-base font-extrabold leading-tight tracking-tight text-amber-50 drop-shadow">
                        {b.name}
                      </span>
                      <span className="block text-sm font-extrabold tabular-nums text-sky-200">
                        {b.income > 0 ? `🪙${b.income}/soat · ` : ""}
                        {b.level}/{b.max}
                      </span>
                    </div>

                    {/* Ustida qori bor muzli daraja chizig'i */}
                    <div className="relative z-10 mt-2">
                      <div className="pointer-events-none -mb-1 flex justify-between px-1">
                        <span className="h-2 w-16 rounded-full bg-white/95 shadow-sm" />
                        <span className="h-1.5 w-12 rounded-full bg-white/85 shadow-sm" />
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full border border-sky-200/40 bg-slate-950/75 p-0.5">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-sky-400 via-cyan-300 to-amber-300 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    {/* Muz bilan qoplangan "Kuchaytirish • 🪙 50" tugmasi */}
                    <button
                      type="button"
                      onClick={() => void upgrade(b)}
                      disabled={!!busy || maxed || !afford}
                      className={`relative z-10 mt-3.5 w-full rounded-2xl border-2 px-3 py-2.5 text-center backdrop-blur-md transition-transform active:scale-[0.98] ${
                        maxed
                          ? "border-white/15 bg-white/5 text-slate-400 cursor-not-allowed"
                          : afford
                            ? "border-sky-200/75 bg-gradient-to-b from-sky-300/25 via-sky-400/15 to-slate-900/45 text-white shadow-[0_8px_22px_rgba(56,189,248,0.28),inset_0_1px_6px_rgba(255,255,255,0.45)] cursor-pointer"
                            : "border-sky-200/35 bg-slate-400/15 text-slate-300/75 cursor-not-allowed"
                      }`}
                    >
                      {/* Tugma burchaklaridagi qor qatlami */}
                      <span className="pointer-events-none absolute -top-1.5 right-1.5 h-2.5 w-20 rounded-full bg-white/95 shadow" />
                      <span className="pointer-events-none absolute -bottom-1 left-1.5 h-2 w-16 rounded-full bg-white/90 shadow" />
                      <span className="pointer-events-none absolute -bottom-1 right-1.5 h-2 w-16 rounded-full bg-white/90 shadow" />

                      {/* Chap tarafdagi qor kristalli */}
                      <Snowflake className="pointer-events-none absolute top-1 left-1 h-3.5 w-3.5 text-sky-100/90" />

                      <div className="relative flex flex-col items-center justify-center leading-tight">
                        <span className="text-sm font-extrabold tracking-wide drop-shadow">
                          {busy === b.key
                            ? "…"
                            : maxed
                              ? "Eng yuqori ✓"
                              : "Kuchaytirish"}
                        </span>
                        {!maxed && (
                          <span className="mt-0.5 inline-flex items-center gap-1 text-base font-black text-amber-300 drop-shadow">
                            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-amber-200 bg-gradient-to-b from-yellow-300 to-amber-500 text-[10px] font-black text-amber-950">
                              ↑
                            </span>
                            {b.next_cost}
                          </span>
                        )}
                      </div>
                    </button>

                  </div>
                );
              })}
            </div>

            <section style={{ marginTop: 16, background: PANEL, borderRadius: 18, padding: 14, border: "1px solid rgba(255,255,255,0.07)", fontSize: 13.5, lineHeight: 1.55, color: "rgba(243,238,226,0.8)" }}>
              <h2 style={{ margin: "0 0 6px", fontSize: 15, fontWeight: 700, color: CREAM }}>Qoidalar</h2>
              <ul style={{ margin: 0, paddingLeft: 18, listStyle: "disc" }}>
                <li>Binoni kuchaytirish uchun tanga sarflanadi. Har keyingi daraja oldingisidan qimmatroq, eng yuqorisi {st.buildings[0]?.max}-daraja.</li>
                <li>Har bir daraja soatiga 1 tanga keltiradi. Hozir jami: soatiga {perHour} tanga.</li>
                <li>Daromad ko'pi bilan {st.cap_hours} soat yig'iladi, keyin to'xtaydi. "Yig'ish" tugmasini bossangiz, sanoq yangidan boshlanadi.</li>
              </ul>
            </section>
          </>
        )}
      </div>

    </div>
  );
}
