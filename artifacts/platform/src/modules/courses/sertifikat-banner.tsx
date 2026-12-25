// Bosh sahifadagi ixcham chorlov: kurs modullari va sertifikatlar. Hamma modul tugagach ko'rinmaydi.
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { Yolak } from "@/modules/dashboard/yolak";
import { useModullar } from "./modullar-royxat";

export function SertifikatBanner() {
  const { data } = useModullar();
  if (!data) return null;
  const olingan = data.modullar.filter((m) => m.tugadi).length;
  if (olingan === data.modullar.length) return null;
  return (
    <Yolak href="/kurs" rang="siyoh" nom="Sertifikat oling"
      izoh={olingan ? `${data.modullar.length} moduldan ${olingan} tasi tugadi` : `${data.modullar.length} ta modul, har biri 10 daqiqa`}
      rasm={<img src={bolimRasmi("sertifikat")} alt="" className="h-full w-full object-contain" />} />
  );
}
