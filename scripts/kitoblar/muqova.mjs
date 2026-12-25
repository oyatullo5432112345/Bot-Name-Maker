// Muqova: har kitobga o'z surati va qolipi. Qoliplar: toliq, mehrob, tepa, yorliq, oq (kitoblar.json, "muqova").
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const nuqta = (cx, cy, r, b) => [+(cx + r * Math.cos(b)).toFixed(1), +(cy + r * Math.sin(b)).toFixed(1)];

/** Ko'p qirrali yulduz: tashqi va ichki radius navbat bilan */
export function yulduz(cx, cy, R, r, n, bur = 0) {
  return "M" + Array.from({ length: n * 2 }, (_, i) => nuqta(cx, cy, i % 2 ? r : R, bur + (Math.PI * i) / n).join(" ")).join("L") + "Z";
}

function satrla(matn, eng) {
  const s = [];
  for (const w of matn.split(/\s+/)) { if (s.length && (s[s.length - 1] + " " + w).length <= eng) s[s.length - 1] += " " + w; else s.push(w); }
  return s;
}

/** Bob tepasidagi girih tasma: uzun chiziq va o'rtada yulduz */
export function tasma(rang) {
  const o = [0, 1, 2].map((i) => [-1, 1].map((t) => `<path d="${yulduz(150 + t * (34 + i * 17), 20, 7 - i * 1.6, 3 - i * 0.6, 8)}"/>`).join("")).join("");
  return `<svg class="tasma" viewBox="0 0 300 40"><g fill="none" stroke="${rang}" stroke-width="1"><path d="M8 20H76M224 20H292"/><path d="${yulduz(150, 20, 18, 10, 8)}${yulduz(150, 20, 18, 10, 8, Math.PI / 8)}"/><circle cx="150" cy="20" r="6"/>${o}</g><circle cx="150" cy="20" r="2.4" fill="${rang}"/><circle cx="6" cy="20" r="2" fill="${rang}"/><circle cx="294" cy="20" r="2" fill="${rang}"/></svg>`;
}

/** Markazlangan yozuv: nom `boyi` balandlikka sig'adi. Qaytadi: svg va pastki chegara */
function yozuv({ matn, y, eni, boyi, eng, rang, vazn = 700, cx = 240 }) {
  const uzun = Math.max(...matn.split(/\s+/).map((w) => w.length));
  let tanlov = null;
  for (let n = uzun; n <= Math.max(matn.length, uzun); n++) {
    const q = matn.split(/(?<=\.) /).flatMap((b) => satrla(b, n)), k = Math.min(eng, eni / (Math.max(...q.map((x) => x.length)) * 0.56), boyi / (q.length * 1.14));
    if (!tanlov || k > tanlov.k + 0.5 || (vazn === 400 && k > tanlov.k - 0.5 && q.length < tanlov.q.length)) tanlov = { q, k };
  }
  const { q, k } = tanlov, h = q.length * k * 1.14, bosh = y + (boyi - h) / 2 + k * 0.86;
  return `<g font-family="Literata, serif" text-anchor="middle" font-weight="${vazn}" font-size="${k.toFixed(1)}" fill="${rang}">${q.map((s, i) => `<text x="${cx}" y="${(bosh + i * k * 1.14).toFixed(1)}">${esc(s)}</text>`).join("")}</g>`;
}

