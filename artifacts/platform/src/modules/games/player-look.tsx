// Do'kondan olingan bezaklar: ramka, fon, emoji. Profil, tanga va reyting sahifalari shuni ishlatadi.
import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

export interface Look { frame: string | null; bg: string | null; emoji: string | null; boost_until: string | null }

const FRAMES: Record<string, string> = {
  oltin: "0 0 0 2px #fde68a, 0 0 0 4px #d97706, 0 0 12px #f59e0b",
  neon: "0 0 0 2px #0f172a, 0 0 0 4px #22d3ee, 0 0 14px #22d3ee",
  olov: "0 0 0 2px #fca5a5, 0 0 0 4px #dc2626, 0 0 14px #f97316",
  qor: "0 0 0 2px #ffffff, 0 0 0 4px #7dd3fc, 0 0 14px #bae6fd",
};
const BACKGROUNDS: Record<string, string> = {
  okean: "linear-gradient(120deg, rgba(14,165,233,.38), rgba(30,64,175,.30))",
  binafsha: "linear-gradient(120deg, rgba(168,85,247,.38), rgba(88,28,135,.30))",
  zumrad: "linear-gradient(120deg, rgba(16,185,129,.38), rgba(6,78,59,.30))",
  shafaq: "linear-gradient(120deg, rgba(251,146,60,.40), rgba(225,29,72,.30))",
};

export const frameStyle = (frame?: string | null): CSSProperties => (frame && FRAMES[frame] ? { boxShadow: FRAMES[frame] } : {});
export const backgroundStyle = (bg?: string | null): CSSProperties => (bg && BACKGROUNDS[bg] ? { backgroundImage: BACKGROUNDS[bg] } : {});

/** Do'kondagi tanlov namunasi */
export function OptionSample({ item, option }: { item: string; option: string }) {
  if (item === "emoji_badge") return <span className="text-lg leading-none">{option}</span>;
  return (
    <span className="flex items-center gap-2 capitalize">
      <span className={cn("inline-block h-4 w-4", item === "profile_frame" ? "rounded-full bg-slate-500" : "rounded")}
        style={item === "profile_frame" ? frameStyle(option) : backgroundStyle(option)} />
      {option}
    </span>
  );
}
