export const readDataUrl = (file: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error("o'qilmadi")); r.readAsDataURL(file); });

/** Telefon surati bir necha MB bo'ladi: muqova uchun 400px kifoya. Kitob nisbatidan (2:3) keng bo'lsa, o'rtasi qirqib olinadi */
export async function shrinkCover(file: File): Promise<string> {
  const img = new Image();
  img.src = await readDataUrl(file);
  await img.decode();
  const w = Math.min(img.naturalWidth, img.naturalHeight * 0.8), scale = Math.min(1, 400 / w);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(img.naturalHeight * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, (img.naturalWidth - w) / 2, 0, w, img.naturalHeight, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.82);
}
