// Intellektual o'yinlar — o'yinlarning yagona sahifasi. Aql va tanga o'yinlari hammaga, jamoa o'yinlari o'qituvchi va rahbariyatga.
import type { ReactNode } from "react";
import { Link } from "wouter";
import { ChevronRight, Gift, Trophy } from "lucide-react";
import { useAuth } from "@/lib/use-auth";
import { GAMES, LEVELS } from "@/modules/brain/games";
import { loadProgress, summary } from "@/modules/brain/progress";
import { rasm } from "./rasm";

const STAFF_ROLES = ["admin", "director", "zam_direktor", "zavuch", "teacher", "sinf_rahbari", "boshlangich_oqituvchi"];

function Section({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <section>
      <h2 className="text-lg font-extrabold tracking-tight">{title}</h2>
      <p className="mb-3 text-sm text-muted-foreground">{note}</p>
      <div className="grid gap-3 sm:grid-cols-2">{children}</div>
    </section>
  );
}

function GameCard({ href, title, desc, art, foot }: { href: string; title: string; desc: string; art: string; foot?: ReactNode }) {
  return (
    <Link href={href} className="flex min-h-28 items-stretch overflow-hidden rounded-2xl border bg-card transition active:scale-[0.98] hover:border-primary/50">
      <img src={art.includes("/") ? art : rasm(art)} alt="" loading="lazy" className="min-h-32 w-28 shrink-0 self-stretch bg-[#12183a] object-cover" />
      <div className="flex min-w-0 flex-1 items-center gap-2 p-3.5">
        <div className="min-w-0 flex-1">
          <h3 className="font-bold leading-tight">{title}</h3>
          <p className="mt-1 text-sm leading-snug text-muted-foreground">{desc}</p>
          {foot}
        </div>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
      </div>
    </Link>
  );
}

function QuickLink({ href, icon, label }: { href: string; icon: ReactNode; label: string }) {
  return (
    <Link href={href} className="flex min-h-12 items-center justify-center gap-2 rounded-xl border bg-card text-sm font-bold transition active:scale-95 hover:border-primary/50">
      {icon} {label}
    </Link>
  );
}

export default function BrainGamesPage() {
  const { user } = useAuth();
  const saved = loadProgress(user?.login ?? "");
  const isStaff = !!user && STAFF_ROLES.includes(user.role);

  return (
    <div className="mx-auto max-w-3xl space-y-7 pb-8">
      <header>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">Intellektual o'yinlar</h1>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <QuickLink href="/reyting" icon={<Trophy className="h-5 w-5 text-amber-500" />} label="Reyting" />
          <QuickLink href="/reyting?tab=sovgalar" icon={<Gift className="h-5 w-5 text-sky-500" />} label="Sovg'alar" />
        </div>
      </header>

      <Section title="Aql o'yinlari" note="Bepul, tangasiz. Har o'yinda 10 daraja">
        {GAMES.map((g) => {
          const { passed, stars } = summary(saved, g.id);
          return (
            <GameCard key={g.id} href={`/intellektual/${g.id}`} title={g.title} desc={g.desc}
              art={`karta-${g.id}`}
              foot={(
                <div className="mt-2 flex items-center gap-2 text-xs font-bold tabular-nums">
                  <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-secondary"><span className="block h-full rounded-full" style={{ width: `${(passed / LEVELS) * 100}%`, background: g.color }} /></span>
                  <span>{passed}/{LEVELS}</span>
                  <span className="inline-flex items-center gap-0.5"><img src={rasm("yulduz")} alt="" className="h-4 w-4" />{stars}</span>
                </div>
              )} />
          );
        })}
      </Section>

      <Section title="Tanga o'yinlari" note="Yig'gan tangangizni sarflab o'ynaysiz">
        <GameCard href="/oyin" title="Maktab olami" desc="Binolar quring, ular har soatda tanga keltiradi"
          art={`${import.meta.env.BASE_URL}imagine/maktab-olami-bola.webp`} />
        <GameCard href="/oyin/merge" title="Milliy hunar" desc="Bir xil buyumlarni birlashtirib, milliy xazinani to'ldiring"
          art="karta-hunar" />
      </Section>

      {isStaff && (
        <Section title="Jamoa o'yinlari" note="O'qituvchi darsda sinf bilan o'tkazadi">
          <GameCard href="/games/board" title="Zukko jamoalar" desc="2 yoki 3 jamoa savolli kataklarni ochib, ball yig'adi"
            art="karta-jamoa" />
          <GameCard href="/games/wheel" title="Omadli charxpalak" desc="Charxpalak savol yoki o'quvchini tasodifan tanlaydi"
            art="karta-charx" />
        </Section>
      )}
    </div>
  );
}
