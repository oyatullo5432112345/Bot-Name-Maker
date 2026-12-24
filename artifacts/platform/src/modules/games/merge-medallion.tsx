// Milliy hunar buyumlarining nishoni: ikat naqshi, daraja oshgani sari boyib boradi
const GOLD = "#E8B04B";

// Zanjir ranglari — har hunarga o'z kolorit
const CHAIN_UI: Record<string, { c1: string; c2: string; ink: string }> = {
  atlas: { c1: "#B9322B", c2: "#E8B04B", ink: "#2A0E0C" },     // anor → oltin (atlas)
  doppi: { c1: "#273B8E", c2: "#1EA896", ink: "#081F1C" },     // indigo → feruza (do'ppi)
  dasturxan: { c1: "#C0792E", c2: "#F2D06B", ink: "#2A1A08" }, // non/terakota → oltin (dasturxan)
  cholgu: { c1: "#6B3FA0", c2: "#1EA896", ink: "#140A24" },    // binafsha → feruza (cholg'u)
};
export const chainUi = (chain: string) => CHAIN_UI[chain] ?? { c1: "#5A5A7A", c2: "#9A9ABA", ink: "#15151F" };

// Ikat medalyoni — tier oshgani sari bezak boyib boradi (ip → usta)
export function Medallion({ chain, tier, top }: { chain: string; tier: number; top: boolean }) {
  const ui = chainUi(chain);
  const rings = Math.min(tier + 1, 5);
  return (
    <svg viewBox="0 0 48 48" width="100%" height="100%" style={{ display: "block" }}>
      <defs>
        <linearGradient id={`g-${chain}-${tier}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={ui.c1} />
          <stop offset="1" stopColor={ui.c2} />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="10" fill={`url(#g-${chain}-${tier})`} />
      <rect x="2" y="2" width="44" height="44" rx="10" fill="none" stroke={top ? GOLD : "rgba(255,255,255,0.18)"} strokeWidth={top ? 2 : 1} />
      {Array.from({ length: rings }, (_, i) => {
        const s = 20 - i * 3.6;
        return <rect key={i} x={24 - s} y={24 - s} width={s * 2} height={s * 2} rx="2"
          transform="rotate(45 24 24)" fill="none"
          stroke={i === rings - 1 ? GOLD : "rgba(243,238,226,0.55)"} strokeWidth={i === rings - 1 ? 1.6 : 0.9} />;
      })}
      <circle cx="24" cy="24" r="2.4" fill={GOLD} />
    </svg>
  );
}
