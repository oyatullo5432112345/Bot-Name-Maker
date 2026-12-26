// Joriy tokenni o'qiydi: har doim haqiqiy holat.
export function token(): { _viewMaktab?: unknown; maktab_id?: unknown; _korish?: unknown; _expiresAt?: unknown; _rol?: unknown; class_name?: unknown } {
  try {
    const t = localStorage.getItem("talim_auth_token");
    if (!t) return {};
    let b = t.split(".")[0]!.replace(/-/g, "+").replace(/_/g, "/");
    while (b.length % 4) b += "=";
    return JSON.parse(decodeURIComponent(escape(atob(b))));
  } catch { return {}; }
}

/** Bosh admin "ko'rayotgan" maktab (_viewMaktab) */
export function currentViewMaktab(): string {
  const v = token()._viewMaktab;
  return typeof v === "number" ? String(v) : "";
}

/** Kirgan odamning maktabi; adminda ko'rilayotgan maktab; ma'lum bo'lmasa null */
export function tokendagiMaktab(): number | null {
  const t = token(), v = t._viewMaktab ?? t.maktab_id;
  return typeof v === "number" ? v : null;
}
