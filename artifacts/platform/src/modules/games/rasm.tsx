// O'yinlardagi 3D rasmlar. Hammasi scripts/blender dagi fayllar bilan chizilgan, public/imagine/oyin ichida turadi.
import type { CSSProperties } from "react";

export const rasm = (nom: string) => `${import.meta.env.BASE_URL}imagine/oyin/${nom}.webp`;

/** Tosh yoki yog'och tugma foni: burchaklari cho'zilmaydi, shuning uchun har qanday o'lchamga mos */
export const tosh = (nom: "yogoch" | "oqtosh" | "kokt", chet = 14): CSSProperties =>
  ({ borderStyle: "solid", borderWidth: 0, borderImage: `url(${rasm(nom)}) 40 fill / ${chet}px stretch` });

export function Stars({ n, big }: { n: number; big?: boolean }) {
  return (
    <span className={`inline-flex justify-center ${big ? "gap-2" : "gap-0.5"}`} aria-label={`${n} yulduz`}>
      {[1, 2, 3].map((k) => (
        <img key={k} src={rasm("yulduz")} alt="" style={big ? { animationDelay: `${k * 160}ms` } : undefined}
          className={`${big ? "h-16 w-16" : "h-4 w-4"} ${k <= n ? (big ? "yulduz-tush" : "") : "opacity-25 grayscale"}`} />
      ))}
    </span>
  );
}
