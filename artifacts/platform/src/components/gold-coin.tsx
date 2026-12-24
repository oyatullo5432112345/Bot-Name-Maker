// Oltin tanga: qirrasi, chekkasidagi munchoqlari va zarb qilingan soni bilan. Rasm fayli emas, har o'lchamda tiniq.
import { useId } from "react";

export function GoldCoin({ value, className = "" }: { value: number; className?: string }) {
  const id = useId();
  const url = (name: string) => `url(#${id}${name})`;
  const digits = String(value).length;
  const size = digits <= 2 ? 44 : digits === 3 ? 36 : digits === 4 ? 28 : 22;
  const text = { x: 60, textAnchor: "middle" as const, fontSize: size, fontWeight: 900, fontFamily: "Georgia, 'Times New Roman', serif" };
  const y = 57 + size * 0.35;

  return (
    <svg viewBox="0 0 120 124" role="img" aria-label={`${value} tanga`} className={className}>
      <defs>
        <linearGradient id={`${id}rim`} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor="#fff6c9" /><stop offset="0.22" stopColor="#f5c945" /><stop offset="0.48" stopColor="#b9770e" />
          <stop offset="0.68" stopColor="#f7d774" /><stop offset="1" stopColor="#8a5206" />
        </linearGradient>
        <radialGradient id={`${id}face`} cx="0.36" cy="0.28" r="0.85">
          <stop offset="0" stopColor="#fff0ac" /><stop offset="0.38" stopColor="#f3c33c" /><stop offset="0.75" stopColor="#d4930f" /><stop offset="1" stopColor="#a5690a" />
        </radialGradient>
        <linearGradient id={`${id}edge`} x1="0" x2="1">
          <stop offset="0" stopColor="#6b3d04" /><stop offset="0.35" stopColor="#d59a1f" /><stop offset="0.6" stopColor="#a86a0a" /><stop offset="1" stopColor="#5a3203" />
        </linearGradient>
        <linearGradient id={`${id}shine`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0.3" stopColor="#fff" stopOpacity="0" /><stop offset="0.42" stopColor="#fff" stopOpacity="0.5" /><stop offset="0.54" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      {/* Qalinligi va qirrasidagi chiziqlar */}
      <circle cx="60" cy="65" r="57" fill={url("edge")} />
      <circle cx="60" cy="65" r="55.5" fill="none" stroke="#4a2802" strokeOpacity="0.55" strokeWidth="3" strokeDasharray="1.6 2.6" />
      {/* Yuzasi: baland chekka, munchoqlar, botiq maydon */}
      <circle cx="60" cy="58" r="57" fill={url("rim")} />
      <circle cx="60" cy="58" r="50.5" fill="none" stroke="#7a4705" strokeWidth="1.4" />
      <circle cx="60" cy="58" r="46.5" fill="none" stroke="#fff3bf" strokeWidth="3.4" strokeLinecap="round" strokeDasharray="0.1 5.74" />
      <circle cx="60" cy="58" r="42.5" fill={url("face")} stroke="#8a5206" strokeWidth="1.6" />
      <path d="M20 67A41 41 0 0 1 89 29" fill="none" stroke="#7a4705" strokeOpacity="0.45" strokeWidth="2.4" />
      <path d="M100 49A41 41 0 0 1 31 87" fill="none" stroke="#fff7d1" strokeOpacity="0.8" strokeWidth="2" />
      {/* Zarb qilingan son: pastida yorug', ustida soya */}
      <text {...text} y={y + 1.6} fill="#fff6cf">{value}</text>
      <text {...text} y={y - 1} fill="#5a3203">{value}</text>
      <text {...text} y={y} fill="#8f5806">{value}</text>
      <circle cx="60" cy="58" r="57" fill={url("shine")} />
    </svg>
  );
}
