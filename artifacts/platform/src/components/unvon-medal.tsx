// Unvon belgisi: Unvonlar sahifasidagi medalning o'zi. Emoji o'rniga hamma joyda shu ishlatiladi
import { bolimRasmi } from "./bolim-sarlavha";

const rasm = (id: string) => `${import.meta.env.BASE_URL}imagine/unvon/${id}.webp`;

/** alt bo'sh: unvon nomi yonida yoziladi. Nomi yozilmagan joyda `nom` beriladi */
export const UnvonMedal = ({ id, nom = "", className = "h-10 w-10" }: { id: string; nom?: string; className?: string }) =>
  <img src={rasm(id)} alt={nom} title={nom || undefined} width={96} height={96} className={`inline-block shrink-0 object-contain ${className}`} />;

export const TangaSoni = ({ n, className = "" }: { n: number; className?: string }) => (
  <span className={`inline-flex items-center gap-1 text-sm font-bold tabular-nums text-amber-700 dark:text-amber-300 ${className}`}>
    <img src={bolimRasmi("tanga")} alt="tanga" width={18} height={18} className="h-[18px] w-[18px] object-contain" />{n.toLocaleString("ru-RU")}
  </span>
);
