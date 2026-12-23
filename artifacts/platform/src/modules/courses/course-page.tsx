import { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import { BookOpen, Award, BarChart3, CheckCircle2, Download, PlayCircle, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { API_BASE, api, authHeaders } from "@/lib/face";
import { toCyrillic } from "@/lib/translit";
import { useAuth } from "@/lib/use-auth";

const YOZUV_KEY = "talim_kurs_yozuv";
type Yozuv = "lat" | "cyr";

interface Modul { id: string; tartib: number; sarlavha: string; matn: string }
interface Urinish { raqam: number; ball: number | null; jami: number; otdi: boolean | null; sana: string }
interface Holat {
  rol: string;
  kurs_nomi: string;
  modullar: Modul[];
  urinishlar: Urinish[];
  eng_yuqori: number;
  qolgan_urinish: number;
  ochiq_urinish_id: string | null;
  otdi: boolean;
  sertifikat: { kod: string; berilgan: string } | null;
  o_tish_bali: number;
  savollar_soni: number;
  max_urinish: number;
}
interface Savol { id: string; matn: string; variantlar: string[] }
interface Natija {
  ball: number;
  jami: number;
  otdi: boolean;
  o_tish_bali: number;
  qolgan_urinish: number;
  natijalar: { matn: string; tanlangan: string | null; togri: string; togri_mi: boolean }[];
}

export default function KursPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const testBoshi = useRef<HTMLDivElement>(null);
  const [videoBor, setVideoBor] = useState(false);
  const [holat, setHolat] = useState<Holat | null>(null);
  const [yuklanmoqda, setYuklanmoqda] = useState(true);
  const [yozuv, setYozuv] = useState<Yozuv>(() => {
    try {
      return localStorage.getItem(YOZUV_KEY) === "cyr" ? "cyr" : "lat";
    } catch {
      return "lat";
    }
  });
  const [test, setTest] = useState<{ urinish_id: string; savollar: Savol[] } | null>(null);
  const [javoblar, setJavoblar] = useState<Record<string, string>>({});
  const [natija, setNatija] = useState<Natija | null>(null);
  const [band, setBand] = useState(false);

  const tr = (s: string) => (yozuv === "cyr" ? toCyrillic(s) : s);

  const yozuvniAlmashtirish = () => {
    const yangi: Yozuv = yozuv === "lat" ? "cyr" : "lat";
    setYozuv(yangi);
    try {
      localStorage.setItem(YOZUV_KEY, yangi);
    } catch {
      /* saqlab bo'lmasa ham ishlayveradi */
    }
  };

  const xatolik = (matn: string) =>
    toast({ variant: "destructive", title: "Xatolik", description: matn });

  const yukla = async () => {
    setYuklanmoqda(true);
    try {
      setHolat(await api<Holat>("/kurs/holat"));
    } catch {
      xatolik("Kurs ma'lumotini yuklab bo'lmadi");
    } finally {
      setYuklanmoqda(false);
    }
  };

  useEffect(() => {
    void yukla();
    api<Record<string, string>>("/settings/role-videos").then((v) => setVideoBor(Object.values(v).some(Boolean))).catch(() => {});
  }, []);

  useEffect(() => {
    if (test || natija) testBoshi.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [test, natija]);

  const testniBoshlash = async () => {
    setBand(true);
    try {
      setTest(await api("/kurs/test/boshlash", { method: "POST" }));
      setJavoblar({});
      setNatija(null);
    } catch (e) {
      xatolik(e instanceof Error ? e.message : "Xatolik");
    } finally {
      setBand(false);
    }
  };

  const testniTopshirish = async () => {
    if (!test) return;
    setBand(true);
    try {
      setNatija(await api<Natija>("/kurs/test/topshirish", {
        method: "POST",
        body: JSON.stringify({ urinish_id: test.urinish_id, javoblar }),
      }));
      setTest(null);
      await yukla();
    } catch (e) {
      xatolik(e instanceof Error ? e.message : "Xatolik");
    } finally {
      setBand(false);
    }
  };

  const sertifikatYuklash = async () => {
    try {
      const res = await fetch(`${API_BASE}/kurs/sertifikat`, { headers: authHeaders() });
      if (!res.ok) throw new Error("sertifikat");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "kurs-sertifikat.png";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch {
      xatolik("Sertifikatni yuklab bo'lmadi");
    }
  };

  if (yuklanmoqda && !holat) {
    return <div className="p-6 text-sm text-muted-foreground">Yuklanmoqda…</div>;
  }
  if (!holat) {
    return <div className="p-6 text-sm">Kurs ma'lumoti topilmadi.</div>;
  }

  const javobSoni = Object.keys(javoblar).length;
  const boshlashMumkin = !holat.otdi && (holat.ochiq_urinish_id !== null || holat.qolgan_urinish > 0);

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-6 w-6 text-primary" />
          <h1 className="text-xl font-bold">{tr(holat.kurs_nomi)}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          {videoBor && (
            <Button asChild variant="outline" size="sm">
              <Link href="/qollanmalar"><PlayCircle className="mr-2 h-4 w-4" />Videolar</Link>
            </Button>
          )}
          {["admin", "director", "zam_direktor", "zavuch"].includes(user?.role ?? "") && (
            <Button asChild variant="outline" size="sm">
              <Link href="/kurs/hisobot"><BarChart3 className="mr-2 h-4 w-4" />Kim tugatgan?</Link>
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={yozuvniAlmashtirish}>
            {yozuv === "lat" ? "Кирилл" : "Lotin"}
          </Button>
        </div>
      </div>

      {/* Modullar */}
      <div className="space-y-3">
        {holat.modullar.map((m) => (
          <Card key={m.id}>
            <CardContent className="p-4">
              <h3 className="mb-1 font-semibold">
                {m.tartib}. {tr(m.sarlavha)}
              </h3>
              <p className="text-sm leading-relaxed text-muted-foreground">{tr(m.matn)}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Holat */}
      <Card>
        <CardContent className="space-y-3 p-4">
          {holat.otdi && holat.sertifikat ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-green-600">
                <Award className="h-5 w-5" />
                <span className="font-medium">Tabriklaymiz! Kursni muvaffaqiyatli tugatdingiz.</span>
              </div>
              <Button size="sm" onClick={sertifikatYuklash}>
                <Download className="mr-2 h-4 w-4" />
                Sertifikat yuklab olish
              </Button>
            </div>
          ) : (
            <p className="text-sm">
              Eng yuqori natija: <b>{holat.eng_yuqori}</b> / {holat.savollar_soni} (o'tish balli:{" "}
              {holat.o_tish_bali}). Qolgan urinish: <b>{holat.qolgan_urinish}</b> / {holat.max_urinish}.
            </p>
          )}

          {!test && !natija && boshlashMumkin && (
            <Button onClick={testniBoshlash} disabled={band}>
              {holat.ochiq_urinish_id ? "Testni davom ettirish" : "Testni boshlash"}
            </Button>
          )}
          {!holat.otdi && !test && !natija && !boshlashMumkin && (
            <p className="text-sm text-red-600">Urinishlar tugagan. Maktab rahbariyati testni qaytadan ochib bera oladi.</p>
          )}
        </CardContent>
      </Card>

      <div ref={testBoshi} className="scroll-mt-20" />

      {/* Test */}
      {test && (
        <Card>
          <CardContent className="space-y-5 p-4">
            <h2 className="font-semibold">
              Test: {test.savollar.length} ta savol. Javoblarni belgilang va topshiring.
            </h2>
            {test.savollar.map((s, idx) => (
              <div key={s.id} className="space-y-2">
                <p className="font-medium">
                  {idx + 1}. {tr(s.matn)}
                </p>
                <div className="space-y-1">
                  {s.variantlar.map((v) => (
                    <label
                      key={v}
                      className="flex cursor-pointer items-start gap-2 rounded-md border p-2 text-sm hover:bg-muted/50"
                    >
                      <input
                        type="radio"
                        name={s.id}
                        value={v}
                        checked={javoblar[s.id] === v}
                        onChange={() => setJavoblar((prev) => ({ ...prev, [s.id]: v }))}
                        className="mt-1"
                      />
                      <span>{tr(v)}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm text-muted-foreground">
                Belgilangan: {javobSoni} / {test.savollar.length}
              </span>
              <Button onClick={testniTopshirish} disabled={band || javobSoni < test.savollar.length}>
                Topshirish
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Natija */}
      {natija && (
        <Card>
          <CardContent className="space-y-4 p-4">
            <div className="flex items-center gap-2">
              {natija.otdi ? (
                <CheckCircle2 className="h-6 w-6 text-green-600" />
              ) : (
                <XCircle className="h-6 w-6 text-red-600" />
              )}
              <h2 className="text-lg font-semibold">
                Natija: {natija.ball} / {natija.jami}
                {natija.otdi ? " — o'tdingiz" : ` — o'tish uchun kamida ${natija.o_tish_bali} ta kerak`}
              </h2>
            </div>
            <div className="space-y-2">
              {natija.natijalar.map((n, idx) => (
                <div key={idx} className="rounded-md border p-2 text-sm">
                  <p className="font-medium">
                    {idx + 1}. {tr(n.matn)}
                  </p>
                  <p className={n.togri_mi ? "text-green-600" : "text-red-600"}>
                    Sizning javob: {n.tanlangan ? tr(n.tanlangan) : "—"}
                  </p>
                  {!n.togri_mi && <p className="text-green-700">To'g'ri javob: {tr(n.togri)}</p>}
                </div>
              ))}
            </div>
            {!natija.otdi && natija.qolgan_urinish > 0 && (
              <Button onClick={testniBoshlash} disabled={band}>
                Qayta urinish ({natija.qolgan_urinish} marta qoldi)
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {/* Urinishlar tarixi */}
      {holat.urinishlar.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <h2 className="mb-2 font-semibold">Urinishlar</h2>
            <ul className="space-y-1 text-sm">
              {holat.urinishlar.map((u) => (
                <li key={u.raqam} className="flex justify-between">
                  <span>{u.raqam}-urinish</span>
                  <span>
                    {u.ball} / {u.jami} {u.otdi ? "✅" : "❌"}
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
