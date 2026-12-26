// Ro'yxatdan o'tishda telefon raqami. Telegram ichida bitta tugma bilan Telegramdagi raqamni qo'yish mumkin;
// boshqa raqam yozilsa, ikkalasi ham saqlanadi.
import { useEffect, useState } from "react";
import { Phone, Send } from "lucide-react";
import { getTelegramWebApp } from "@/lib/telegram-webapp";

export interface TelefonQiymati { matn: string; /** Telegram imzolagan javob, server tekshiradi */ tgKontakt?: string; tgRaqam?: string }
export const BOSH_TELEFON: TelefonQiymati = { matn: "" };

const raqamlar = (s: string) => s.replace(/\D/g, "");
/** 901234567 → "90 123 45 67". Chet el raqami "+7..." ko'rinishida qoladi */
function bezak(s: string): string {
  if (s.trim().startsWith("+") && !raqamlar(s).startsWith("998")) return `+${raqamlar(s).slice(0, 15)}`;
  const d = (raqamlar(s).startsWith("998") ? raqamlar(s).slice(3) : raqamlar(s)).slice(0, 9);
  return [d.slice(0, 2), d.slice(2, 5), d.slice(5, 7), d.slice(7)].filter(Boolean).join(" ");
}
export const toliqTelefon = (s: string): boolean => (s.startsWith("+") ? raqamlar(s).length >= 11 : raqamlar(s).length === 9);

export function TelefonMaydoni({ value, onChange }: { value: TelefonQiymati; onChange: (v: TelefonQiymati) => void }) {
  const [sora, setSora] = useState<null | (() => void)>(null);
  useEffect(() => {
    let bor = true;
    void getTelegramWebApp().then((wa) => {
      if (!bor || !wa?.requestContact) return;
      setSora(() => () => {
        try {
          wa.requestContact!((berdi, j) => {
            const tel = j?.responseUnsafe?.contact?.phone_number;
            if (berdi && tel && j?.response) onChange({ matn: bezak(`+${raqamlar(tel)}`), tgKontakt: j.response, tgRaqam: raqamlar(tel) });
          });
        } catch { /* eski Telegram: raqam qo'lda yoziladi */ }
      });
    });
    return () => { bor = false; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const chet = value.matn.startsWith("+"), ikkita = value.tgRaqam && toliqTelefon(value.matn) && raqamlar(value.matn).slice(-9) !== value.tgRaqam.slice(-9);

  return (
    <div>
      <label className="block">
        <span className="mb-1.5 flex items-center gap-1.5 text-sm text-white/80"><Phone className="h-3.5 w-3.5" /> Telefon raqamingiz</span>
        <span className="flex h-14 items-center rounded-xl border border-white/30 bg-[#0a1122] px-4 text-lg font-semibold text-white focus-within:ring-2 focus-within:ring-inset focus-within:ring-cyan-300">
          {!chet && <span className="mr-2 text-white/70">+998</span>}
          <input type="tel" inputMode="tel" autoComplete="tel" name="telefon" value={value.matn} placeholder="90 123 45 67" aria-label="Telefon raqamingiz"
            onChange={(e) => onChange({ ...value, matn: bezak(e.target.value) })} className="h-full min-w-0 flex-1 bg-transparent tabular-nums outline-none placeholder:text-white/35" />
        </span>
      </label>
      {sora && !value.tgKontakt && (
        <button type="button" onClick={sora} className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/25 text-sm font-semibold"><Send className="h-4 w-4 text-sky-300" /> Telegram raqamimni qo‘yish</button>
      )}
      {ikkita && <p className="mt-2 text-sm text-emerald-200">Ikkala raqam ham saqlanadi: Telegramdagi va shu yozganingiz.</p>}
    </div>
  );
}
