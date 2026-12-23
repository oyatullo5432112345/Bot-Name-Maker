// Kutubxonachi va rahbariyat oynalari: maktablar kesimi, kim nima o'qigan, kelgan xabarlar
import { GOLD, Pending, Shell, localTime, statusChip, useLoad } from "./library-shared";

interface OvSchool { maktab_id: number; maktab_nom: string; book_count: number; borrow_count: number; passed_count: number; classes: { class_name: string; total: number; passed: number }[] }
export function OverviewDialog({ onClose }: { onClose: () => void }) {
  const { data: data, error } = useLoad<{ schools: OvSchool[]; is_admin: boolean }>("/elib/overview");
  return (
    <Shell title="Umumiy ko'rinish" onClose={onClose} wide>
      {!data ? <Pending error={error} />
        : data.schools.length === 0 ? <p style={{ textAlign: "center", color: "rgba(243,238,226,0.6)" }}>Hali kitob yoki o'qish yo'q.</p>
        : <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            {data.schools.map((s) => (
              <div key={s.maktab_id} style={{ borderRadius: 14, padding: 12, background: "rgba(0,0,0,0.22)", border: "1px solid rgba(255,255,255,0.07)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
                  <div style={{ fontSize: 15, fontWeight: 800 }}>🏫 {s.maktab_nom}</div>
                  <div style={{ fontSize: 12, color: "rgba(243,238,226,0.6)" }}>📚 {s.book_count} kitob · ✓ {s.passed_count} o'qilgan</div>
                </div>
                {s.classes.length === 0 ? <div style={{ fontSize: 12, color: "rgba(243,238,226,0.45)" }}>Hali hech kim o'qimagan</div>
                  : <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))", gap: 6 }}>
                      {s.classes.map((c, ci) => (
                        <div key={ci} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 10px", borderRadius: 8, background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.05)" }}>
                          <span style={{ fontSize: 12.5, fontWeight: 600 }}>{c.class_name}</span>
                          <span style={{ fontSize: 12, color: GOLD, fontWeight: 700 }}>{c.passed}<span style={{ color: "rgba(243,238,226,0.4)", fontWeight: 400 }}>/{c.total}</span></span>
                        </div>
                      ))}
                    </div>}
              </div>
            ))}
            <p style={{ fontSize: 11.5, color: "rgba(243,238,226,0.45)", margin: 0 }}>Har sinfda: testdan o'tgan (o'qilgan) / jami olingan kitoblar.</p>
          </div>}
    </Shell>
  );
}

interface MgRow { student_login: string; student_name: string; class_name: string; title: string; author: string; borrowed_at: string; returned_at: string | null; quiz_passed: boolean; quiz_score: number; question_count: number }
export function ReadersDialog({ onClose }: { onClose: () => void }) {
  const { data: rows, error } = useLoad<MgRow[]>("/elib/history");
  const groups = (() => {
    if (!rows) return null;
    const m = new Map<string, { name: string; cls: string; items: MgRow[] }>();
    for (const r of rows) {
      const g = m.get(r.student_login) ?? { name: r.student_name || "O'quvchi", cls: r.class_name, items: [] };
      g.items.push(r); m.set(r.student_login, g);
    }
    return Array.from(m.values()).sort((a, b) => b.items.length - a.items.length);
  })();
  return (
    <Shell title="O'quvchilar o'qigan kitoblar" onClose={onClose} wide>
      {!groups ? <Pending error={error} />
        : groups.length === 0 ? <p style={{ textAlign: "center", color: "rgba(243,238,226,0.6)" }}>Hali hech kim kitob olmagan.</p>
        : <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            {groups.map((g, gi) => (
              <div key={gi}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 5 }}>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{g.name} <span style={{ fontWeight: 400, fontSize: 12, color: "rgba(243,238,226,0.5)" }}>· {g.cls}</span></div>
                  <span style={{ fontSize: 11.5, color: GOLD }}>{g.items.filter((x) => x.quiz_passed).length} ta o'qigan</span>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  {g.items.map((r, ri) => { const s = statusChip(r); return (
                    <div key={ri} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, padding: "6px 10px", borderRadius: 8, background: "rgba(0,0,0,0.2)", border: "1px solid rgba(255,255,255,0.05)" }}>
                      <span style={{ fontSize: 12.5, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{r.title}</span>
                      <span style={{ fontSize: 11, color: s.color, fontWeight: 600, flexShrink: 0 }}>{s.text}</span>
                    </div>
                  ); })}
                </div>
              </div>
            ))}
          </div>}
    </Shell>
  );
}

interface LibraryMessage { id: string; from_name: string; class_name: string; body: string; created_at: string }
export function InboxDialog({ onClose }: { onClose: () => void }) {
  const { data: rows, error } = useLoad<LibraryMessage[]>("/elib/messages");
  return (
    <Shell title="O'quvchilar xabarlari" onClose={onClose}>
      {!rows ? <Pending error={error} />
        : rows.length === 0 ? <p style={{ textAlign: "center", color: "rgba(243,238,226,0.6)" }}>Xabar yo'q.</p>
        : <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {rows.map((m) => (
              <div key={m.id} style={{ padding: "10px 12px", borderRadius: 10, background: "rgba(0,0,0,0.22)", border: "1px solid rgba(255,255,255,0.06)" }}>
                <div style={{ fontSize: 12.5, fontWeight: 700 }}>{m.from_name || "O'quvchi"} <span style={{ fontWeight: 400, color: "rgba(243,238,226,0.5)" }}>· {m.class_name}</span></div>
                <div style={{ fontSize: 13, marginTop: 3, color: "rgba(243,238,226,0.85)" }}>{m.body}</div>
                <div style={{ fontSize: 10.5, color: "rgba(243,238,226,0.4)", marginTop: 4 }}>{localTime(m.created_at)}</div>
              </div>
            ))}
          </div>}
    </Shell>
  );
}
