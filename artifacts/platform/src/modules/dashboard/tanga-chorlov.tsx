// O'quvchi bosh sahifasidagi "Tanga ishlang, Pro oling" kartasi. Guruhga yuboriladigan rasm (bot/video/taklif-tanga.jpg) bilan bir xil uslubda.
import { useQuery } from "@tanstack/react-query";
import { Link } from "wouter";
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { api } from "@/lib/face";
import { ProYol, type ProReja } from "@/modules/games/pro-yol";
import { ReklamaKarta } from "@/modules/reklama/reklama-korish";

export function TangaChorlov() {
  const { data } = useQuery<{ total: number; pro_rejalar?: ProReja[] }>({ queryKey: ["tanga-my"], queryFn: () => api("/tanga/my") });
  const reja = data?.pro_rejalar?.[0];
  return (
    <section className="grow basis-full overflow-hidden rounded-2xl bg-[radial-gradient(22rem_16rem_at_82%_20%,#2b62e0,transparent),linear-gradient(#0f2a6e,#0a1b4a)] p-2.5 text-white shadow-lg shadow-blue-950/20 md:flex md:items-stretch md:gap-2.5">
      <Link href="/tanga" className="block min-w-0 rounded-xl px-1.5 pb-3 pt-1 transition active:scale-[.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:flex-1 md:pb-1">
        <span className="flex items-center justify-between gap-2">
          <span className="text-[1.65rem] font-black leading-[1.08] tracking-tight md:text-3xl">
            <span className="block">Tanga ishlang,</span>
            <span className="block bg-[linear-gradient(180deg,#fff0b0,#f7b928_60%,#e6950f)] bg-clip-text pb-0.5 text-transparent">Pro oling</span>
          </span>
          <img src={bolimRasmi("tanga")} alt="" width={112} height={112} className="-my-1 h-24 w-24 shrink-0 object-contain drop-shadow-[0_8px_10px_rgba(0,0,0,.45)] min-[380px]:h-28 min-[380px]:w-28" />
        </span>
        <span className="mt-1 block min-h-9">{data && reja && <ProYol jami={data.total} reja={reja} />}</span>
      </Link>
      <ReklamaKarta className="bg-white/10 md:w-[42%] md:shrink-0" izohRangi="text-blue-100" />
    </section>
  );
}
