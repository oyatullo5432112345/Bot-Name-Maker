// Kutubxonachi va rahbariyat oynalari: maktablar kesimi, kim nima o'qigan, kelgan xabarlar
import { Bosh, Pending, QATOR, Shell, StatusChip, localTime, useLoad } from "./library-shared";

interface OvSchool { maktab_id: number; maktab_nom: string; book_count: number; nusxa: number; borrow_count: number; passed_count: number; classes: { class_name: string; total: number; passed: number }[] }
export function OverviewDialog({ onClose }: { onClose: () => void }) {
  const { data, error } = useLoad<{ schools: OvSchool[]; is_admin: boolean }>("/elib/overview");
  return (
    <Shell title="Maktablar kesimi" onClose={onClose} wide>
      {!data ? <Pending error={error} /> : data.schools.length === 0 ? <Bosh>Hali kitob yoki o'qish yo'q.</Bosh> : (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Har sinfda: testdan o'tilgan kitoblar / olingan kitoblar.</p>
          {data.schools.map((s) => (
            <section key={s.maktab_id} className="space-y-2">
              <h3 className="font-bold">{s.maktab_nom}</h3>
              <p className="text-sm text-muted-foreground"><span>{`${s.book_count} nomda ${s.nusxa} ta qog'oz kitob`}</span>, <span>{`${s.passed_count} marta testdan o'tilgan`}</span></p>
              {s.classes.length === 0 ? <p className="text-sm text-muted-foreground">Hali hech kim o'qimagan</p> : (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {s.classes.map((c) => (
                    <div key={c.class_name} className={`${QATOR} flex items-center justify-between gap-2 text-sm`}>
                      <span className="font-semibold">{c.class_name}</span>
                      <span className="tabular-nums"><b className="text-primary">{c.passed}</b> / {c.total}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      )}
    </Shell>
  );
}

interface MgRow { student_login: string; student_name: string; class_name: string; title: string; author: string; borrowed_at: string; returned_at: string | null; quiz_passed: boolean; quiz_score: number; question_count: number; oqilgan: number | null; sahifalar: number | null; soniya: number | null }
export function ReadersDialog({ onClose }: { onClose: () => void }) {
  const { data: rows, error } = useLoad<MgRow[]>("/elib/history");
  const m = new Map<string, { name: string; cls: string; items: MgRow[] }>();
  for (const r of rows ?? []) {
    const g = m.get(r.student_login) ?? { name: r.student_name || "O'quvchi", cls: r.class_name, items: [] };
    g.items.push(r); m.set(r.student_login, g);
  }
  const groups = [...m.entries()].sort(([, a], [, b]) => b.items.length - a.items.length);
  return (
    <Shell title="Kim nima o'qigan" onClose={onClose} wide>
      {!rows ? <Pending error={error} /> : groups.length === 0 ? <Bosh>Hali hech kim kitob olmagan.</Bosh> : (
        <div className="space-y-4">
          {groups.map(([login, g]) => (
            <section key={login} className="space-y-1.5">
              <h3 className="break-words font-bold leading-snug">{g.name}</h3>
              <p className="text-sm text-muted-foreground">{g.cls}, {g.items.filter((x) => x.quiz_passed).length} ta o'qigan</p>
              {g.items.map((r, i) => (
                <div key={i} className={`${QATOR} flex flex-wrap items-center justify-between gap-x-3 gap-y-1`}>
                  <span className="min-w-0 break-words text-sm font-medium">{r.title}</span><StatusChip h={r} />
                </div>
              ))}
            </section>
          ))}
        </div>
      )}
    </Shell>
  );
}

interface LibraryMessage { id: string; from_name: string; class_name: string; body: string; created_at: string }
export function InboxDialog({ onClose }: { onClose: () => void }) {
  const { data: rows, error } = useLoad<LibraryMessage[]>("/elib/messages");
  return (
    <Shell title="O'quvchilar xabarlari" onClose={onClose}>
      {!rows ? <Pending error={error} /> : rows.length === 0 ? <Bosh>Xabar yo'q.</Bosh> : (
        <div className="space-y-2">
          {rows.map((x) => (
            <div key={x.id} className={QATOR}>
              <p className="break-words text-sm font-bold">{x.from_name || "O'quvchi"}{x.class_name && <span className="font-normal text-muted-foreground">, {x.class_name}</span>}</p>
              <p className="mt-1 whitespace-pre-wrap break-words text-sm">{x.body}</p>
              <p className="mt-1 text-xs text-muted-foreground">{localTime(x.created_at)}</p>
            </div>
          ))}
        </div>
      )}
    </Shell>
  );
}
