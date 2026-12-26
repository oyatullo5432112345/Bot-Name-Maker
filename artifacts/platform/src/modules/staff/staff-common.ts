export const COMMON_SUBJECTS = [
  "Matematika", "Ona tili", "Adabiyot", "Ingliz tili", "Rus tili",
  "Fizika", "Kimyo", "Biologiya", "Geografiya", "Tarix",
  "Informatika", "Chizmachilik", "Jismoniy tarbiya", "Musiqa",
  "Texnologiya", "Astronomiya", "Mehnat", "Tarbiya soati",
];

export const ROLE_LABELS: Record<string, string> = {
  admin: "Admin",
  director: "Direktor",
  mudir: "Obidov Boburjon",
  zam_direktor: "MMTB",
  zavuch: "O'quv ishlari mudiri",
  sinf_rahbari: "Sinf rahbari",
  teacher: "Fan o'qituvchisi",
  boshlangich_oqituvchi: "Boshlang'ich sinf o'qituvchisi",
  kutubxonachi: "Kutubxonachi",
};

export const TEACHING_ROLES = ["teacher", "sinf_rahbari", "boshlangich_oqituvchi"];
/** Parolni "Ro'yxatdan o'tish"da o'zi yaratadigan lavozimlar (serverda: SELF_SIGNUP_ROLES) */
export const SELF_SIGNUP_ROLES = [...TEACHING_ROLES, "kutubxonachi", "director", "zam_direktor", "zavuch"];
