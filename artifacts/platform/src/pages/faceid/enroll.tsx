// Face ID — o'quvchilar yuzini ro'yxatga olish (sinf rahbari / admin).
// Kamera 7 ta burchakdan namuna oladi → 128 sonli yuz izlari serverga yuboriladi. Rasm saqlanmaydi.

import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { ClassChips } from "@/components/class-chips";
import {
  ArrowLeft, Camera, CheckCircle2, Image as ImageIcon, Loader2, ScanFace, ShieldCheck,
  SwitchCamera, Trash2, X, ChevronDown, ChevronUp, UserPlus,
} from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { useAuth } from "@/lib/use-auth";
import { api, beep, detectFaces, distance, hasSsd, loadFaceApi, startCamera, stopCamera, type FaceResult } from "@/lib/face";
import { FaceRingOverlay } from "@/components/face-ring";

interface ClassRow { class_name: string; total: number; enrolled: number }
interface StudentRow { login: string; full_name: string; enrolled: boolean; samples: number; updated_at: string | null }

// 7 ta burchak: to'g'ri, ikki tomonga biroz, ikki tomonga ko'proq (yarim profil), yuqori, past.
// Shunda kioskda yon tomondan (~45° gacha) va boshini egib o'tsa ham taniydi.
// Chap/o'ng kamera tomoniga qarab almashishi mumkin — shuning uchun "qaysi tomonga" emas, "farq" tekshiriladi.
interface PoseCtx { yaw0: number; pitch0: number; side: number } // side: 1-burilish ishorasi (+1/−1)
const POSES: { hint: string; ok: (f: FaceResult, c: PoseCtx) => boolean }[] = [
  { hint: "To'g'ri kameraga qarang", ok: (f) => Math.abs(f.yaw) < 0.15 },
  { hint: "Boshni biroz chapga buring", ok: (f, c) => Math.abs(f.yaw - c.yaw0) >= 0.12 },
  { hint: "Endi biroz o'ngga buring", ok: (f, c) => (f.yaw - c.yaw0) * c.side <= -0.12 },
  { hint: "Chapga ko'proq buring (yarim yon)", ok: (f, c) => (f.yaw - c.yaw0) * c.side >= 0.25 },
  { hint: "O'ngga ko'proq buring (yarim yon)", ok: (f, c) => (f.yaw - c.yaw0) * c.side <= -0.25 },
  { hint: "Biroz yuqoriga qarang", ok: (f, c) => f.pitch - c.pitch0 <= -0.04 },
  { hint: "Biroz pastga qarang", ok: (f, c) => f.pitch - c.pitch0 >= 0.04 },
];
const SAMPLES = POSES.length;
const POSE_NAMES = ["to'g'ri", "chap", "o'ng", "chap yarim", "o'ng yarim", "yuqori", "past"]; // burchak nomlari (qamrov matni uchun)
const simPct = (d: number) => Math.round(Math.max(0, Math.min(1, (0.6 - d) / 0.6)) * 99);
const POSE_WAIT_MS = 2000; // shu vaqt ichida kerakli holat bo'lmasa — bor holatni olamiz (qotib qolmasin)
const CHAIN_MAX = 0.62; // yangi namuna oldingilaridan biriga shunchalik yaqin bo'lishi kerak (o'sha odam)
const SHARP_MIN = 55; // #2: yuz tasviri shunchalik aniq (Laplacian-varians) bo'lishi kerak — xira rasmni rad etamiz.
                      // Agar juda qattiq bo'lsa (hech kim tusha olmasa) — bu sonni kamaytiring; xira o'tsa — oshiring.

// Yuz sohasining "aniqligi" (xira emasmi): Laplacian varians. Katta son = aniq, kichik = xira.
function faceSharpness(src: CanvasImageSource, box: { x: number; y: number; width: number; height: number }): number {
  try {
    const S = 80;
    const c = document.createElement("canvas"); c.width = S; c.height = S;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx || box.width < 4 || box.height < 4) return 999;
    ctx.drawImage(src, Math.max(0, box.x), Math.max(0, box.y), box.width, box.height, 0, 0, S, S);
    const d = ctx.getImageData(0, 0, S, S).data;
    const g = new Float64Array(S * S);
    for (let i = 0; i < S * S; i++) g[i] = 0.299 * d[i * 4]! + 0.587 * d[i * 4 + 1]! + 0.114 * d[i * 4 + 2]!;
    let mean = 0, cnt = 0;
    const lap = new Float64Array(S * S);
    for (let y = 1; y < S - 1; y++) for (let x = 1; x < S - 1; x++) {
      const i = y * S + x;
      const v = 4 * g[i]! - g[i - 1]! - g[i + 1]! - g[i - S]! - g[i + S]!;
      lap[cnt++] = v; mean += v;
    }
    if (cnt === 0) return 999;
    mean /= cnt;
    let varr = 0;
    for (let i = 0; i < cnt; i++) { const dd = lap[i]! - mean; varr += dd * dd; }
    return varr / cnt;
  } catch { return 999; }
}