/** k.muqova = { uslub, rang: [asosiy, to'q, urg'u], joy: suratning qaysi qismi, shakl }, rasm: surat (data URL) */
export function muqova(k, uslub, rasm) {
  const { uslub: qolip, rang: [asos, toq, oltin], joy = "xMidYMid", shakl = "" } = k.muqova, id = k.id.slice(-2);
  const surat = (x, y, w, h, q = "") => `<image href="${rasm}" x="${x}" y="${y}" width="${w}" height="${h}" preserveAspectRatio="${joy} slice" ${q}/>`;
  const nom = (y, boyi, q = {}) => yozuv({ matn: k.nom, y, boyi, eni: 410, eng: 54, rang: oltin, ...q });
  const muallif = (y, q = {}) => yozuv({ matn: k.muallif, y, boyi: 54, eni: 400, eng: 23, rang: "#fff", vazn: 400, ...q });
  const ramka = (r = oltin, o = 1) => `<rect x="16" y="16" width="448" height="688" rx="8" fill="none" stroke="${r}" stroke-width="2.4" opacity="${o}"/><rect x="24" y="24" width="432" height="672" rx="4" fill="none" stroke="${r}" stroke-width=".9" opacity="${o * 0.7}"/>`;
  const katak = `<pattern id="g${id}" width="60" height="60" patternUnits="userSpaceOnUse"><path d="${yulduz(30, 30, 29, 16, 8, Math.PI / 8)}M0 0L12 12M60 0L48 12M0 60L12 48M60 60L48 48" fill="none" stroke="${oltin}" stroke-width=".9" opacity=".24"/></pattern>`;
  const nur = `<radialGradient id="f${id}" cx=".5" cy=".4" r=".8"><stop offset="0" stop-color="${asos}"/><stop offset="1" stop-color="${toq}"/></radialGradient>`;
  const fon = `<rect width="480" height="720" fill="url(#f${id})"/><rect width="480" height="720" fill="url(#g${id})"/>`;
  const bezak = (y, r = oltin) => `<g stroke="${r}" stroke-width="1.4" fill="none"><path d="M96 ${y}H204M276 ${y}H384"/><path d="${yulduz(240, y, 17, 9, 8)}${yulduz(240, y, 17, 9, 8, Math.PI / 8)}"/></g><circle cx="240" cy="${y}" r="4" fill="${r}"/><path d="${yulduz(218, y, 5, 2, 4)}${yulduz(262, y, 5, 2, 4)}" fill="${r}"/>`;

  const qoliplar = {
    // Butun muqova surat, pastida yozuv
    toliq: () => `<linearGradient id="s${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${toq}" stop-opacity="0"/><stop offset=".52" stop-color="${toq}" stop-opacity=".9"/><stop offset="1" stop-color="${toq}"/></linearGradient>
      <rect width="480" height="720" fill="${toq}"/>${surat(0, 0, 480, 590)}<rect y="330" width="480" height="261" fill="url(#s${id})"/><rect y="590" width="480" height="130" fill="${toq}"/>${nom(470, 140)}${bezak(630)}${muallif(644, { boyi: 42 })}${ramka(oltin, 0.85)}`,
    // Mehrob ichida surat
    mehrob: () => {
      const y = "M72 486V214C72 150 150 118 240 52C330 118 408 150 408 214V486Z";
      return `${fon}<clipPath id="m${id}"><path d="${y}"/></clipPath><g clip-path="url(#m${id})">${surat(72, 52, 336, 434)}</g><path d="${y}" fill="none" stroke="${oltin}" stroke-width="5"/><path d="M60 498V210C60 142 146 108 240 38C334 108 420 142 420 210V498Z" fill="none" stroke="${oltin}" stroke-width="1.4"/>
        ${[[64, 74], [416, 74]].map(([x, z]) => `<path d="${yulduz(x, z, 24, 12, 8)}${yulduz(x, z, 24, 12, 8, Math.PI / 8)}" fill="none" stroke="${oltin}" stroke-width="1.4"/><circle cx="${x}" cy="${z}" r="5" fill="${oltin}"/>`).join("")}${nom(510, 122)}${muallif(640, { boyi: 44 })}${ramka()}`;
    },
    // Yuqorida surat, pastda rangli maydon
    tepa: () => `${fon}${surat(0, 0, 480, 420)}<rect y="420" width="480" height="26" fill="${toq}"/><path d="M0 420H480M0 446H480" stroke="${oltin}" stroke-width="2.4"/>${Array.from({ length: 17 }, (_, i) => `<path d="${yulduz(i * 30, 433, 10, 4.6, i % 2 ? 4 : 8)}" fill="${oltin}"/>`).join("")}${nom(462, 146)}${muallif(630)}`,
    // Naqsh ustida yorliq
    yorliq: () => {
      const S = {
        oval: ["M240 178C330 206 414 262 414 360C414 458 330 514 240 542C150 514 66 458 66 360C66 262 150 206 240 178Z", "M240 194C324 220 400 272 400 360C400 448 324 500 240 526C156 500 80 448 80 360C80 272 156 220 240 194Z", 268, 120, 402, 280],
        yulduz: [yulduz(240, 360, 214, 172, 8, Math.PI / 8), yulduz(240, 360, 198, 159, 8, Math.PI / 8), 266, 124, 404, 280],
        tasma: ["M0 236H480V484H0Z", "M-4 248H484V472H-4Z", 262, 128, 400, 420],
        varaq: ["M74 190H406V530H74Z", "M86 202H394V518H86Z", 240, 170, 424, 280],
      }[shakl];
      return `${surat(0, 0, 480, 720)}<path d="${S[0]}" fill="${asos}"/><path d="${S[0]}" fill="none" stroke="${oltin}" stroke-width="4"/><path d="${S[1]}" fill="none" stroke="${oltin}" stroke-width="1.2"/>${nom(S[2], S[3], { eni: S[5], eng: 48 })}${muallif(S[4], { eni: S[5] - 20, boyi: 58 })}<rect x="8" y="8" width="464" height="704" rx="6" fill="none" stroke="${oltin}" stroke-width="3"/>`;
    },
    // Och qog'oz ustida surat, yozuvlar to'q rangda
    oq: () => `<rect width="480" height="720" fill="${asos}"/>${surat(30, 196, 420, 400, 'style="mix-blend-mode:multiply"')}<rect x="30" y="30" width="420" height="166" fill="${asos}"/>${nom(48, 128, { rang: toq })}${bezak(196)}${muallif(620, { rang: toq })}${ramka()}`,
  };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 720" preserveAspectRatio="none">${uslub}<defs>${nur}${katak}</defs>${qoliplar[qolip]()}</svg>`;
}
