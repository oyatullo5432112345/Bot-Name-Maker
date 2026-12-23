// Joriy tokendan "ko'rilayotgan maktab" (_viewMaktab) ni o'qiydi — har doim haqiqiy holat.
export function currentViewMaktab(): string {
  try {
    const t = localStorage.getItem("talim_auth_token");
    if (!t) return "";
    let b = t.split(".")[0]!.replace(/-/g, "+").replace(/_/g, "/");
    while (b.length % 4) b += "=";
    const json = JSON.parse(decodeURIComponent(escape(atob(b)))) as { _viewMaktab?: unknown };
    return typeof json._viewMaktab === "number" ? String(json._viewMaktab) : "";
  } catch { return ""; }
}
