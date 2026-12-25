import { csvBlob, faylSaqla } from "@/lib/fayl-saqla";

/** Jadvalni Excel ochadigan CSV fayl qilib saqlaydi */
export function csvSaqla(nom: string, qatorlar: (string | number)[][]) {
  // = + - @ bilan boshlangan matnni Excel formula deb bajarmasligi uchun oldiga ' qo'yiladi
  const katak = (x: string | number) => `"${String(x).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  void faylSaqla(csvBlob(qatorlar.map((q) => q.map(katak).join(",")).join("\n")), nom);
}
