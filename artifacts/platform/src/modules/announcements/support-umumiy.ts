// Qo'llab-quvvatlash sahifalarining umumiy qismlari
export const ROLE_LABELS: Record<string, string> = {
  admin: "Admin", director: "Direktor", zam_direktor: "MMTB",
  zavuch: "O'quv ishlari mudiri", teacher: "O'qituvchi", sinf_rahbari: "Sinf rahbari",
  boshlangich_oqituvchi: "Boshlang'ich o'qituvchi",
  student: "O'quvchi", tuman_rahbari: "Tuman rahbari", guest: "Hisobi ulanmagan (bot)", kutubxonachi: "Kutubxonachi", mudir: "Obidov Boburjon",
};

export function formatTime(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  if (isToday) {
    return d.toLocaleTimeString("uz-UZ", { hour: "2-digit", minute: "2-digit" });
  }
  return d.toLocaleDateString("uz-UZ", { day: "2-digit", month: "2-digit", year: "2-digit" });
}

/** Birinchi kirganda bosiladigan tayyor savollar */
export function tezSavollar(rol: string): string[] {
  if (rol === "student") return ["Bahom ko'rinmayapti", "Davomatim noto'g'ri", "Tanga qanday yig'iladi?", "O'yinlar qachon ochiladi?"];
  if (["director", "zam_direktor", "zavuch"].includes(rol)) return ["Dars jadvalini qanday kiritaman?", "Xodimni qanday qo'shaman?", "Davomatni qanday tuzataman?", "Ota-ona havolasi qayerda?"];
  return ["Bahoni qanday qo'yaman?", "Davomatni qanday tuzataman?", "Ota-ona havolasi qayerda?", "Guruhga botni qanday ulayman?"];
}
