// ID kataklari: xato ID da raqamlar dominodek yiqiladi, to'g'ri ID da kataklar birlashib tugmaga "TO'G'RI" muhrini bosadi.
// Haqiqiy <input> ko'rinmas holda ustida turadi: klaviatura, avtoto'ldirish va ekran o'quvchi dastur avvalgidek ishlaydi.
import { useEffect, useRef, useState, type CSSProperties, type InputHTMLAttributes } from "react";
import { Check } from "lucide-react";

export interface KodNatija { tur: "xato" | "togri"; kod: string }

const kamHarakat = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** "To'g'ri" harakati tugashini kutish (keyin sahifa almashadi) */
export const togriKutish = () => new Promise<void>((r) => setTimeout(r, kamHarakat() ? 400 : 1300));

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "type"> & {
  value: string;
  onChange: (kod: string) => void;
  /** Odatdagi kataklar soni; uzunroq kod yozilsa ko'payadi */
  katak: number;
  yashirin?: boolean;
  natija: KodNatija | null;
};

export function KodKataklar({ value, onChange, katak, yashirin, natija, maxLength = katak, ...rest }: Props) {
  const quti = useRef<HTMLDivElement>(null);
  const [faol, setFaol] = useState<KodNatija | null>(null);
  const [fokus, setFokus] = useState(false);
  const [tush, setTush] = useState(0);

  useEffect(() => {
    setFaol(natija);
    const el = quti.current;
    if (!natija || !el) return;
    if (natija.tur === "togri") {
      const tugma = el.closest("[data-kod]")?.querySelector("[data-kod-tugma]");
      if (tugma) setTush(tugma.getBoundingClientRect().top - el.getBoundingClientRect().top);
      return;
    }
    const silkinish = kamHarakat() ? undefined : el.closest('[role="dialog"]')?.animate(
      [
        { transform: "none" },
        { transform: "translateX(5px) rotate(1.2deg)", boxShadow: "inset 0 0 70px rgba(239,68,68,.6)", offset: 0.3 },
        { transform: "translateX(-5px) rotate(-1deg)", boxShadow: "inset 0 0 50px rgba(239,68,68,.45)", offset: 0.6 },
        { transform: "none" },
      ],
      { duration: 420, delay: 380, easing: "ease-out" },
    );
    const t = setTimeout(() => setFaol(null), 1300 + natija.kod.length * 80);
    return () => { clearTimeout(t); silkinish?.cancel(); };
  }, [natija]);

  const kod = faol?.kod ?? value;
  const soni = Math.max(katak, kod.length);
  const eni = `min(48px, calc((100% - ${(soni - 1) * 8}px) / ${soni}))`;

  return (
    <div ref={quti} className={`relative h-14 ${faol ? `kod-${faol.tur}` : ""}`} style={{ "--tush": `${tush}px` } as CSSProperties}>
      <div aria-hidden className="kod-qator flex h-full justify-center gap-2">
        {Array.from({ length: soni }, (_, i) => (
          <span key={i} className="relative block h-full"
            style={{ width: eni, "--kech": `${i * 80}ms`, "--burchak": i === soni - 1 ? "56deg" : "36deg", "--uchish": `${(i % 3) * 9 - 6}px` } as CSSProperties}>
            <span className={`kod-katak absolute inset-0 rounded-xl border bg-[#0b1c5c] ${fokus && !faol && i === Math.min(value.length, soni - 1) ? "border-cyan-300 ring-2 ring-cyan-300/60" : "border-white/35"}`} />
            <span className="kod-raqam absolute inset-0 flex items-center justify-center text-2xl font-bold text-white">
              {kod[i] && (yashirin ? "•" : kod[i])}
            </span>
          </span>
        ))}
      </div>
      <input
        {...rest}
        type={yashirin ? "password" : "text"}
        inputMode="numeric"
        maxLength={maxLength}
        value={value}
        readOnly={faol?.tur === "togri"}
        onChange={(e) => { if (faol?.tur !== "togri") { setFaol(null); onChange(e.target.value.replace(/\D/g, "").slice(0, maxLength)); } }}
        onFocus={() => setFokus(true)}
        onBlur={() => setFokus(false)}
        onSelect={(e) => {
          // Kursor ko'rinmaydi, shuning uchun u doim oxirida turadi
          const el = e.currentTarget, n = el.value.length;
          if (el.selectionStart === el.selectionEnd && el.selectionEnd !== n) el.setSelectionRange(n, n);
        }}
        className="absolute inset-0 h-full w-full cursor-pointer text-base opacity-0"
      />
    </div>
  );
}

/** Tugma ustiga tushadigan yashil muhr. Tugmada `relative overflow-hidden` va `data-kod-tugma` bo'lsin. */
export function TogriMuhr({ natija }: { natija: KodNatija | null }) {
  if (natija?.tur !== "togri") return null;
  return (
    <span role="status" className="kod-muhr absolute inset-0 flex items-center justify-center bg-emerald-500">
      <span className="flex items-center gap-1.5 rounded-lg border-2 border-emerald-950 px-3 py-1 font-bold tracking-widest text-emerald-950">
        <Check className="h-5 w-5" strokeWidth={3} /> TO‘G‘RI
      </span>
    </span>
  );
}
