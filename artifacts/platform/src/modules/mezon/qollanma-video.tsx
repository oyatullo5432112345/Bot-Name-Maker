// O'quvchiga: baho va qoldirgan darslarni qanday ko'rish videosi, sizniki chiqmasa qo'llab-quvvatlashga yo'l
import { MessageCircle, Play } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { API_BASE } from "@/lib/face";

export function QollanmaVideo() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type="button" className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-4 font-bold text-[#12306f] transition hover:bg-white/90"><Play className="h-4 w-4 fill-current" />Qanday ko'raman?</button>
      </DialogTrigger>
      <DialogContent className="flex max-h-[94dvh] max-w-sm flex-col gap-3 p-4">
        <DialogHeader className="pr-6 text-left">
          <DialogTitle>Baholarni qanday ko'raman?</DialogTitle>
          <DialogDescription>Video, 44 soniya</DialogDescription>
        </DialogHeader>
        <video src={`${API_BASE}/announcements/tayyor/fayl/qoldirgan`} controls autoPlay playsInline className="mx-auto aspect-[9/16] min-h-0 max-w-full flex-1 rounded-xl bg-black" />
        <Button asChild variant="outline" className="h-auto min-h-11 whitespace-normal"><Link href="/chat"><MessageCircle className="mr-2 h-4 w-4 shrink-0" />Sizniki chiqmasa, bizga yozing</Link></Button>
      </DialogContent>
    </Dialog>
  );
}
