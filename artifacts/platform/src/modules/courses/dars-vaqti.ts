// Modulda qatnashish vaqti. Sahifa ko'rinib turgan va odam faol bo'lgandagina sanaladi, hisobni server yuritadi.
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/face";

const YUBORISH = 15; // har necha soniyada serverga xabar beriladi
const JIMLIK = 60_000; // shuncha vaqt ekranga tegilmasa sanoq to'xtaydi (dars ovozi yangrayotgan bo'lsa to'xtamaydi)

export const daqiqa = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

/** bosh: serverdagi hisob; null bo'lsa sanalmaydi (modul yuklanmagan yoki sertifikat olingan) */
export function useDarsVaqti(id: string, bosh: number | null, kerak: number, toldi: () => void) {
  const [soniya, setSoniya] = useState(0);
  const [faol, setFaol] = useState(true);
  const yangraydi = useRef(false);
  const toldiRef = useRef(toldi);
  toldiRef.current = toldi;
  const kerakmi = bosh !== null && bosh < kerak;

  useEffect(() => {
    if (!kerakmi) return;
    setSoniya(bosh);
    let harakat = Date.now(), sanoq = false, tik = 0, hozir = bosh, tirik = true, yakun = false;
    const yubor = (davom: boolean) => api<{ soniya: number }>(`/kurs/modullar/${id}/vaqt`, { method: "POST", body: JSON.stringify({ davom }), keepalive: true }).then((r) => {
      if (!tirik) return;
      hozir = r.soniya; setSoniya(Math.min(kerak, hozir));
      if (hozir >= kerak && !yakun) { yakun = true; clearInterval(t); toldiRef.current(); }
    }).catch(() => { /* internet uzildi: keyingi safar */ });
    const holat = () => {
      const yangi = document.visibilityState === "visible" && (yangraydi.current || Date.now() - harakat < JIMLIK);
      if (yangi === sanoq) return;
      sanoq = yangi; tik = 0; setFaol(yangi);
      void yubor(!yangi); // to'xtasa oxirgi oraliq qo'shiladi, boshlansa yangi oraliq ochiladi
    };
    const tegdi = () => { harakat = Date.now(); };
    const t = setInterval(() => {
      holat();
      if (!sanoq) return;
      tik++; hozir++;
      setSoniya(Math.min(kerak, hozir));
      if (tik % YUBORISH === 0 || (hozir >= kerak && tik % 3 === 0)) void yubor(true);
    }, 1000);
    const HODISA = ["pointerdown", "keydown", "wheel", "touchmove"] as const;
    HODISA.forEach((h) => window.addEventListener(h, tegdi, { passive: true }));
    document.addEventListener("visibilitychange", holat);
    holat();
    return () => {
      if (sanoq && !yakun) void yubor(true);
      tirik = false; clearInterval(t);
      HODISA.forEach((h) => window.removeEventListener(h, tegdi));
      document.removeEventListener("visibilitychange", holat);
    };
  }, [id, kerakmi, kerak]); // eslint-disable-line react-hooks/exhaustive-deps

  return { soniya: kerakmi ? soniya : kerak, faol, toldi: !kerakmi || soniya >= kerak, yangraydi };
}
