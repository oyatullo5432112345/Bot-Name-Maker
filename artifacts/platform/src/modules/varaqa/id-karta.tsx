// O'quvchining chop etiladigan ID kartasi (old va orqa tomoni)
import { Printer } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { PrintSheet } from "@/modules/auth/print-sheet";

/** O'quv yili 1-sentabrda almashadi */
const yil = new Date().getFullYear() - (new Date().getMonth() < 8 ? 1 : 0);
const ACADEMIC_YEAR = `${yil}–${yil + 1} o'quv yili`;

function getInitials(name: string) {
  return name
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");
}

function IdCardFront({
  full_name,
  class_name,
  id,
  school,
  rasm,
}: {
  full_name: string;
  class_name: string;
  id: string;
  school: string;
  rasm?: string;
}) {
  const initials = getInitials(full_name);

  return (
    <div
      className="id-card-front"
      style={{
        width: 340,
        height: 214,
        borderRadius: 14,
        overflow: "hidden",
        background: "linear-gradient(135deg, #1e3a8a 0%, #1d4ed8 50%, #2563eb 100%)",
        boxShadow: "0 8px 32px rgba(30,58,138,0.35)",
        display: "flex",
        flexDirection: "column",
        position: "relative",
        fontFamily: "'Inter', sans-serif",
      }}
    >
      {/* Decorative circles */}
      <div style={{
        position: "absolute", width: 140, height: 140, borderRadius: "50%",
        background: "rgba(255,255,255,0.06)", top: -40, right: -30,
      }} />
      <div style={{
        position: "absolute", width: 80, height: 80, borderRadius: "50%",
        background: "rgba(255,255,255,0.06)", bottom: 20, left: -20,
      }} />

      {/* Header */}
      <div style={{
        padding: "12px 16px 8px",
        borderBottom: "1px solid rgba(255,255,255,0.15)",
        display: "flex",
        alignItems: "center",
        gap: 10,
        zIndex: 1,
      }}>
        <div style={{
          width: 32, height: 32, borderRadius: 8,
          background: "rgba(255,255,255,0.2)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 16, fontWeight: 900, color: "white",
          border: "1px solid rgba(255,255,255,0.3)",
        }}>T</div>
        <div>
          <div style={{ color: "white", fontWeight: 700, fontSize: 12, lineHeight: 1.2 }}>
            {school}
          </div>
          <div style={{ color: "rgba(255,255,255,0.7)", fontSize: 9, lineHeight: 1.3 }}>
            O'QUVCHI GUVOHNOMASI · {ACADEMIC_YEAR}
          </div>
        </div>
      </div>

      {/* Body */}
      <div style={{
        flex: 1, display: "flex", alignItems: "center",
        gap: 14, padding: "10px 16px", zIndex: 1,
      }}>
        {/* Avatar */}
        <div style={{
          width: 70, height: 70, borderRadius: 12,
          background: "rgba(255,255,255,0.2)",
          border: "2px solid rgba(255,255,255,0.4)",
          display: "flex", alignItems: "center", justifyContent: "center",
          flexShrink: 0,
        }}>
          {rasm ? <img src={rasm} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 10 }} /> : <span style={{ color: "white", fontSize: 22, fontWeight: 800 }}>{initials}</span>}
        </div>

        {/* Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            color: "white", fontWeight: 800, fontSize: 15,
            lineHeight: 1.3, marginBottom: 6,
            whiteSpace: "normal", wordBreak: "break-word",
          }}>
            {full_name}
          </div>
          <div style={{
            display: "inline-flex", alignItems: "center",
            background: "rgba(255,255,255,0.2)",
            border: "1px solid rgba(255,255,255,0.3)",
            borderRadius: 6, padding: "2px 8px",
            marginBottom: 6,
          }}>
            <span style={{ color: "white", fontSize: 11, fontWeight: 700 }}>
              {class_name} sinf
            </span>
          </div>
          <div style={{ color: "rgba(255,255,255,0.5)", fontSize: 9, marginTop: 2 }}>
            ID: {id}
          </div>
        </div>
      </div>

      {/* Footer strip */}
      <div style={{
        height: 6,
        background: "linear-gradient(90deg, #fbbf24, #f59e0b, #fbbf24)",
        zIndex: 1,
      }} />
    </div>
  );
}

function IdCardBack({
  full_name,
  class_name,
  school,
  tuman,
}: {
  full_name: string;
  class_name: string;
  school: string;
  tuman: string;
}) {
  const qrValue = `Talim Platform\nO'quvchi: ${full_name}\nSinf: ${class_name}`;

  return (
    <div
      className="id-card-back"
      style={{
        width: 340,
        height: 214,
        borderRadius: 14,
        overflow: "hidden",
        background: "#f8faff",
        border: "2px solid #e0e7ff",
        boxShadow: "0 8px 32px rgba(30,58,138,0.12)",
        display: "flex",
        alignItems: "center",
        padding: "0 20px",
        gap: 20,
        fontFamily: "'Inter', sans-serif",
        position: "relative",
      }}
    >
      {/* Top blue strip */}
      <div style={{
        position: "absolute", top: 0, left: 0, right: 0,
        height: 6,
        background: "linear-gradient(90deg, #1e3a8a, #2563eb)",
      }} />
      <div style={{
        position: "absolute", bottom: 0, left: 0, right: 0,
        height: 6,
        background: "linear-gradient(90deg, #fbbf24, #f59e0b)",
      }} />

      {/* QR code */}
      <div style={{
        padding: 8, background: "white",
        borderRadius: 10, border: "1px solid #e0e7ff",
        boxShadow: "0 2px 8px rgba(30,58,138,0.08)",
        flexShrink: 0,
      }}>
        <QRCodeSVG value={qrValue} size={100} level="M" />
      </div>

      {/* Right info */}
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 800, fontSize: 13, color: "#1e3a8a", marginBottom: 8 }}>
          {school}
        </div>
        <div style={{ fontSize: 10, color: "#64748b", lineHeight: 1.8, whiteSpace: "pre-line" }}>
          {`Farg'ona viloyati, ${tuman.replace(/ tumani$/, "")} tumani`}
        </div>
        <div style={{ marginTop: 10, fontSize: 9, color: "#94a3b8" }}>
          Ushbu guvohnoma faqat o'quvchining maktab
          ichidagi shaxsini tasdiqlovchi hujjat hisoblanadi.
        </div>
        <div style={{
          marginTop: 8, fontSize: 9, color: "#1e3a8a",
          fontWeight: 600, letterSpacing: "0.05em",
        }}>
          {ACADEMIC_YEAR}
        </div>
      </div>
    </div>
  );
}

export function IdKarta({ full_name, class_name, id, maktab, tuman, rasm }: { full_name: string; class_name: string; id: string; maktab: string; tuman: string; rasm?: string }) {
  const karta = (
    <>
      <IdCardFront full_name={full_name} class_name={class_name} id={id} school={maktab} rasm={rasm} />
      <IdCardBack full_name={full_name} class_name={class_name} school={maktab} tuman={tuman} />
    </>
  );
  return (
    <>
      <div className="flex flex-col items-center gap-5 max-[390px]:[zoom:0.85]">{karta}</div>
      <Button variant="outline" onClick={() => window.print()} className="mt-4 h-11 w-full"><Printer className="h-5 w-5" /> Chop etish</Button>
      <PrintSheet><div className="flex flex-col items-center gap-6">{karta}</div></PrintSheet>
    </>
  );
}
