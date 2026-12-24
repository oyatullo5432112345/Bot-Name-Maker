// Lotin yoki kirill yozuvi: tanlov qurilmada saqlanadi
import { useState } from "react";
import { toCyrillic } from "@/lib/translit";

const KALIT = "talim_kurs_yozuv";
type Yozuv = "lat" | "cyr";

export function useYozuv() {
  const [yozuv, setYozuv] = useState<Yozuv>(() => {
    try { return localStorage.getItem(KALIT) === "cyr" ? "cyr" : "lat"; } catch { return "lat"; }
  });
  const almashtir = () => {
    const yangi: Yozuv = yozuv === "lat" ? "cyr" : "lat";
    setYozuv(yangi);
    try { localStorage.setItem(KALIT, yangi); } catch { /* saqlab bo'lmasa ham ishlayveradi */ }
  };
  return { yozuv, almashtir, tr: (s: string) => (yozuv === "cyr" ? toCyrillic(s) : s) };
}
