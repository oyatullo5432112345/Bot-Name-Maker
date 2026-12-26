// Adsgram SDK: https://docs.adsgram.ai/publisher/reward-interstitial-integration. Faqat Telegram ichida ishlaydi.
interface Natija { done: boolean; description?: string; state?: string; error?: boolean }
interface Boshqargich { show: () => Promise<Natija>; destroy: () => void }
interface Adsgram { init: (o: { blockId: string; debug?: boolean; debugConsole?: boolean; debugBannerType?: string }) => Boshqargich }

const SDK = "https://sad.adsgram.ai/js/sad.min.js";
let yuk: Promise<Adsgram> | null = null;
function yukla(): Promise<Adsgram> {
  const w = window as unknown as { Adsgram?: Adsgram };
  yuk ??= new Promise<Adsgram>((hal, xato) => {
    const s = document.createElement("script");
    s.src = SDK; s.async = true;
    s.onload = () => (w.Adsgram ? hal(w.Adsgram) : xato(new Error("Adsgram")));
    s.onerror = () => { s.remove(); xato(new Error("Adsgram")); };
    document.head.appendChild(s);
  }).catch((e: unknown) => { yuk = null; throw e; });
  return yuk;
}

/** "korildi": oxirigacha ko'rildi, "yopildi": o'zi yopdi, "yoq": reklama topilmadi yoki ochilmadi */
export async function reklamaKorsat(blok: string, sinov = false): Promise<"korildi" | "yopildi" | "yoq"> {
  try {
    const A = await yukla();
    return (await A.init({ blockId: blok, ...(sinov ? { debug: true, debugConsole: false, debugBannerType: "RewardedVideo" } : {}) }).show()).done ? "korildi" : "yopildi";
  } catch (e) {
    const n = e as Partial<Natija>;
    return n.error === false && n.state !== "load" ? "yopildi" : "yoq";
  }
}