// Rasmdan ro'yxatga olish uchun: fayldan HTMLImageElement
function fileToImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Rasmni ochib bo'lmadi"));
    img.src = URL.createObjectURL(file);
  });
}

function CaptureDialog({ student, onClose, onSaved }: { student: StudentRow; onClose: () => void; onSaved: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const runningRef = useRef(false);
  const samplesRef = useRef<number[][]>([]);
  const poseCtxRef = useRef<PoseCtx>({ yaw0: 0, pitch0: 0.45, side: 1 });
  const poseStartRef = useRef(0);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [consent, setConsent] = useState(false);
  const [stage, setStage] = useState<"consent" | "loading" | "capture" | "saving" | "similar" | "error">("consent");
  const [progress, setProgress] = useState("");
  const [count, setCount] = useState(0);
  const [hint, setHint] = useState(POSES[0]!.hint);
  const [error, setError] = useState("");
  const [similar, setSimilar] = useState<{ name: string; class_name: string } | null>(null);
  const [liveWarn, setLiveWarn] = useState<string | null>(null); // jonli o'xshashlik ogohlantirishi
  const [facing, setFacing] = useState<"user" | "environment">("environment");

  useEffect(() => () => {
    runningRef.current = false;
    stopCamera(streamRef.current);
  }, []);

  const save = async (force = false) => {
    setStage("saving");
    try {
      await api("/faceid/enroll", {
        method: "POST",
        body: JSON.stringify({ student_login: student.login, descriptors: samplesRef.current, consent: true, force }),
      });
      beep("ok");
      toast({ title: "✅ Yuz ro'yxatga olindi", description: student.full_name });
      onSaved();
    } catch (e) {
      const err = e as Error & { status?: number; data?: { similar?: { name: string; class_name: string } } };
      if (err.status === 409 && err.data?.similar) {
        setSimilar(err.data.similar);
        setStage("similar");
      } else {
        setError(err.message);
        setStage("error");
      }
    }
  };

  // Jonli tekshiruv: 3 ta namuna tayyor bo'lgach, boshqa o'quvchiga o'xshashmi — fonda, capture'ni to'xtatmasdan
  const liveCheck = async (ds: number[][]) => {
    try {
      const r = await api<{ similar: { name: string; class_name: string; distance: number } | null }>(
        "/faceid/match-check",
        { method: "POST", body: JSON.stringify({ student_login: student.login, descriptors: ds }) },
      );
      setLiveWarn(
        r.similar
          ? `⚠️ Bu yuz ${r.similar.name} (${r.similar.class_name}) ga ${simPct(r.similar.distance)}% o'xshash — kadrda to'g'ri o'quvchi ekanini tekshiring`
          : null,
      );
    } catch {
      /* ogohlantirish shart emas — saqlashda server baribir tekshiradi */
    }
  };

  const captureLoop = async (fa: unknown) => {
    const video = videoRef.current;
    if (!runningRef.current || !video) return;
    try {
      const n = samplesRef.current.length;
      const pose = POSES[n]!;
      const faces = await detectFaces(fa, video, "tiny", { inputSize: 320, maxFaces: 2, minScore: 0.5 });
      const face = faces[0];
      const big = !!face && face.box.width >= video.videoWidth * 0.22;
      const crowd = !!face && faces.length > 1 && faces[1]!.box.width > face.box.width * 0.6;
      const sharp = face ? faceSharpness(video, face.box) : 0; // #2: xira rasmni rad etish
      const good = !!face && big && !crowd && sharp >= SHARP_MIN && face.score >= (n === 0 ? 0.75 : 0.55);
      // Shu odammi? (oldingi namunalardan biriga yaqin bo'lishi kerak)
      const same =
        !!face &&
        (n === 0 ||
          (samplesRef.current.some((s) => distance(face.descriptor, s) <= CHAIN_MAX) &&
            distance(face.descriptor, samplesRef.current[0]!) <= 0.85));
      const waited = Date.now() - poseStartRef.current > POSE_WAIT_MS;
      const posed = !!face && (pose.ok(face, poseCtxRef.current) || waited);

      if (face && good && same && posed) {
        if (n === 0) poseCtxRef.current = { yaw0: face.yaw, pitch0: face.pitch, side: 1 };
        if (n === 1) poseCtxRef.current.side = face.yaw - poseCtxRef.current.yaw0 >= 0 ? 1 : -1;
        samplesRef.current.push(Array.from(face.descriptor));
        const k = samplesRef.current.length;
        setCount(k);
        if (k >= 3) void liveCheck(samplesRef.current.slice(0, 3));
        beep("again");
        if (k >= SAMPLES) {
          runningRef.current = false;
          stopCamera(streamRef.current);
          await save();
          return;
        }
        setHint(POSES[k]!.hint);
        poseStartRef.current = Date.now() + 350;
        setTimeout(() => void captureLoop(fa), 350); // namunalar orasida qisqa pauza
        return;
      }
      setHint(
        !face
          ? "Yuz ko'rinmayapti — kamerani yuzga qarating"
          : crowd
            ? "Kadrda faqat bitta o'quvchi bo'lsin"
            : !big
              ? "Yaqinroq keling"
              : sharp < SHARP_MIN
                ? "📷 Rasm xira — qimirlamay turing va yorug'roq joyga chiqing"
                : !same
                  ? "Boshni kamroq buring (kadrda faqat shu o'quvchi)"
                  : pose.hint
      );
    } catch {
      /* keyingi kadr */
    }
    setTimeout(() => void captureLoop(fa), 150);
  };

  const begin = async (face = facing) => {
    setStage("loading");
    try {
      const fa = await loadFaceApi(setProgress);
      stopCamera(streamRef.current);
      streamRef.current = await startCamera(videoRef.current!, face);
      samplesRef.current = [];
      setCount(0);
      setLiveWarn(null);
      setHint(POSES[0]!.hint);
      poseCtxRef.current = { yaw0: 0, pitch0: 0.45, side: 1 };
      poseStartRef.current = Date.now();
      setStage("capture");
      runningRef.current = true;
      void captureLoop(fa);
    } catch (e) {
      setError((e as Error).name === "NotAllowedError" ? "Kameraga ruxsat berilmadi" : (e as Error).message);
      setStage("error");
    }
  };

  // ── Tayyor rasm(lar)dan tez ro'yxatga olish (kamera shart emas) ──
  // Rasm faqat telefonda tahlil qilinadi — serverga RASM EMAS, faqat 128 sonli iz yuboriladi.
  const handlePhotos = async (files: FileList) => {
    const arr = Array.from(files).slice(0, 6);
    if (!arr.length) return;
    setStage("loading");
    setProgress("Rasmlar tahlil qilinmoqda…");
    try {
      const fa = await loadFaceApi(setProgress);
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Rasmni tahlil qilib bo'lmadi");
      const descs: number[][] = [];
      let noFace = 0;
      for (let i = 0; i < arr.length; i++) {
        setProgress(`Rasm ${i + 1}/${arr.length} tekshirilmoqda…`);
        let img: HTMLImageElement;
        try { img = await fileToImage(arr[i]!); } catch { noFace++; continue; }
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        ctx.drawImage(img, 0, 0);
        try { URL.revokeObjectURL(img.src); } catch { /* yo'q */ }
        const faces = await detectFaces(fa, canvas, hasSsd(fa) ? "ssd" : "tiny", { inputSize: 512, maxFaces: 2, minScore: 0.4 });
        if (!faces.length) { noFace++; continue; }
        // #2: xira (blur) rasmni rad etamiz — yuklangan suratlar uchun biroz yumshoqroq chegara
        if (faceSharpness(canvas, faces[0]!.box) < SHARP_MIN * 0.7) { noFace++; continue; }
        const d = faces[0]!.descriptor;
        // Hamma rasm bitta odamniki bo'lsin (birinchidan juda uzoq bo'lsa — o'tkazib yuboramiz)
        if (descs.length && distance(d, Float32Array.from(descs[0]!)) > 0.9) { noFace++; continue; }
        descs.push(Array.from(d));
      }
      if (descs.length === 0) {
        setError(`Rasm(lar)da aniq yuz topilmadi yoki xira (${noFace} ta o'tkazib yuborildi). Yorug', aniq (xira emas), to'g'ri qaragan, bitta odamli surat tanlang.`);
        setStage("error");
        return;
      }
      samplesRef.current = descs.slice(0, 8);
      setCount(samplesRef.current.length);
      await save();
    } catch (e) {
      setError((e as Error).message);
      setStage("error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-background rounded-t-3xl sm:rounded-3xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b">
          <div>
            <div className="font-semibold">{student.full_name}</div>
            <div className="text-xs text-muted-foreground">Yuzni ro'yxatga olish</div>
          </div>
          <button onClick={onClose} className="w-9 h-9 rounded-full hover:bg-accent flex items-center justify-center"><X className="w-5 h-5" /></button>
        </div>

        <div className="relative aspect-[4/3] bg-black">
          <video
            ref={videoRef}
            className="absolute inset-0 w-full h-full object-cover"
            style={{ transform: facing === "user" ? "scaleX(-1)" : undefined, opacity: stage === "capture" ? 1 : 0 }}
            muted
            playsInline
          />
          {stage === "capture" && (
            <>
              <FaceRingOverlay done={count} total={SAMPLES} hint={hint} />
              <div className="absolute left-2 right-2 bottom-2 rounded-lg bg-black/60 text-white text-xs px-3 py-2 space-y-1 pointer-events-none">
                <div>
                  Burchaklar: {count}/{SAMPLES} — olingan: {POSE_NAMES.slice(0, count).join(", ") || "—"}
                  {count < SAMPLES && <> · qolgan: {POSE_NAMES.slice(count).join(", ")}</>}
                </div>
                {liveWarn && <div className="text-amber-300">{liveWarn}</div>}
              </div>
              <button
                onClick={() => { const n = facing === "user" ? "environment" : "user"; setFacing(n); void begin(n); }}
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-black/50 text-white flex items-center justify-center"
                title="Kamerani almashtirish"
              >
                <SwitchCamera className="w-5 h-5" />
              </button>
            </>
          )}
          {stage === "consent" && (
            <div className="absolute inset-0 p-5 flex flex-col justify-center text-white">
              <ShieldCheck className="w-10 h-10 text-cyan-400" />
              <div className="mt-3 text-sm text-slate-300 leading-relaxed">
                Rasm saqlanmaydi — faqat yuzning raqamli izi (128 ta son). U faqat maktabga kirishda davomat uchun ishlatiladi va istalgan vaqtda o'chirilishi mumkin.
              </div>
              <div className="mt-2 text-xs text-slate-400 leading-relaxed">
                <b className="text-slate-300">Kamera</b> — 7 burchak, eng aniq. <b className="text-slate-300">Rasmdan</b> — tez: tayyor 1–3 ta suratni tanlang (surat ham saqlanmaydi, faqat iz olinadi).
              </div>
              <label className="mt-4 flex items-start gap-3 cursor-pointer">
                <input type="checkbox" className="mt-1 h-5 w-5 accent-cyan-400" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                <span className="text-sm">Ota-onasining (qonuniy vakilining) <b>roziligi olingan</b></span>
              </label>
            </div>
          )}
          {(stage === "loading" || stage === "saving") && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white">
              <Loader2 className="w-10 h-10 animate-spin text-cyan-400" />
              <div className="mt-3 text-sm">{stage === "saving" ? "Saqlanmoqda…" : progress}</div>
            </div>
          )}
          {stage === "similar" && similar && (
            <div className="absolute inset-0 p-5 flex flex-col justify-center text-white">
              <div className="text-lg font-semibold text-amber-300">Diqqat: o'xshash yuz</div>
              <div className="mt-2 text-sm text-slate-300">
                Bu yuz ro'yxatdagi <b>{similar.name}</b> ({similar.class_name}) ga juda o'xshaydi. Kamerada to'g'ri o'quvchi turganiga ishonch hosil qiling (egizaklar bo'lishi ham mumkin).
              </div>
            </div>
          )}
          {stage === "error" && (
            <div className="absolute inset-0 p-5 flex items-center justify-center text-center text-white">
              <div className="text-red-300">{error}</div>
            </div>
          )}
        </div>

        <div className="p-4 flex gap-2">
          {stage === "consent" && (
            <div className="flex-1 flex gap-2">
              <Button className="flex-1" disabled={!consent} onClick={() => void begin()}>
                <Camera className="w-4 h-4 mr-2" /> Kamera
              </Button>
              <Button variant="outline" className="flex-1" disabled={!consent} onClick={() => photoInputRef.current?.click()}>
                <ImageIcon className="w-4 h-4 mr-2" /> Rasmdan
              </Button>
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => { const f = e.target.files; if (f?.length) void handlePhotos(f); e.target.value = ""; }}
              />
            </div>
          )}
          {stage === "similar" && (
            <>
              <Button variant="outline" className="flex-1" onClick={() => void begin()}>Qayta olish</Button>
              <Button className="flex-1" onClick={() => void save(true)}>Baribir saqlash</Button>
            </>
          )}
          {stage === "error" && <Button className="flex-1" onClick={() => void begin()}>Qayta urinish</Button>}
          {(stage === "capture" || stage === "loading") && (
            <Button variant="outline" className="flex-1" onClick={onClose}>Bekor qilish</Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function FaceEnrollPage() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const isManager = !!user && ["admin", "director", "zam_direktor", "zavuch"].includes(user.role);
  const [cls, setCls] = useState<string>("");
  const [search, setSearch] = useState("");
  const [active, setActive] = useState<StudentRow | null>(null);
  const [showDone, setShowDone] = useState(false); // ro'yxatga olinganlar bo'limi (yig'iladigan)

  const classes = useQuery<ClassRow[]>({
    queryKey: ["faceid-classes"],
    queryFn: () => api<ClassRow[]>("/faceid/classes"),
  });

  useEffect(() => {
    if (!cls && classes.data?.length) setCls(classes.data[0]!.class_name);
  }, [classes.data, cls]);

  const students = useQuery<StudentRow[]>({
    queryKey: ["faceid-students", cls],
    queryFn: () => api<StudentRow[]>(`/faceid/students?class_name=${encodeURIComponent(cls)}`),
    enabled: !!cls,
  });

  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["faceid-students", cls] });
    void qc.invalidateQueries({ queryKey: ["faceid-classes"] });
  };

  const remove = async (s: StudentRow) => {
    if (!confirm(`${s.full_name} — yuz ma'lumoti butunlay o'chirilsinmi?`)) return;
    try {
      await api(`/faceid/enroll/${encodeURIComponent(s.login)}`, { method: "DELETE" });
      toast({ title: "O'chirildi", description: s.full_name });
      refresh();
    } catch (e) {
      toast({ variant: "destructive", title: "Xatolik", description: (e as Error).message });
    }
  };

  const matches = (s: StudentRow) => s.full_name.toLowerCase().includes(search.toLowerCase());
  const all = students.data ?? [];
  const notEnrolled = all.filter((s) => !s.enrolled && matches(s));
  const enrolled = all.filter((s) => s.enrolled && matches(s));
  const done = all.filter((s) => s.enrolled).length;
  const total = all.length;
  const pendingTotal = total - done;

  // Bitta o'quvchi qatori (ikkala bo'limda bir xil ko'rinadi)
  const renderRow = (s: StudentRow) => (
    <div key={s.login} className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3">
      <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
        s.enrolled ? "bg-emerald-500/15 text-emerald-500" : "bg-rose-500/10 text-rose-500"
      }`}>
        {s.enrolled ? <CheckCircle2 className="w-5 h-5" /> : <ScanFace className="w-5 h-5" />}
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-medium truncate">{s.full_name}</div>
        {s.enrolled ? (
          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
            <Badge variant="secondary" className="text-[11px]">Ro'yxatda · {s.samples} namuna</Badge>
            {s.samples < SAMPLES && (
              <span className="text-[11px] text-amber-600 dark:text-amber-400">yon tomondan tanishi uchun qayta oling</span>
            )}
          </div>
        ) : (
          <div className="text-xs text-muted-foreground">Ro'yxatga olinmagan</div>
        )}
      </div>
      <Button size="sm" variant={s.enrolled ? "outline" : "default"} onClick={() => setActive(s)}>
        {s.enrolled ? <Camera className="w-4 h-4 sm:mr-1.5" /> : <UserPlus className="w-4 h-4 sm:mr-1.5" />}
        <span className="hidden sm:inline">{s.enrolled ? "Qayta olish" : "Yuzni olish"}</span>
      </Button>
      {s.enrolled && (
        <Button size="icon" variant="ghost" className="text-muted-foreground" onClick={() => void remove(s)} title="O'chirish">
          <Trash2 className="w-4 h-4" />
        </Button>
      )}
    </div>
  );

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center gap-3">
        {isManager && <Link href="/faceid"><Button variant="ghost" size="icon"><ArrowLeft className="w-5 h-5" /></Button></Link>}
        <div>
          <h1 className="text-xl font-bold flex items-center gap-2"><ScanFace className="w-5 h-5 text-primary" /> Yuzlarni ro'yxatga olish</h1>
          <p className="text-sm text-muted-foreground">Har bir o'quvchi uchun bir marta, ~15 soniya (7 burchak)</p>
        </div>
      </div>

      <Card>
        <CardContent className="pt-5 space-y-3">
          <ClassChips classes={classes.data ?? []} value={cls} onChange={setCls} />
          <Input placeholder="Ism bo'yicha qidirish…" value={search} onChange={(e) => setSearch(e.target.value)} />
          {total > 0 && (
            <div>
              <div className="flex justify-between text-sm mb-1">
                <span className="text-muted-foreground">Ro'yxatga olingan</span>
                <span className="font-semibold">{done} / {total}</span>
              </div>
              <div className="h-2 rounded-full bg-muted overflow-hidden">
                <div className="h-full bg-primary transition-all" style={{ width: `${(done / total) * 100}%` }} />
              </div>
              {pendingTotal > 0 && (
                <div className="text-xs text-muted-foreground mt-1">Yana {pendingTotal} ta o'quvchi qoldi</div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {(classes.isLoading || students.isLoading) && <div className="flex justify-center py-10"><Loader2 className="w-6 h-6 animate-spin" /></div>}
      {classes.isError && <div className="text-destructive text-sm">{(classes.error as Error).message}</div>}

      {/* 1-bo'lim: ro'yxatga olinmagan — birinchi navbatda */}
      {cls && !students.isLoading && (
        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
              Ro'yxatga olinmagan
              <Badge variant="outline" className="tabular-nums">{notEnrolled.length}</Badge>
            </div>
          </div>
          <div className="space-y-2">
            {notEnrolled.map(renderRow)}
            {notEnrolled.length === 0 && (
              <div className="flex items-center gap-2 rounded-xl border border-dashed px-4 py-5 text-sm text-muted-foreground justify-center">
                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                {search ? "Qidiruv bo'yicha topilmadi" : "Hamma o'quvchi ro'yxatga olingan"}
              </div>
            )}
          </div>
        </section>
      )}

      {/* 2-bo'lim: ro'yxatga olinganlar — yig'iladigan */}
      {cls && !students.isLoading && (
        <section className="space-y-2">
          <button
            type="button"
            onClick={() => setShowDone((v) => !v)}
            className="w-full flex items-center justify-between rounded-xl px-1 py-1.5 hover:bg-muted/50 transition"
          >
            <div className="flex items-center gap-2 font-semibold">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              Ro'yxatga olinganlar
              <Badge variant="outline" className="tabular-nums">{enrolled.length}</Badge>
            </div>
            {showDone ? <ChevronUp className="w-4 h-4 text-muted-foreground" /> : <ChevronDown className="w-4 h-4 text-muted-foreground" />}
          </button>
          {showDone && (
            <div className="space-y-2">
              {enrolled.map(renderRow)}
              {enrolled.length === 0 && (
                <div className="text-center text-sm text-muted-foreground py-6">
                  {search ? "Qidiruv bo'yicha topilmadi" : "Hali hech kim ro'yxatga olinmagan"}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {!students.isLoading && cls && all.length === 0 && (
        <div className="text-center text-sm text-muted-foreground py-8">O'quvchi topilmadi</div>
      )}

      {active && (
        <CaptureDialog
          student={active}
          onClose={() => setActive(null)}
          onSaved={() => { setActive(null); refresh(); }}
        />
      )}
    </div>
  );
  }
