// Bosh sahifadagi ixcham chorlov: kurs modullari va sertifikat. Hamma modul tugagach shu yerdan sertifikat ochiladi.
import { bolimRasmi } from "@/components/bolim-sarlavha";
import { Yolak } from "@/modules/dashboard/yolak";
import { useModullar } from "./modullar-royxat";

export function SertifikatBanner() {
  const { data } = useModullar();
  if (!data) return null;
  const olingan = data.modullar.filter((m) => m.tugadi).length;
  const tayyor = !!data.sertifikat;
  return (
    <Yolak href={tayyor ? "/kurs?sertifikat=1" : "/kurs"} rang="siyoh" nom={tayyor ? "Sertifikatim" : "Sertifikat oling"}
      izoh={tayyor ? "Ko'rish va yuklab olish" : olingan ? `${data.modullar.length} moduldan ${olingan} tasi tugadi` : `${data.modullar.length} ta modul, har biri 10 daqiqa`}
      rasm={<img src={bolimRasmi("sertifikat")} alt="" className="h-full w-full object-contain" />} />
  );
}
