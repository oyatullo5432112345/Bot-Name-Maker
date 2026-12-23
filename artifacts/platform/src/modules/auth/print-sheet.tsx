// Faqat chop etishda ko'rinadigan varaq. <body> ning bevosita ichida turadi: sahifa qobig'i
// (menyu, aylanadigan maydon) ichida qolsa, uzun ro'yxat birinchi betdan keyin kesilib ketadi.

import type { ReactNode } from "react";
import { createPortal } from "react-dom";

export function PrintSheet({ children }: { children: ReactNode }) {
  return createPortal(
    <div id="print-sheet" className="hidden print:block bg-white text-black">
      <style>{`
        @page { size: A4; margin: 10mm; }
        @media print {
          html, body { height: auto !important; overflow: visible !important; background: #fff !important; }
          body > *:not(#print-sheet) { display: none !important; }
          #print-sheet tr { break-inside: avoid; }
          #print-sheet * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      `}</style>
      {children}
    </div>,
    document.body,
  );
}
