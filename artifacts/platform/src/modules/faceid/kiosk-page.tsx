// Face ID kiosk — maktab eshigiga qo'yiladigan telefon/planshet.
// • Bir kadrda bir nechta o'quvchi (6 tagacha) bir vaqtda tanladi
// • Tez yurib o'tsa ham: har bir yuz kadrlar orasida kuzatiladi, ovozlar yig'iladi
// • Yon tomondan (~45° gacha) — SSD topuvchi + ro'yxatga olishdagi 7 burchak
// • Bitta qurilma KELDI va KETDI ni o'zi ajratadi (AVTO) yoki qo'lda tanlanadi
// • Natija ekranga DARHOL chiqadi, server fonda xabardor qilinadi

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { Clock, Loader2, WifiOff, XCircle } from "lucide-react";
import {
  api, beep, speak, stopSpeak, buildIndex, detectFaces, distance, freezeFrame, hasSsd, loadFaceApi, startCamera, stopCamera, warmup, listCameras,
  type Box, type Detector, type FaceIndex, type FaceResult,
} from "@/lib/face";
import { uzToday } from "@/lib/uz-date";
import { associate, iou, matchFrame, matchMerged, planFrame, searchArea, VoteBook, type FacePlan, type Track } from "./face-track";
import { faceSharpness } from "./face-samples";
import {
  PRECISION, RING_SEG, confPct, decide, mergePeople, shortName, toMin, uzClock,
  type Action, type DrawItem, type KPerson, type KioskEvent, type Mode, type PeopleReply, type Precision,
  type LastScan, type MatchInfo, type PrecisionProfile, type RingState, type ScanReply, type Settings, type Toast, type ToastKind,
} from "./kiosk-model";
import { drawFaces, lerpBox } from "./kiosk-overlay";
import { AnnounceScreen, EventStrip, KioskTopBar, StartPanel, type Perf } from "./kiosk-panels";
import { readAnnounced, readDetector, readMode, readPrecision, readVoice, remember } from "./kiosk-storage";
import { ToastCard } from "./kiosk-toasts";
import { enqueue, flushQueue, isQueued, isRetryable, queueSize, type QueueItem } from "./scan-queue";

const LOOP_GAP_MS = 10; // kadrlar orasidagi pauza (tezlikni aniqlashning o'zi belgilaydi)
const WARMUP_MS = 1200; // kamera ochilgandagi birinchi kadrlar hisobga olinmaydi
const VOTE_WINDOW_MS = 1500; // tasdiqlash uchun ovozlar shu oraliqda yig'iladi
const ANNOUNCE_MS = 5000; // "Darslar boshlandi" e'loni paytida skaner shuncha pauza qiladi
const TRACK_TTL_MS = 1000; // yuz 1 soniya ko'rinmasa — kuzatuv tugaydi
const QUIET_MS = 8000; // tanilgan o'quvchi 8 soniya qayta ko'rsatilmaydi
const QUIET_ALREADY_MS = 15000; // "bugun keldi" kabi eslatmalar — 15 soniya
const UNKNOWN_GAP_MS = 3000; // "Tanilmadi" xabarlari orasidagi eng kam vaqt
const SENDING_MS = 60_000; // belgi serverga yetib borishi uchun beriladigan vaqt
const MAX_TOASTS = 4;
const SLOW_MS = 320; // SSD kadri bundan sekin bo'lsa — Tez rejimga o'tamiz
const MAX_TRACK_MS = 5000; // shu vaqtda tanilmasa — "Rad etildi", qaytadan
const REJECT_SHOW_MS = 1800; // "Rad etildi" shuncha ko'rinadi, keyin qayta urinish
const GREEN_SEEN = 40; // yuz ko'rinishi bilanoq shuncha segment yashil
const STATUS_REFRESH_MS = 5 * 60_000; // kelgan/ketgan holati — yengil so'rov
const FULL_REFRESH_MS = 30 * 60_000; // yuz izlari bilan to'liq

let toastSeq = 0;

