// Platforma muhri: sertifikat ustiga qo'yiladigan alohida SVG bo'lak. Davlat gerbi ishlatilmaydi.
const yulduz = (cx: number, cy: number, r: number): string => {
  const nuqta = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.42 : r;
    return `${(cx + q * Math.cos(a)).toFixed(1)},${(cy + q * Math.sin(a)).toFixed(1)}`;
  });
  return `<polygon points="${nuqta.join(" ")}"/>`;
};

/** Markazi (x, y) da, radiusi 88 li, biroz burilgan yarim shaffof muhr */
export function muhrSVG(x: number, y: number, burchak = -8): string {
  return `<g transform="translate(${x} ${y}) rotate(${burchak})" opacity="0.82" fill="#0b5a4a" stroke="none" font-family="DejaVu Sans,Arial,sans-serif" font-weight="bold">
    <defs><path id="muhr-yoy" d="M0,70 A70,70 0 1 1 0.01,70"/></defs>
    <g fill="none" stroke="#0b5a4a"><circle r="87" stroke-width="3.5"/><circle r="82" stroke-width="1.2"/><circle r="61" stroke-width="1.6"/></g>
    <text font-size="13.4"><textPath href="#muhr-yoy" startOffset="50%" text-anchor="middle" textLength="425" lengthAdjust="spacing">TA'LIM PLATFORMASI • RASMIY MUHR •</textPath></text>
    <!-- Ochiq kitob va yulduz -->
    ${yulduz(0, -37, 16)}
    <g fill="none" stroke="#0b5a4a" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
      <path d="M0,-6 C-8,-15 -22,-17 -33,-15 V4 C-22,2 -8,4 0,12 C8,4 22,2 33,4 V-15 C22,-17 8,-15 0,-6 Z M0,-6 V12"/>
    </g>
    <rect x="-48" y="19" width="96" height="16" rx="2"/>
    <text y="31" text-anchor="middle" font-size="9.6" letter-spacing="0.4" fill="#f2f8f4">TASDIQLANGAN</text>
  </g>`;
}
