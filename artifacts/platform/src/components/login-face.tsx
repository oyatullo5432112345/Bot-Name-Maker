// Yuz orqali kirish: maktab tanlangandan keyin kamera orqali yuz taniladi.
// Bir nechta kadr yig'ilib, serverga yuboriladi (tiriklikni tekshirish uchun).

import { useEffect, useRef, useState } from "react";
import { Loader2, ScanFace, ArrowLeft, RotateCcw } from "lucide-react";
import { loadFaceApi, detectFace } from "@/lib/face";

const API_BASE = import.meta.env.BASE_URL.replace(/\/$/, "") + "/api";

interface Props {
  maktabId: number;
  onSuccess: (data: Record<string, unknown> & { token: string }) => void;
  onBack: () => void;
}

export function LoginFace({ maktabId, onSuccess, onBack }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null);
  // onSuccess har renderda yangi bo'lishi mumkin — kamerani qayta ochmaslik uchun ref orqali chaqiramiz
  const successRef = useRef(onSuccess);
  successRef.current = onSuccess;
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState("Kamera ochilmoqda...");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    let stream: MediaStream | null = null;
    setError("");
    setBusy(false);

    async function sendDescriptors(descriptors: number[][]) {
      setBusy(true);
      setStatus("Tekshirilmoqda...");
      try {
        const r = await fetch(`${API_BASE}/auth/face-login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ descriptors, maktab_id: maktabId }),
        });
        const d = (await r.json().catch(() => ({}))) as Record<string, unknown> & { error?: string; token?: string };
        if (cancelled) return;
        if (!r.ok || !d.token) {
          setError(d.error || "Yuz tanilmadi. Qayta urinib ko'ring.");
          setBusy(false);
          setStatus("");
          return;
        }
        localStorage.setItem("talim_auth_token", d.token);
        successRef.current(d as Record<string, unknown> & { token: string });
      } catch {
        if (!cancelled) { setError("Internet aloqasini tekshiring."); setBusy(false); }
      }
    }

    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 640, height: 480 } });
        const v = videoRef.current;
        if (!v || cancelled) return;
        v.srcObject = stream;
        await v.play();
        setStatus("Yuzingizni kameraga qarating");

        const faceapi = await loadFaceApi();
        const descriptors: number[][] = [];
        let lastAt = 0;

        const tick = async () => {
          if (cancelled) return;
          try {
            const f = await detectFace(faceapi, v);
            if (f && Date.now() - lastAt > 350) {
              descriptors.push(Array.from(f.descriptor));
              lastAt = Date.now();
              setStatus(`Tekshirilmoqda... ${descriptors.length}/3`);
              if (descriptors.length >= 3) { await sendDescriptors(descriptors); return; }
            }
          } catch { /* bitta kadr xatosi e'tiborsiz */ }
          timer = window.setTimeout(tick, 150);
        };
        void tick();
      } catch {
        if (!cancelled) setError("Kameraga ruxsat berilmadi. Brauzer sozlamalarida kamerani yoqing.");
      }
    }

    void start();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      stream?.getTracks().forEach(t => t.stop());
    };
  }, [maktabId, attempt]);

  return (
    <div className="w-full">
      <button onClick={onBack} className="flex items-center gap-1 text-white/80 text-sm mb-4">
        <ArrowLeft className="w-4 h-4" /> Orqaga
      </button>
      <div className="relative mx-auto w-full max-w-xs aspect-[3/4] rounded-3xl overflow-hidden bg-black/40 border border-white/30">
        <video ref={videoRef} muted playsInline className="w-full h-full object-cover -scale-x-100" />
        <div className="absolute inset-6 rounded-[40%] border-2 border-cyan-300/70 pointer-events-none" />
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <Loader2 className="w-8 h-8 text-white animate-spin" />
          </div>
        )}
      </div>
      {status && <p className="text-center text-white mt-4 font-medium flex items-center justify-center gap-2"><ScanFace className="w-5 h-5" /> {status}</p>}
      {error && (
        <div role="alert" className="mt-3 p-3 rounded-xl text-sm text-white bg-red-500/30 border border-red-300/50">
          {error}
          <button onClick={() => setAttempt(a => a + 1)} className="mt-2 flex items-center gap-1 underline">
            <RotateCcw className="w-3.5 h-3.5" /> Qayta urinish
          </button>
        </div>
      )}
    </div>
  );
}
