// Sahifa buzilsa butun sayt yopilib qolmaydi: menyu turadi, odam qayta urina oladi. Xato Sentry'ga ketadi.
import { Component, type ReactNode } from "react";
import * as Sentry from "@sentry/react";
import { Home, RotateCcw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { yangiVersiyami } from "@/lib/yangilanish";

const KALIT = "talim_qayta_yuklandi";
/** Yangi versiya chiqqanda eski bo'lak fayllar serverda qolmaydi, ochiq turgan sahifa ularni topolmaydi */
const eskiVersiya = (e: unknown) => /dynamically imported module|importing a module script|module script failed|unable to preload|valid javascript mime/i.test(String((e as Error)?.message ?? e));

/** Bir daqiqada bir martadan ko'p yuklamaydi, aks holda sahifa aylanib qoladi */
function birMartaYukla(): boolean {
  try {
    if (Date.now() - Number(sessionStorage.getItem(KALIT) ?? 0) < 60_000) return false;
    sessionStorage.setItem(KALIT, String(Date.now()));
  } catch { return false; }
  window.location.reload();
  return true;
}

/** Bezak yuklanmasa yoki buzilsa faqat o'zi ko'rinmaydi, sahifa ishlayveradi */
export class BezakHimoyasi extends Component<{ children: ReactNode }, { buzildi: boolean }> {
  override state = { buzildi: false };
  static getDerivedStateFromError() { return { buzildi: true }; }
  override componentDidCatch(xato: unknown) { if (!eskiVersiya(xato)) Sentry.captureException(xato); }
  override render() { return this.state.buzildi ? null : this.props.children; }
}

export class SahifaXatosi extends Component<{ children: ReactNode }, { xato: unknown; yuklanyapti: boolean }> {
  override state = { xato: null as unknown, yuklanyapti: false };
  static getDerivedStateFromError(xato: unknown) { return { xato: xato ?? new Error("Noma'lum xato") }; }
  override componentDidCatch(xato: unknown) {
    if (!eskiVersiya(xato)) { Sentry.captureException(xato); return; }
    // Yangi versiya chiqqan bo'lsa "Yangilash" oynasi ochiladi, sahifa o'zicha qayta yuklanmaydi
    this.setState({ yuklanyapti: true });
    void yangiVersiyami().then((yangi) => {
      if (yangi || birMartaYukla()) return;
      this.setState({ yuklanyapti: false });
      Sentry.captureException(xato);
    });
  }
  override render() {
    if (!this.state.xato) return this.props.children;
    if (this.state.yuklanyapti) return <p className="py-16 text-center text-muted-foreground">Sahifa ochilyapti…</p>;
    return (
      <div role="alert" className="mx-auto mt-6 max-w-md space-y-4 rounded-3xl border bg-card p-6 text-center">
        <TriangleAlert className="mx-auto h-14 w-14 text-amber-500" />
        <h1 className="text-xl font-bold">Bu sahifa ochilmadi</h1>
        <p className="text-muted-foreground">Internetni tekshirib, qayta yuklang. Boshqa bo'limlar ishlayveradi.</p>
        <div className="grid gap-2">
          <Button className="h-12" onClick={() => window.location.reload()}><RotateCcw className="h-4 w-4" /> Qayta yuklash</Button>
          <Button asChild variant="outline" className="h-12"><a href={`${import.meta.env.BASE_URL}dashboard`}><Home className="h-4 w-4" /> Bosh sahifa</a></Button>
        </div>
      </div>
    );
  }
}
