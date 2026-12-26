// Tangadan Pro gacha qancha qolgani: bosh sahifada va "Tangalarim" da bir xil ko'rinadi
export interface ProReja { kun: number; tanga: number }

export function ProYol({ jami, reja }: { jami: number; reja: ProReja }) {
  const qoldi = Math.max(0, reja.tanga - jami);
  return (
    <div>
      <p className="flex items-baseline justify-between gap-3 text-sm">
        <span className="font-semibold">{qoldi ? `${reja.kun} kun Pro uchun yana ${qoldi} tanga` : `${reja.kun} kun Pro olishingiz mumkin`}</span>
        <span className="shrink-0 font-bold tabular-nums text-amber-300">{Math.min(jami, reja.tanga)}/{reja.tanga}</span>
      </p>
      <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-white/15">
        <div className="h-full rounded-full bg-[linear-gradient(90deg,#fde68a,#f59e0b)]" style={{ width: `${Math.min(100, Math.max(2, (jami / reja.tanga) * 100))}%` }} />
      </div>
    </div>
  );
}
