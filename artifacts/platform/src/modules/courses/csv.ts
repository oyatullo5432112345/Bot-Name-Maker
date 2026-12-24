/** Jadvalni Excel ochadigan CSV fayl qilib saqlaydi */
export function csvSaqla(nom: string, qatorlar: (string | number)[][]) {
  // = + - @ bilan boshlangan matnni Excel formula deb bajarmasligi uchun oldiga ' qo'yiladi
  const katak = (x: string | number) => `"${String(x).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
  const url = URL.createObjectURL(new Blob(["\uFEFF" + qatorlar.map((q) => q.map(katak).join(",")).join("\n")], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
