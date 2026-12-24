// Bitta odamning yuzini kamera (7 burchak) yoki tayyor suratdan olish. Rasm serverga yuborilmaydi.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, Image as ImageIcon, Loader2, ShieldCheck, SwitchCamera, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { api, beep, detectFaces, freezeFrame, distance, hasSsd, loadFaceApi, startCamera, stopCamera } from "@/lib/face";
import { FaceRingOverlay } from "./face-ring";
import { CHAIN_MAX, POSES, POSE_WAIT_MS, SAMPLES, SHARP_MIN, faceSharpness, fileToImage, simPct, type PoseCtx } from "./face-samples";

export interface StudentRow { login: string; full_name: string; enrolled: boolean; samples: number; updated_at: string | null }

export function CaptureDialog({ student, onClose, onSaved }: { student: StudentRow; onClose: () => void; onSaved: () => void }) {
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
          ? `${r.similar.name} (${r.similar.class_name}) ga ${simPct(r.similar.distance)}% o'xshaydi. To'g'ri o'quvchi ekanini tekshiring`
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
      const frame = freezeFrame(video); // yuz, iz va tiniqlik — hammasi shu bitta kadrdan
      const faces = await detectFaces(fa, frame, "tiny", { inputSize: 320, maxFaces: 2, minScore: 0.5 });
      const face = faces[0];
      const big = !!face && face.box.width >= video.videoWidth * 0.22;
      const crowd = !!face && faces.length > 1 && faces[1]!.box.width > face.box.width * 0.6;
      const sharp = face ? faceSharpness(frame, face.box) : 0; // #2: xira rasmni rad etish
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
      setError((e as Error).name === "NotAllowedError" ? "Kameraga ruxsat yo'q. Brauzer sozlamalarida ruxsat bering" : (e as Error).name === "NotFoundError" ? "Kamera topilmadi" : (e as Error).message);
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

  const camera = stage === "capture" || stage === "loading" || stage === "saving"; // matnli bosqichlarda oyna matnga moslashadi

  // Sahifa ichida qolsa, tepa va pastki menyu oynaning ustiga chiqadi
  return createPortal(
    <div className="fixed inset-0 z-50 bg-black/80 flex items-end sm:items-center justify-center p-0 sm:p-4">
      <div className="w-full sm:max-w-lg bg-background rounded-t-3xl sm:rounded-3xl max-h-[100dvh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0">
            <div className="font-semibold truncate">{student.full_name}</div>
            <div className="text-xs text-muted-foreground">Yuzni ro'yxatga olish</div>
          </div>
          {!(stage === "capture" || stage === "loading") && (
            <button onClick={onClose} aria-label="Yopish" className="w-10 h-10 shrink-0 rounded-full hover:bg-accent flex items-center justify-center"><X className="w-5 h-5" /></button>
          )}
        </div>

        <div className={`relative bg-[#05070F] ${camera ? "aspect-[4/3]" : ""}`}>
          <video
            ref={videoRef}
            className="absolute inset-0 w-full h-full object-cover"
            style={{ transform: facing === "user" ? "scaleX(-1)" : undefined, opacity: stage === "capture" ? 1 : 0 }}
            muted
            playsInline
          />
          {stage === "capture" && (
            <>
              <FaceRingOverlay done={count} total={SAMPLES} />
              <button
                onClick={() => { const n = facing === "user" ? "environment" : "user"; setFacing(n); void begin(n); }}
                className="absolute top-3 right-3 w-10 h-10 rounded-full bg-black/45 text-white flex items-center justify-center"
                aria-label="Kamerani almashtirish"
              >
                <SwitchCamera className="w-5 h-5" />
              </button>
            </>
          )}
          {stage === "consent" && (
            <div className="relative p-5 text-white">
              <ShieldCheck className="w-10 h-10 text-cyan-400" />
              <div className="mt-3 text-sm text-slate-300 leading-relaxed">
                Rasm saqlanmaydi, faqat yuzning raqamli izi (128 ta son). U faqat davomat uchun ishlatiladi va istalgan vaqtda o'chirilishi mumkin.
              </div>
              <div className="mt-2 text-xs text-slate-400 leading-relaxed">
                <b className="text-slate-300">Kamera</b>: 7 burchak, eng aniq. <b className="text-slate-300">Rasmdan</b>: tayyor 1–3 ta surat, tezroq.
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
            <div className="relative p-5 text-white">
              <div className="text-lg font-semibold text-amber-300">Diqqat: o'xshash yuz</div>
              <div className="mt-2 text-sm text-slate-300">
                Bu yuz ro'yxatdagi <b>{similar.name}</b> ({similar.class_name}) ga juda o'xshaydi. Kamerada to'g'ri o'quvchi turganiga ishonch hosil qiling (egizaklar bo'lishi ham mumkin).
              </div>
            </div>
          )}
          {stage === "error" && (
            <div className="relative px-5 py-10 text-center">
              <div className="text-lg font-semibold text-red-300">{error}</div>
            </div>
          )}
        </div>

        {stage === "capture" && (
          <div role="status" aria-live="polite" className="px-4 pt-4 text-center">
            <div className="min-h-14 flex items-center justify-center text-xl font-semibold leading-snug">{hint}</div>
            <div className="text-sm text-muted-foreground tabular-nums">{count}/{SAMPLES}</div>
            {liveWarn && <div className="mt-2 rounded-lg bg-amber-400 px-3 py-2 text-sm font-medium text-black">{liveWarn}</div>}
          </div>
        )}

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
    </div>,
    document.body,
  );
}
