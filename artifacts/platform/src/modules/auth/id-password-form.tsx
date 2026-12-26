// Yagona kirish formasi: ID + parol. O'quvchi, o'qituvchi va xodim uchun bir xil.

import { useState, useRef, type FormEvent } from "react";
import { Loader2, LogIn, Eye, EyeOff, KeyRound, Hash, HelpCircle, ArrowRight } from "lucide-react";
import { KodKataklar, TogriMuhr, togriKutish, type KodNatija } from "./kod-kataklar";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";

interface Props {
  onSuccess: (data: Record<string, unknown> & { token: string }) => void;
  onLegacy?: () => void;
  onRegister?: () => void;
}

export function IdPasswordForm({ onSuccess, onLegacy, onRegister }: Props) {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [natija, setNatija] = useState<KodNatija | null>(null);
  const pwRef = useRef<HTMLInputElement>(null);

  const idValid = /^\d{4,8}$/.test(loginId);
  const canSubmit = idValid && password.length > 0 && !loading && natija?.tur !== "togri";

  async function submit(e?: FormEvent) {
    e?.preventDefault();
    if (!canSubmit) return;
    setLoading(true);
    setError("");
    try {
      const r = await fetch(`${API_BASE}/auth/id-password-login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ login_id: loginId, password }),
      });
      const d = (await r.json().catch(() => ({}))) as Record<string, unknown> & { error?: string; token?: string };
      if (!r.ok || !d.token) {
        setError(r.status === 401 && onRegister ? "ID yoki parol noto'g'ri. Hali parol yaratmagan bo'lsangiz, avval ro'yxatdan o'ting." : d.error || "Kirishda xatolik. Qayta urinib ko'ring.");
        setPassword("");
        if (r.status === 401) setNatija({ tur: "xato", kod: loginId });
        pwRef.current?.focus();
        return;
      }
      localStorage.setItem("talim_auth_token", d.token);
      setNatija({ tur: "togri", kod: loginId });
      await togriKutish();
      onSuccess(d as Record<string, unknown> & { token: string });
    } catch {
      setError("Internet aloqasini tekshiring va qayta urinib ko'ring.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form data-kod onSubmit={submit} className="w-full max-w-sm mx-auto" noValidate>
      <div className="space-y-4">
        <label className="block">
          <span className="flex items-center gap-1.5 text-white/70 text-sm mb-1.5"><Hash className="w-3.5 h-3.5" /> ID raqam</span>
          <KodKataklar katak={5} maxLength={8} natija={natija} value={loginId}
            onChange={(v) => { setLoginId(v); setError(""); }}
            autoComplete="username" autoFocus aria-label="ID raqam" aria-invalid={!!error}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (idValid) pwRef.current?.focus(); } }} />
        </label>

        <label className="block">
          <span className="flex items-center gap-1.5 text-white/70 text-sm mb-1.5"><KeyRound className="w-3.5 h-3.5" /> Parol</span>
          <div className="relative">
            <input
              ref={pwRef}
              type={showPw ? "text" : "password"}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(""); }}
              onKeyDown={(e) => { if (e.key === "Enter") void submit(); }}
              aria-invalid={!!error}
              className="w-full h-14 pl-4 pr-12 rounded-xl text-white text-base placeholder:text-white/25 outline-none transition focus:ring-2 focus:ring-cyan-400/60"
              style={{ background: "rgba(255,255,255,0.08)", border: error ? "1px solid rgba(248,113,113,0.7)" : "1px solid rgba(255,255,255,0.15)" }}
            />
            <button
              type="button"
              onClick={() => setShowPw((v) => !v)}
              aria-label={showPw ? "Parolni yashirish" : "Parolni ko'rsatish"}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 rounded-lg text-white/50 hover:text-white transition"
            >
              {showPw ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
            </button>
          </div>
        </label>

        {error && (
          <div role="alert" aria-live="polite" className="p-3 rounded-xl text-sm text-red-100"
            style={{ background: "rgba(239,68,68,0.15)", border: "1px solid rgba(248,113,113,0.4)" }}>
            {error}
          </div>
        )}

        <button
          type="submit"
          data-kod-tugma
          disabled={!canSubmit && natija?.tur !== "togri"}
          className="relative overflow-hidden w-full h-14 rounded-xl text-white font-bold text-base flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: "#2563eb" }}
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogIn className="w-5 h-5" />}
          {loading ? "Tekshirilmoqda..." : "Kirish"}
          <TogriMuhr natija={natija} />
        </button>
      </div>

      {onRegister && (
        <button type="button" onClick={onRegister} className="w-full mt-4 h-12 rounded-xl text-white font-semibold text-base border border-white/40">
          Ro'yxatdan o'tish va parol yaratish
        </button>
      )}

      <div className="mt-4 p-3.5 rounded-xl text-white/55 text-sm flex gap-2.5"
        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
        <HelpCircle className="w-4 h-4 mt-0.5 shrink-0 text-cyan-300" />
        <span>{onRegister ? "Parolingiz ishlamayaptimi? Ro'yxatdan o'tib, o'zingiz yangi parol yarating." : "ID yoki parolni unutdingizmi? Direktor yoki zavuchga murojaat qiling."}</span>
      </div>

      {onLegacy && (
        <button type="button" onClick={onLegacy}
          className="w-full mt-5 py-2 text-white/50 hover:text-white text-sm flex items-center justify-center gap-1 transition">
          Orqaga <ArrowRight className="w-3.5 h-3.5" />
        </button>
      )}
    </form>
  );
}