export default function FaceKioskPage() {
  const [, navigate] = useLocation();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const faceapiRef = useRef<any>(null); // eslint-disable-line @typescript-eslint/no-explicit-any
  const peopleRef = useRef<KPerson[]>([]);
  const indexRef = useRef<FaceIndex<KPerson>>(buildIndex<KPerson>([]));
  const settingsRef = useRef<Settings>({ late_after: "08:00", notify: true, threshold: 0.48, min_stay: 20, open_from: "06:00", close_after: "14:30", late_until: "10:00" });
  const skewRef = useRef(0); // server soati − qurilma soati
  const startsRef = useRef<Record<string, string>>({}); // sinf → birinchi dars boshlanishi (2 smena uchun)
  const outFromRef = useRef<Record<string, string> | null>(null); // 2 smenali maktab: sinf → "ketdi" yoziladigan vaqt
  const modeRef = useRef<Mode>(readMode());
  const tracksRef = useRef<Track[]>([]);
  const warmStartRef = useRef<number>(0); // kamera ochilgan vaqt — warm-up hisobi uchun
  const votesRef = useRef(new VoteBook(VOTE_WINDOW_MS));
  const ringRef = useRef(new Map<number, RingState>()); // track.id → aylana holati
  const pauseUntilRef = useRef(0); // shu vaqtgacha skaner pauza (08:00 e'loni)
  const announcedRef = useRef(readAnnounced()); // 08:00 e'loni berilgan sana
  const nextDayTryRef = useRef(0);
  const dateRef = useRef(""); // ro'yxat qaysi kunniki
  const shownUntilRef = useRef(new Map<string, number>()); // login → shu vaqtgacha qayta ko'rsatilmaydi
  const lastUnknownRef = useRef(0);
  const voiceRef = useRef(readVoice());
  const hintRef = useRef<"idle" | "closer" | "scan">("idle");
  const runningRef = useRef(false);
  const facingRef = useRef<"user" | "environment">("user");
  const camIdRef = useRef<string | null>(null); // tanlangan kamera (veb-kamera uchun)
  const wakeRef = useRef<{ release: () => Promise<void> } | null>(null);
  const [manualDet] = useState(readDetector);
  // Standart — TEZ topuvchi (tiny): eshik oldidagi to'g'ri yuzlarni tez taniydi.
  // Aniqlik kerak bo'lsa (yon tomon/ko'p odam) — "Aniq" tugmasi bilan SSD'ga o'tiladi.
  const detRef = useRef<Detector>(manualDet ?? "tiny");
  const manualDetRef = useRef<boolean>(manualDet !== null);
  const perfRef = useRef<{ ema: number; frames: number; shownAt: number; faces: number; match: MatchInfo | null; last: LastScan | null }>({ ema: 0, frames: 0, shownAt: 0, faces: 0, match: null, last: null });
  const precisionRef = useRef<PrecisionProfile>(PRECISION[readPrecision()]);

  const [precision, setPrecisionState] = useState<Precision>(readPrecision);
  const [phase, setPhase] = useState<"loading" | "ready" | "running" | "error">("loading");
  const [progress, setProgress] = useState("Tayyorlanmoqda…");
  const [error, setError] = useState("");
  const [mode, setModeState] = useState<Mode>(modeRef.current);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [cameras, setCameras] = useState<{ deviceId: string; label: string }[]>([]);
  const [camId, setCamId] = useState<string>("");
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [hint, setHint] = useState<"idle" | "closer" | "scan">("idle");
  const [events, setEvents] = useState<KioskEvent[]>([]);
  const [counts, setCounts] = useState({ arrived: 0, left: 0, enrolled: 0 });
  const [pending, setPending] = useState(queueSize);
  const [clock, setClock] = useState(uzClock(true));
  const [dayWindow, setDayWindow] = useState<{ open: boolean; text: string }>({ open: true, text: "" });
  const [announce, setAnnounce] = useState(""); // 08:00 "Darslar boshlandi" banneri
  const [online, setOnline] = useState(navigator.onLine);
  const [voice, setVoiceState] = useState(voiceRef.current);
  const sharpRef = useRef(0); // shu kamerada tanilgan yuzlarning odatdagi tiniqligi
  const blurRef = useRef<{ box: Box; at: number }[]>([]); // oldingi kadrda xira deb tashlangan yuzlar
  const boxesRef = useRef<Box[]>([]); // oldingi kadrda topilgan hamma yuz joylari
  const areaRunRef = useRef(0); // ketma-ket necha kadr faqat yuz atrofidan qidirildi
  // Tanilmay turib uzilgan kuzatuvlar: sekin qurilmada kadr TRACK_TTL_MS dan uzoq bo'lib, kuzatuv har kadrda
  // yangidan boshlanadi. Faqat "vaqt" ko'rsatkichi uchun, tanishga ta'sir qilmaydi.
  const lostRef = useRef<{ track: Track; seenAt: number; frames: number }[]>([]);
  const [perf, setPerf] = useState<Perf>({
    det: detRef.current,
    fps: 0,
    ms: 0,
    faces: 0,
    auto: false,
    match: null,
    last: null,
  });

  const recount = () => {
    const ps = peopleRef.current;
    setCounts({ arrived: ps.filter((p) => p.arrived).length, left: ps.filter((p) => p.left).length, enrolled: ps.length });
  };

  const changePrecision = (k: Precision) => {
    setPrecisionState(k);
    precisionRef.current = PRECISION[k];
    remember("precision", k);
  };

  const setMode = (m: Mode) => {
    modeRef.current = m;
    setModeState(m);
    remember("mode", m);
  };

  const setDetector = (d: Detector, manual: boolean) => {
    detRef.current = d;
    perfRef.current = { ...perfRef.current, ema: 0, frames: 0, shownAt: 0, match: null };
    setPerf((p) => ({ ...p, det: d, fps: 0, auto: !manual && d === "tiny" }));
    if (manual) {
      manualDetRef.current = true;
      remember("detector", d);
    }
  };

  // ── Yuz izlari va bugungi holat
  // light — faqat holat; to'liq yuklash — yuz izlari bilan
  const loadPeople = useCallback(async (light = false): Promise<void> => {
    const t0 = Date.now();
    const data = await api<PeopleReply>(`/faceid/descriptors${light ? "?light=1" : ""}`);
    startsRef.current = data.starts ?? {};
    outFromRef.current = data.out_from ?? null;
    skewRef.current = data.now - Math.round((t0 + Date.now()) / 2);
    settingsRef.current = data.settings;
    // Kecha belgilanganlar bugunga o'tmasin; bugungi, hali serverga yetmaganlari esa yo'qolmasin
    const sameDay = dateRef.current === data.date;
    const recent = (ms?: number | null) => !!ms && data.now - ms < SENDING_MS;
    const { people, complete } = mergePeople(peopleRef.current, data.people, light, (p) =>
      sameDay && (recent(p.arrived_ms) || recent(p.left_ms) || isQueued(p.login)));
    dateRef.current = data.date;
    peopleRef.current = people;
    if (!light) indexRef.current = buildIndex(people);
    recount();
    if (light && !complete) await loadPeople(false); // yangi odam ro'yxatga olingan
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [fa] = await Promise.all([loadFaceApi((m) => alive && setProgress(m)), loadPeople()]);
        if (alive) setProgress("Tayyorlanmoqda (bir martalik)…");
        await warmup(fa);
        if (!hasSsd(fa)) setDetector("tiny", false);
        faceapiRef.current = fa;
        if (alive) setPhase("ready");
      } catch (e) {
        if (alive) {
          setError((e as Error).message);
          setPhase("error");
        }
      }
    })();
    const tick = () => {
      setClock(uzClock(true));
      const s = settingsRef.current;
      const hm = uzClock(false); // "HH:MM"
      const nowMin = toMin(hm);
      const open = nowMin >= toMin(s.open_from) && nowMin <= toMin(s.close_after);
      const text = open ? "" : nowMin < toMin(s.open_from) ? `Face ID hali boshlanmagan` : `Bugungi davomat yopildi`;
      setDayWindow((p) => (p.open === open && p.text === text ? p : { open, text }));
      // 08:00 — "Darslar boshlandi": 5 soniya pauza + ovoz (kuniga bir marta, faqat ishlab turganda)
      const today = uzToday();
      if (dateRef.current && dateRef.current !== today && Date.now() > nextDayTryRef.current) {
        nextDayTryRef.current = Date.now() + SENDING_MS; // internet bo'lmasa bir daqiqadan keyin yana
        void loadPeople(true).catch(() => {}); // yangi kun: hamma "hali kelmagan"
      }
      if (runningRef.current && open && announcedRef.current !== today &&
          nowMin >= toMin(s.late_after) && nowMin < toMin(s.late_after) + 5) {
        announcedRef.current = today;
        remember("announced", today);
        pauseUntilRef.current = Date.now() + ANNOUNCE_MS;
        setAnnounce("Darslar boshlandi");
        beep("ok");
        if (voiceRef.current) speak("Darslar boshlandi. Dars vaqti!");
        setTimeout(() => setAnnounce(""), ANNOUNCE_MS);
      }
    };
    tick();
    const t = setInterval(tick, 1000);
    // Holat (kelgan/ketgan) har 5 daqiqada — yengil; yuz izlari to'liq har 30 daqiqada
    const refresh = setInterval(() => void loadPeople(true).catch(() => {}), STATUS_REFRESH_MS);
    const fullRefresh = setInterval(() => void loadPeople(false).catch(() => {}), FULL_REFRESH_MS);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      alive = false;
      clearInterval(t);
      clearInterval(refresh);
      clearInterval(fullRefresh);
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      runningRef.current = false;
      stopCamera(streamRef.current);
      void wakeRef.current?.release().catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadPeople]);

  // ── Muddati o'tgan xabarlarni olib tashlash
  useEffect(() => {
    const t = setInterval(() => {
      const now = Date.now();
      setToasts((list) => (list.some((x) => x.until <= now) ? list.filter((x) => x.until > now) : list));
    }, 250);
    return () => clearInterval(t);
  }, []);

  // ── Internet yo'qligida to'plangan belgilarni qayta yuborish
  useEffect(() => {
    const t = setInterval(() => {
      if (queueSize() > 0 && navigator.onLine) void flushQueue().then(setPending);
    }, 8000);
    return () => clearInterval(t);
  }, []);

  const addToast = (t: Omit<Toast, "id" | "until">, ms: number) => {
    const until = Date.now() + ms;
    setToasts((list) =>
      [{ ...t, id: ++toastSeq, until }, ...list.filter((x) => !(t.login && x.login === t.login))].slice(0, MAX_TOASTS)
    );
  };

  const pushEvent = (e: Omit<KioskEvent, "key">) => {
    setEvents((list) => [{ ...e, key: `${e.name}-${e.time}-${e.kind}-${Date.now()}-${Math.random()}` }, ...list].slice(0, 16));
  };

  const setHintOnce = (h: "idle" | "closer" | "scan") => {
    if (hintRef.current === h) return;
    hintRef.current = h;
    setHint(h);
  };

  const draw = (items: DrawItem[]) => {
    if (canvasRef.current && videoRef.current) drawFaces(canvasRef.current, videoRef.current, items, facingRef.current === "user");
  };

  // ── Tasdiqlangan o'quvchi: darhol ekranga, server — fonda
  const onRecognized = (p: KPerson, d: number): Action => {
    const time = uzClock();
    const now = Date.now();
    const at = now + skewRef.current;
    const action = decide(p, {
      now: at, clock: time, mode: modeRef.current, minStay: settingsRef.current.min_stay, outFrom: outFromRef.current,
    });
    const base = { login: p.login, name: p.name, cls: p.class_name };

    if (action === "already_in" || action === "already_out") {
      shownUntilRef.current.set(p.login, now + QUIET_ALREADY_MS);
      addToast({ kind: action, ...base, time: (action === "already_in" ? p.arrived : p.left) ?? time }, 1600);
      return action;
    }
    shownUntilRef.current.set(p.login, now + QUIET_MS);

    const first = p.name.split(" ").slice(-1)[0] || p.name.split(" ")[0] || p.name; // ism (odatda oxirgi so'z)
    if (action === "in") {
      const late = time > (startsRef.current[p.class_name] ?? settingsRef.current.late_after);
      p.arrived = time;
      p.arrived_ms = at;
      addToast({ kind: late ? "late" : "in", ...base, time, pct: confPct(d) }, 2800);
      beep(late ? "late" : "ok");
      if (voiceRef.current) speak(late ? `${first}, kech keldingiz` : `${first}, keldingiz, xush kelibsiz`);
      pushEvent({ name: p.name, class_name: p.class_name, time, kind: late ? "late" : "in" });
    } else {
      p.left = time;
      p.left_ms = at;
      addToast({ kind: "out", ...base, time }, 2800);
      beep("again");
      if (voiceRef.current) speak(`${first}, xayr`);
      pushEvent({ name: p.name, class_name: p.class_name, time, kind: "out" });
    }
    recount();

    const payload: QueueItem = {
      student_login: p.login,
      mode: action,
      distance: Number(d.toFixed(3)),
      device: navigator.userAgent.slice(0, 60),
      at: Math.round(at),
    };
    void api<ScanReply>("/faceid/scan", { method: "POST", body: JSON.stringify(payload) })
      .then((r) => {
        // Server aniqlashtirishi: kechikish, erta ketish
        if (r.event === "in") {
          // Server birinchi ko'rinish deb hisobladi (kiosk "ketdi" deb optimistik ko'rsatgan bo'lishi mumkin) —
          // ekrandagi ham toast, ham hodisa tarixi shunga moslanadi.
          p.arrived = r.time;
          p.left = null;
          p.left_ms = null;
          const k: ToastKind = r.status === "late" ? "late" : "in";
          setToasts((list) => list.map((t) => (t.login === p.login && (t.kind === "in" || t.kind === "late" || t.kind === "out" || t.kind === "early") ? { ...t, kind: k, time: r.time } : t)));
          setEvents((list) => list.map((e) => (e.name === p.name && (e.kind === "in" || e.kind === "late" || e.kind === "out" || e.kind === "early") ? { ...e, kind: k, time: r.time } : e)));
        } else if (r.event === "out") {
          p.left = r.time;
          if (r.early) {
            setToasts((list) => list.map((t) => (t.login === p.login && t.kind === "out" ? { ...t, kind: "early", end: r.lessons_end } : t)));
            setEvents((list) => list.map((e) => (e.name === p.name && e.kind === "out" ? { ...e, kind: "early" } : e)));
          }
        } else if (action === "out" && r.event === "already_in") {
          // Server "ketdi" ni yozmadi — ekrandagi belgini ham qaytaramiz
          p.left = null;
          p.left_ms = null;
          setToasts((list) => list.map((t) => (t.login === p.login && t.kind === "out" ? { ...t, kind: "already_in", time: r.time } : t)));
          setEvents((list) => list.filter((e) => !(e.name === p.name && e.kind === "out" && e.time === time)));
          recount();
        }
      })
      .catch((e) => {
        if (isRetryable(e)) setPending(enqueue(payload));
      });
    return action;
  };

  const minFaceOf = (video: HTMLVideoElement) => Math.max(40, Math.min(video.videoWidth, video.videoHeight) * 0.05);

  /** Izi hisoblanadigan yuzlarni tanlaydi: juda kichik, xira va yaqinda tanilganlari tejaladi */
  const isSettled = (t: Track) => { const r = ringRef.current.get(t.id); return !!r && (!!r.confirmed || r.rejectUntil > Date.now()); };

  const makePlan = (boxes: Box[], frame: HTMLCanvasElement, video: HTMLVideoElement): FacePlan[] => {
    const now = Date.now();
    return planFrame(boxes, tracksRef.current, {
      now,
      minFace: minFaceOf(video),
      settled: isSettled,
      sharpness: (b) => faceSharpness(frame, b),
      sharpRef: sharpRef.current,
      skippedBlur: blurRef.current.length > 0,
    });
  };

  // ── Bitta kadrni qayta ishlash: hamma yuzlar bir vaqtda
  const processFrame = (usable: FaceResult[], plan: FacePlan[], startedAt: number) => {
    const now = Date.now();
    // Warm-up: kamera ochilishining birinchi 1.2 soniyasida tanish/qo'shish ishlamaydi
    // (eski kadr, yarim ochilgan yuz — noto'g'ri "keldi"/"ketdi" shu yerdan kelardi).
    if (!warmStartRef.current) warmStartRef.current = now;
    if (now - warmStartRef.current < WARMUP_MS) return;
    // Izi tejalgan yuzlar: kuzatuvi joyida qoladi va boshqa yuzga berilmaydi
    const held = plan.filter((x) => x.kind === "held" || (x.kind === "blurry" && x.track));
    const heldTracks = new Set(held.map((x) => x.track!));
    for (const { track, box } of held) { track!.box = box; track!.last = now; }
    const { tracks, pairs, expired } = associate(tracksRef.current.filter((t) => !heldTracks.has(t)), usable, now, TRACK_TTL_MS, isSettled);
    tracksRef.current = [...tracks, ...heldTracks];
    const wasBlurry = blurRef.current;
    blurRef.current = plan.filter((x) => x.kind === "blurry").map((x) => ({ box: x.box, at: startedAt }));
    perfRef.current.faces = plan.length;
    const waitMs = TRACK_TTL_MS + perfRef.current.ema * 1.5;
    lostRef.current = lostRef.current.filter((l) => now - l.track.last < waitMs);
    for (const t of expired) { // tugagan kuzatuvlar aylanasini tozalaymiz
      const old = ringRef.current.get(t.id);
      if (old && !old.confirmed && now - t.last < waitMs) lostRef.current.push({ track: t, seenAt: old.seenAt, frames: old.frames });
      ringRef.current.delete(t.id);
    }

    // Chegara: server sozlamasi va aniqlik profilidan — qaysi qat'iyroq bo'lsa (kichikroq)
    // Taniyish chegarasi — aniqlik profili belgilaydi (server sozlamasi bilan cheklamaymiz,
    // aks holda 0.48 juda qat'iy bo'lib, aniq yuzni ham "topmadi" qilardi).
    const th = precisionRef.current.threshold;
    const margin = precisionRef.current.margin;
    const matches = matchFrame(usable, indexRef.current, th, margin);
    // Bir odam kadrda ikki joyda bo'la olmaydi: tejalgan yuzning egasi boshqa yuzga berilmaydi
    const heldLogins = new Set([...heldTracks].map((t) => ringRef.current.get(t.id)?.confirmed).filter(Boolean));
    for (const m of matches) if (m.p && heldLogins.has(m.p.login)) { m.p = null; m.strong = false; }
    // Bitta kadr yetmagan yuzlar: oldingi kadr bilan birga
    const merged = new Set<FaceResult>();
    for (const [face, track] of pairs) {
      const i = matches.findIndex((x) => x.face === face);
      if (i < 0 || matches[i]!.p || !track.prev || isSettled(track)) continue;
      const taken = new Set([...heldLogins, ...matches.map((x) => x.p?.login)].filter((x): x is string => !!x));
      const both = matchMerged(face, track.prev, indexRef.current, th, margin, taken);
      if (both) { matches[i] = both; merged.add(face); }
    }
    // Odatdagi tiniqlik: faqat tanilgan yuzlardan o'rganamiz
    for (const m of matches) {
      const sharp = m.p ? plan.find((x) => x.box.x === m.face.box.x && x.box.y === m.face.box.y)?.sharp : 0;
      if (sharp) sharpRef.current = sharpRef.current ? sharpRef.current * 0.9 + sharp * 0.1 : sharp;
    }
    // Diagnostika: kadrdagi eng yaqin masofa (faqat ko'rsatish uchun, tanish mantig'iga ta'sir qilmaydi)
    const near = matches.filter((m) => Number.isFinite(m.d)).sort((a, b) => a.d - b.d)[0];
    perfRef.current.match = near ? { dist: near.d, th, gap: near.gap, margin } : null;
    const items: DrawItem[] = [];

    for (const { track } of held) {
      const rs = ringRef.current.get(track!.id);
      if (!rs) continue;
      rs.frames++;
      rs.sbox = rs.sbox ? lerpBox(rs.sbox, track!.box, 0.4) : { ...track!.box };
      if (rs.confirmed) items.push({ box: rs.sbox, green: RING_SEG, state: "ok", text: shortName(rs.confirmedName) });
      else if (rs.rejectUntil > now) items.push({ box: rs.sbox, green: 0, state: "reject", text: "" });
      else items.push({ box: rs.sbox, green: Math.round(rs.green), state: "scan", text: "" });
    }

    for (const [face, track] of pairs) {
      let rs = ringRef.current.get(track.id);
      if (!rs) {
        // Birinchi kadri xira bo'lib tashlab ketilgan bo'lsa ham, vaqt o'sha kadrdan hisoblanadi
        const seen = wasBlurry.find((b) => iou(b.box, face.box) > 0.2);
        // Kuzatuv uzilgan bo'lsa ham — xuddi shu yuz (izi yoki joyi mos)
        const li = lostRef.current.findIndex((l) => distance(l.track.desc, face.descriptor) < 0.55 || iou(l.track.box, face.box) > 0.2);
        const lost = li >= 0 ? lostRef.current.splice(li, 1)[0] : undefined;
        rs = { green: 0, cand: null, confirmed: null, confirmedName: "", rejectUntil: 0, sbox: null, miss: 0, seenAt: lost?.seenAt ?? seen?.at ?? startedAt, frames: (lost?.frames ?? 0) + (seen ? 1 : 0) };
        ringRef.current.set(track.id, rs);
      }
      rs.frames++;
      const m = matches.find((x) => x.face === face);
      const p = m?.p ?? null;

      // Ramkani silliqlaymiz — aylana yuzga sapchimay yopishadi (birinchi kadrda darhol o'rnatiladi)
      const sbox = rs.sbox ? lerpBox(rs.sbox, face.box, 0.4) : { ...face.box };
      rs.sbox = sbox;

      // O'rniga unga o'xshash boshqa o'quvchi kelgan: tanish yangidan, odatdagi qoida bilan (aniq kadr yoki ovozlar)
      if (rs.confirmed && p && p.login !== rs.confirmed) {
        Object.assign(rs, { green: 0, cand: null, confirmed: null, confirmedName: "", miss: 0, seenAt: startedAt, frames: 1 });
        track.first = now;
      }

      // Tasdiqlangan — to'liq yashil + ism
      if (rs.confirmed) {
        items.push({ box: sbox, green: RING_SEG, state: "ok", text: shortName(rs.confirmedName) });
        continue;
      }
      // Rad etilgan — qisqa "Rad etildi", keyin qayta urinishga tiklanadi
      if (rs.rejectUntil > now) {
        items.push({ box: sbox, green: 0, state: "reject", text: "" });
        continue;
      }
      if (rs.rejectUntil) { rs.rejectUntil = 0; rs.green = 0; rs.cand = null; rs.miss = 0; track.first = now; }

      // ── TANISH: to'rtburchakdagidek TEZ. Yashil aylana — faqat ishonch KO'RSATKICHI
      //    (tanishni sekinlashtiradigan "80 yashil yig'ilsin" sharti olib tashlandi).
      let target = GREEN_SEEN; // yuz ko'rindi → 40
      if (p) {
        rs.miss = 0;
        rs.cand = p.login;
        const q = Math.max(0, Math.min(1, (th - m!.d) / th)); // moslik sifati 0..1 (tiniqroq = kattaroq)
        target = GREEN_SEEN + q * (RING_SEG - GREEN_SEEN) * 0.9; // 40 dan deyarli to'liqqacha

        // Darhol tasdiq: bitta juda aniq kadr (strong) YOKI yetarli ovoz (2-3) — to'rtburchak mantig'i
        const votes = votesRef.current.add(p.login, m!.strong || merged.has(face) ? 2 : 1, now) /* birlashgan iz — ikki kadr */;
        if (m!.strong || votes >= precisionRef.current.votes) {
          const person = peopleRef.current.find((pp) => pp.login === p.login);
          if (person) {
            if (!((shownUntilRef.current.get(person.login) ?? 0) > now)) onRecognized(person, m!.d);
            perfRef.current.last = { ms: Math.round(performance.now() - rs.seenAt), frames: rs.frames, dist: m!.d };
            perfRef.current.shownAt = 0; // natijani darhol ko'rsatamiz
            rs.confirmed = person.login;
            rs.confirmedName = person.name;
            items.push({ box: sbox, green: RING_SEG, state: "ok", text: shortName(person.name) });
            continue;
          }
        }
      } else {
        rs.miss++;
        if (rs.miss > 2) target = Math.max(0, GREEN_SEEN - 15); // mos kelmasa — pastroq
      }
      // Yashilni maqsadga tez (silliq) yaqinlashtiramiz
      rs.green = rs.green + (target - rs.green) * 0.6;

      // Qat'iy 5 soniya: tasdiqlanmasa → Rad etildi
      if (now - track.first >= MAX_TRACK_MS) {
        rs.rejectUntil = now + REJECT_SHOW_MS;
        items.push({ box: sbox, green: Math.round(rs.green), state: "reject", text: "" });
        if (now - lastUnknownRef.current > UNKNOWN_GAP_MS) {
          lastUnknownRef.current = now;
          beep("error");
          addToast({ kind: "unknown", login: "", name: "", cls: "", time: "" }, 1600);
        }
        continue;
      }

      items.push({ box: sbox, green: Math.round(rs.green), state: "scan", text: "" });
    }

    draw(items);
    setHintOnce(plan.length === 0 ? "idle" : plan.every((x) => x.kind === "small") ? "closer" : "scan");
  };

  // ── Tezlikni kuzatish: SSD sekin bo'lsa — avtomatik Tez rejim
  const trackPerf = (ms: number) => {
    const pr = perfRef.current;
    pr.frames++;
    pr.ema = pr.ema ? pr.ema * 0.85 + ms * 0.15 : ms;
    if (detRef.current === "ssd" && !manualDetRef.current && pr.frames > 15 && pr.ema > SLOW_MS) {
      setDetector("tiny", false);
      return;
    }
    const now = Date.now();
    if (now - pr.shownAt > 1000) {
      pr.shownAt = now;
      const fps = Math.max(1, Math.round(1000 / (pr.ema + LOOP_GAP_MS)));
      setPerf((p) => (p.fps === fps && p.faces === pr.faces && p.det === detRef.current && p.match === pr.match && p.last === pr.last ? p : { ...p, fps, ms: Math.round(pr.ema), faces: pr.faces, det: detRef.current, match: pr.match, last: pr.last }));
    }
  };

  // ── Asosiy sikl
  const loop = async () => {
    if (!runningRef.current) return;
    // 08:00 e'lon pauzasi — skaner 5 soniya to'xtaydi (kamera oynadan tashqarida ham ishlayveradi)
    if (Date.now() < pauseUntilRef.current) {
      draw([]);
      tracksRef.current = [];
      ringRef.current.clear();
      setTimeout(() => void loop(), 400);
      return;
    }
    const video = videoRef.current;
    const fa = faceapiRef.current;
    const t0 = performance.now();
    let worked = false;
    try {
      if (video && fa && video.readyState >= 2 && video.videoWidth) {
        const det = detRef.current;
        const frame = freezeFrame(video);
        let plan: FacePlan[] = [];
        let faces: FaceResult[];
        const area = searchArea(boxesRef.current, tracksRef.current, {
          settled: isSettled, inARow: areaRunRef.current, width: frame.width, height: frame.height,
        });
        boxesRef.current = [];
        areaRunRef.current = area ? areaRunRef.current + 1 : 0;
        try {
          faces = await detectFaces(fa, frame, det, {
            inputSize: precisionRef.current.inputSize, maxFaces: 4, area, minScore: det === "ssd" ? 0.4 : 0.45,
            pick: (boxes) => { boxesRef.current = boxes; plan = makePlan(boxes, frame, video); return plan.map((x) => x.kind === "full"); },
          });
        } catch (e) {
          if (det === "ssd") setDetector("tiny", false); // SSD ishlamasa — zaxira
          throw e;
        }
        processFrame(faces, plan, t0);
        worked = true;
      }
    } catch {
      /* bitta kadr xatosi — davom etamiz */
    }
    if (worked) trackPerf(performance.now() - t0);
    // Sekin qurilmada kadrlar orasida ko'proq nafas — ekran "qotib" qolmasin
    const gap = perfRef.current.ema > 280 ? 60 : LOOP_GAP_MS;
    setTimeout(() => void loop(), gap);
  };

  const requestWake = async () => {
    try {
      const nav = navigator as unknown as { wakeLock?: { request: (t: string) => Promise<{ release: () => Promise<void> }> } };
      wakeRef.current = (await nav.wakeLock?.request("screen")) ?? null;
    } catch {
      /* qo'llab-quvvatlanmaydi */
    }
  };

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === "visible" && runningRef.current) void requestWake();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, []);

  const start = async (face: "user" | "environment" = facingRef.current) => {
    facingRef.current = face;
    setFacing(face);
    try {
      stopCamera(streamRef.current);
      warmStartRef.current = 0; // yangi kamera — warm-up qayta boshlanadi
      streamRef.current = await startCamera(videoRef.current!, face, true, camIdRef.current ?? undefined);
      tracksRef.current = [];
      // Kameralar ro'yxatini yangilaymiz (nomlar ruxsatdan keyin ko'rinadi — veb-kamera tanlash uchun)
      try {
        const cams = await listCameras();
        setCameras(cams);
        const active = streamRef.current.getVideoTracks()[0]?.getSettings?.().deviceId;
        if (active) { camIdRef.current = active; setCamId(active); }
      } catch { /* e'tiborsiz */ }
      await document.documentElement.requestFullscreen?.().catch(() => {});
      await requestWake();
      beep("again"); // iOS: ovozni foydalanuvchi bosishi bilan "uyg'otamiz"
      if (voiceRef.current) speak("Face ID tayyor"); // iOS: nutqni ham foydalanuvchi bosishi bilan uyg'otamiz
      setPhase("running");
      if (!runningRef.current) {
        runningRef.current = true;
        void loop();
      }
    } catch (e) {
      setError(
        (e as Error).name === "NotAllowedError"
          ? "Kameraga ruxsat berilmadi. Brauzer sozlamalarida kameraga ruxsat bering."
          : (e as Error).message
      );
      setPhase("error");
    }
  };

  const switchCamera = async () => {
    // Old/orqa (telefon) almashtirish — tanlangan deviceId'ni bo'shatamiz
    camIdRef.current = null;
    setCamId("");
    await start(facingRef.current === "user" ? "environment" : "user");
  };

  // Aniq kamerani tanlash (kompyuter / USB veb-kamera)
  const pickCamera = async (id: string) => {
    camIdRef.current = id || null;
    setCamId(id);
    await start(facingRef.current);
  };

  const toggleDetector = () => {
    if (!hasSsd(faceapiRef.current)) return;
    setDetector(detRef.current === "ssd" ? "tiny" : "ssd", true);
  };

  const toggleVoice = () => {
    const next = !voiceRef.current;
    voiceRef.current = next;
    setVoiceState(next);
    remember("voice", next ? "1" : "0");
    if (next) speak("Ovoz yoqildi"); else stopSpeak();
  };

  const exit = () => {
    if (!confirm("Face ID kioskidan chiqasizmi?")) return;
    runningRef.current = false;
    stopCamera(streamRef.current);
    void document.exitFullscreen?.().catch(() => {});
    navigate("/faceid");
  };

  const compact = toasts.length > 1;

  return (
    <div className="fixed inset-0 bg-[#05070F] text-white overflow-hidden select-none">
      <video
        ref={videoRef}
        className="absolute inset-0 w-full h-full object-cover"
        style={{ transform: facing === "user" ? "scaleX(-1)" : undefined, opacity: phase === "running" ? 1 : 0.15 }}
        muted
        playsInline
      />
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-b from-black/70 via-transparent to-black/80" />

      <KioskTopBar
        running={phase === "running"}
        clock={clock} counts={counts} voice={voice} cameras={cameras} camId={camId} mode={mode} perf={perf}
        onMode={setMode}
        onToggleVoice={toggleVoice}
        onPickCamera={(id) => void pickCamera(id)}
        onSwitchCamera={() => void switchCamera()}
        onToggleDetector={toggleDetector}
        onExit={exit}
      />

      {(!online || pending > 0) && (
        <div className="absolute top-36 sm:top-40 left-1/2 -translate-x-1/2 flex items-center gap-2 rounded-full bg-amber-500/20 border border-amber-400/40 px-4 py-1.5 text-sm text-amber-200 whitespace-nowrap">
          <WifiOff className="w-4 h-4" />
          {online ? `${pending} ta belgi yuborilmoqda…` : `Internet yo'q — ${pending} ta belgi saqlandi, keyin yuboriladi`}
        </div>
      )}

      {phase === "running" && announce && <AnnounceScreen text={announce} />}

      {/* Faol oynadan (06:00–14:30) tashqarida: kamera ishlaydi, lekin Telegram xabar yuborilmaydi (sinov rejimi) */}
      {phase === "running" && !dayWindow.open && !announce && (
        <div className="absolute top-28 sm:top-32 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2 rounded-full bg-indigo-500/20 border border-indigo-400/40 px-4 py-1.5 text-xs sm:text-sm text-indigo-100 whitespace-nowrap backdrop-blur">
          <Clock className="w-4 h-4 shrink-0" />
          Sinov rejimi · kamera ishlaydi, xabar yuborilmaydi
        </div>
      )}

      {phase !== "running" && (
        <div className="absolute inset-0 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-[#0D1430]/90 border border-white/10 p-8 text-center backdrop-blur">
            {phase === "loading" && (
              <>
                <Loader2 className="w-12 h-12 mx-auto animate-spin text-cyan-400" />
                <div className="mt-5 text-lg font-semibold">{progress}</div>
                <div className="mt-2 text-sm text-slate-400">Birinchi marta ~12 MB yuklanadi, keyingi safar tez ochiladi.</div>
              </>
            )}
            {phase === "ready" && (
              <StartPanel
                enrolled={counts.enrolled}
                lateAfter={settingsRef.current.late_after}
                minStay={settingsRef.current.min_stay}
                precision={precision}
                onPrecision={changePrecision}
                onStart={() => void start()}
              />
            )}
            {phase === "error" && (
              <>
                <XCircle className="w-12 h-12 mx-auto text-red-400" />
                <div className="mt-4 text-lg font-semibold">{error}</div>
                <button onClick={() => window.location.reload()} className="mt-6 w-full rounded-2xl bg-white/10 py-3 font-semibold">
                  Qayta urinish
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {phase === "running" && (
        <div className="absolute bottom-0 inset-x-0 p-4 sm:p-8">
          <div className="mx-auto max-w-4xl">
            {toasts.length === 0 ? (
              <div className="rounded-3xl border border-white/10 bg-[#0D1430]/70 px-6 py-5 sm:py-7 text-center backdrop-blur">
                <div className="text-xl sm:text-3xl font-semibold text-slate-200">
                  {hint === "closer" ? "Yaqinroq keling" : hint === "scan" ? "Aniqlanmoqda…" : "Kameraga qarang"}
                </div>
              </div>
            ) : (
              <div className={compact ? "grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3" : ""}>
                {toasts.map((t) => (
                  <ToastCard key={t.id} t={t} compact={compact} />
                ))}
              </div>
            )}
          </div>

          {events.length > 0 && <EventStrip events={events} />}
        </div>
      )}
    </div>
  );
}
