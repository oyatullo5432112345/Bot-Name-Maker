// E'lonni kim ko'radi: sayt va bot uchun bir xil qoida

export const ANNOUNCEMENT_MANAGERS = ["admin", "director", "zam_direktor", "zavuch"]; // maktabdagi hamma e'lonni ko'radi

/** "Faqat o'qituvchilar" e'loni sinf rahbari va boshlang'ich o'qituvchiga ham tegishli. */
export const ANNOUNCEMENT_AUDIENCE: Record<string, string[]> = {
  sinf_rahbari: ["sinf_rahbari", "teacher"],
  boshlangich_oqituvchi: ["boshlangich_oqituvchi", "sinf_rahbari", "teacher"],
};
