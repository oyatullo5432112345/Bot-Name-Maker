// Yagona kirish formasi: ID + parol. O'quvchi, o'qituvchi va xodim uchun bir xil.

import { useState, useRef, type FormEvent } from "react";
import { Loader2, LogIn, Eye, EyeOff, KeyRound, Hash, HelpCircle, ArrowRight } from "lucide-react";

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
  const pwRef = useRef<HTMLInputElement>(null);

  const idValid = /^\d{4,8}$/.test(loginId);
  const canSubmit = idValid && password.length > 0 && !loading;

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
        setError(d.error || "Kirishda xatolik. Qayta urinib ko'ring.");
        setPassword("");
        pwRef.current?.focus();
        return;
      }
      localStorage.setItem("talim_auth_token", d.token);
      onSuccess(d as Record<string, unknown> & { token: string });
    } catch {
      setError("Internet aloqasini tekshiring va qayta urinib ko'ring.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="w-full max-w-sm mx-auto" noValidate>
      <div className="text-center mb-7">
        <div className="mx-auto mb-4 w-14 h-14 rounded-2xl flex items-center justify-center"
          style={{ background: "linear-gradient(135deg,#06b6d4,#7c3aed)", boxShadow: "0 10px 30px rgba(124,58,237,0.35)" }}>
          <KeyRound className="w-7 h-7 text-white" />
        </div>
        <h2 className="text-white text-2xl font-bold tracking-tight">Tizimga kirish</h2>
        <p className="text-white/50 text-sm mt-1">ID raqam va parolingizni kiriting</p>
      </div>

      <div className="space-y-4">
        <label className="block">
          <span className="flex items-center gap-1.5 text-white/70 text-sm mb-1.5"><Hash className="w-3.5 h-3.5" /> ID raqam</span>
          <input
            type="text"
            inputMode="numeric"
            autoComplete="username"
            autoFocus
            maxLength={8}
            placeholder="12345"
            value={loginId}
            onChange={(e) => { setLoginId(e.target.value.replace(/\D/g, "")); setError(""); }}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (idValid) pwRef.current?.focus(); } }}
            aria-invalid={!!error}
            className="w-full h-14 px-4 rounded-xl text-white text-base font-semibold tracking-[0.2em] placeholder:text-white/25 outline-none transition focus:ring-2 focus:ring-cyan-400/60"
            style={{ background: "rgba(255,255,255,0.08)", border: error ? "1px solid rgba(248,113,113,0.7)" : "1px solid rgba(255,255,255,0.15)" }}
          />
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
          disabled={!canSubmit}
          className="w-full h-14 rounded-xl text-white font-bold text-base flex items-center justify-center gap-2 transition active:scale-[0.98] disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: "linear-gradient(135deg,#06b6d4,#7c3aed)", boxShadow: "0 8px 28px rgba(99,102,241,0.35)" }}
        >
          {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <LogIn className="w-5 h-5" />}
          {loading ? "Tekshirilmoqda..." : "Kirish"}
        </button>
      </div>

      <div className="mt-6 p-3.5 rounded-xl text-white/55 text-sm flex gap-2.5"
        style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
        <HelpCircle className="w-4 h-4 mt-0.5 shrink-0 text-cyan-300" />
        <span>ID yoki parolni unutdingizmi? Direktor yoki zavuchga murojaat qiling.</span>
      </div>

      {onRegister && (
        <button type="button" onClick={onRegister} className="w-full mt-4 h-12 rounded-xl text-white font-semibold text-sm border border-white/25">
          Birinchi marta kiryapsizmi? Parol yarating
        </button>
      )}

      {onLegacy && (
        <button type="button" onClick={onLegacy}
          className="w-full mt-5 py-2 text-white/50 hover:text-white text-sm flex items-center justify-center gap-1 transition">
          Orqaga <ArrowRight className="w-3.5 h-3.5" />
        </button>
      )}
    </form>
  );
}
