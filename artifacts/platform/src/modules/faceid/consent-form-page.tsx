// Rozilik — qog'oz formada. Sahifa A4 rozilik varag'ini chop etish uchun tayyorlaydi.
// Maktab, sinf, o'quvchi va ota-ona ma'lumotlari qo'lda yoziladi (bo'sh chiziqlar).
import type { ReactNode } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RulesBody } from "@/components/consent-gate";
import { PrintSheet } from "@/modules/auth/print-sheet";

const LINE = "border-b border-black flex-1 min-w-0 h-7";

function Field({ label }: { label: string }) {
  return (
    <div className="flex items-end gap-3 py-2 text-[15px] print:py-0.5">
      <span className="whitespace-nowrap font-semibold">{label}</span>
      <span className={LINE} />
    </div>
  );
}

/** Har bandga alohida "ha" yoki "yo'q": biriga rozi bo'lib, boshqasini rad etish mumkin */
function Band({ nom, children }: { nom: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:gap-4 print:flex-row print:gap-4 border-t border-black/30 pt-2">
      <div className="min-w-0 flex-1"><p className="font-semibold">{nom}</p><p>{children}</p></div>
      <div className="flex shrink-0 gap-3 pt-0.5 font-semibold">
        {["Ha", "Yo'q"].map((j) => <span key={j} className="flex items-center gap-1.5"><span aria-hidden className="inline-block h-4 w-4 border-2 border-black" /><span>{j}</span></span>)}
      </div>
    </div>
  );
}

/** Varaqning o'zi: ekranda ham, A4 bitta betda ham shu */
function Varaq() {
  return (
    <div className="space-y-5 print:space-y-3">
      <div className="text-center space-y-1">
        <div className="text-sm font-bold">TOSHLOQ TUMANI MAKTABGACHA VA MAKTAB TA'LIMI BO'LIMI</div>
        <div className="text-lg font-extrabold">ROZILIK VARAG'I</div>
        <div className="text-xs">(Face ID davomat, eMaktab baholari va platforma qoidalari)</div>
      </div>

      <div className="space-y-1">
        <Field label="Maktab:" />
        <Field label="Sinf:" />
        <Field label="O'quvchining F.I.Sh.:" />
        <Field label="Ota-onaning (vakilning) F.I.Sh.:" />
        <Field label="Telefon:" />
      </div>

      <div className="text-sm space-y-3 pt-2">
        <p>Men yuqoridagi o'quvchining ota-onasi (qonuniy vakili)man, platforma qoidalari bilan tanishdim va quyidagilarga javobimni belgiladim:</p>
        <Band nom="1. Face ID davomat">O'quvchining yuz ma'lumoti olinishiga roziman. Yuz ma'lumotidan faqat davomat uchun foydalaniladi, rasm saqlanmaydi, faqat raqamli iz saqlanadi.</Band>
        <Band nom="2. eMaktab baholari">O'quvchining ismi, sinfi, fanlari va baholari eMaktab'dan "Ta'lim" platformasiga olinishiga roziman. Ularni faqat o'quvchi, ota-onasi, o'qituvchilari va maktab rahbariyati ko'radi. eMaktab'ga hech narsa yozilmaydi.</Band>
        <p>Platforma ma'lumotlari O'zbekistondan tashqaridagi serverda saqlanishidan xabardorman. Roziligimni istalgan vaqtda maktab rahbariyatiga yozma murojaat qilib bekor qilishim mumkin.</p>
      </div>

      <div className="space-y-1 pt-2">
        <div className="text-sm font-semibold">Platforma qoidalari:</div>
        <div className="text-xs [&_*]:text-black print:columns-2 print:gap-6 print:[&_*]:text-[11px] print:[&_*]:leading-snug print:[&>div>div]:break-inside-avoid">
          <RulesBody />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-8 pt-8 text-sm print:pt-2">
        <div>
          <div className="border-b border-black h-8" />
          <div className="pt-1">Ota-ona (vakil) imzosi</div>
        </div>
        <div>
          <div className="border-b border-black h-8" />
          <div className="pt-1">O'quvchi imzosi</div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-8 pt-6 text-sm print:pt-1">
        <div>
          <div className="border-b border-black h-8" />
          <div className="pt-1">Sana: "____" ____________ 20___ y.</div>
        </div>
        <div>
          <div className="border-b border-black h-8" />
          <div className="pt-1">Maktab rahbari imzosi va muhri</div>
        </div>
      </div>
    </div>
  );
}

export default function RozilikPage() {
  return (
    <div className="space-y-5 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Rozilik va qoidalar</h1>
          <p className="text-sm text-muted-foreground mt-1">Rozilik varag'i A4 qog'ozda chop etiladi va qo'lda to'ldiriladi.</p>
        </div>
        <Button onClick={() => window.print()}>
          <Printer className="w-4 h-4 mr-2" />
          A4 varaqni chop etish
        </Button>
      </div>

      <div id="rozilik-forma" className="rounded-xl border bg-white p-5 text-black sm:p-8"><Varaq /></div>
      <PrintSheet><Varaq /></PrintSheet>
    </div>
  );
}
