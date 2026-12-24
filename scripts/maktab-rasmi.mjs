// Maktab rasmini chizadi: imagine/maktab-sahna.svg (bosh va kirish sahifasi) va imagine/bolim/maktablar.svg.
// Ishlatish: node scripts/maktab-rasmi.mjs
import fs from "node:fs";
import path from "node:path";

const OUT = path.resolve(import.meta.dirname, "../artifacts/platform/public/imagine");
const r = (x, y, w, h, fill, rx = 0, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}" ${extra}/>`;
const p = (d, fill, extra = "") => `<path d="${d}" fill="${fill}" ${extra}/>`;
const c = (x, y, R, fill, extra = "") => `<circle cx="${x}" cy="${y}" r="${R}" fill="${fill}" ${extra}/>`;
const grad = (id, a, b, yon = 'x2="0" y2="1"') => `<linearGradient id="${id}" x1="0" y1="0" ${yon}><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

const defs = `<defs>${grad("devor", "#fff6e3", "#efd9b4")}${grad("yon", "#f7e6c8", "#e2c698")}${grad("tom", "#5aa0ff", "#2459d6")}${grad("tomt", "#2f6df0", "#173fa6")}
${grad("oyna", "#ffe9a8", "#ffbf57")}${grad("eshik", "#b9683a", "#84421f")}${grad("maysa", "#6fd07c", "#2f9e57")}${grad("okean", "#59b8ff", "#1d66d8")}${grad("qalam", "#ffc53d", "#f08c1a", 'x2="1" y2="0"')}
${grad("oltin", "#ffe08a", "#e9a21f")}${grad("qalpoq", "#3a4fa8", "#1c2a6b")}</defs>`;

const deraza = (x, y, w = 24, h = 32) => r(x - 3, y - 3, w + 6, h + 6, "#fff", 4) + r(x, y, w, h, "url(#oyna)", 2)
  + r(x + w / 2 - 1.2, y, 2.4, h, "#fff") + r(x, y + h * .42, w, 2.4, "#fff") + r(x - 5, y + h + 2, w + 10, 4, "#cfae7c", 2);

/** Uch qavatli o'rta bino, ikki yonida ikki qavatli qanotlar */
function maktab() {
  let s = "";
  for (const x of [92, 408]) { // qanotlar
    s += r(x, 222, 140, 166, "url(#yon)", 3) + r(x, 374, 140, 14, "#b98a55", 2) + r(x, 300, 140, 5, "#dcbd8b");
    s += r(x - 8, 206, 156, 20, "url(#tom)", 5) + r(x - 8, 220, 156, 6, "#173fa6", 2);
    for (const y of [244, 322]) for (const i of [0, 1, 2]) s += deraza(x + 17 + i * 41, y);
  }
  s += r(222, 140, 196, 248, "url(#devor)", 3) + r(222, 140, 9, 248, "#fff", 0, 'opacity=".7"') + r(409, 140, 9, 248, "#d9bb88", 0, 'opacity=".7"');
  s += r(222, 374, 196, 14, "#b98a55", 2) + r(222, 212, 196, 5, "#e0c394") + r(222, 284, 196, 5, "#e0c394");
  for (const x of [246, 308, 370]) s += deraza(x, 164) + deraza(x, 230, 24, 32);
  // Tom: uchburchak peshtoq, ichida soat
  s += p("M320 48 436 142H204z", "url(#tom)", 'stroke="#2459d6" stroke-width="8" stroke-linejoin="round"') + p("M320 68 404 136H236z", "url(#devor)") + r(200, 134, 240, 13, "url(#tomt)", 5);
  s += c(320, 108, 23, "url(#oltin)") + c(320, 108, 18.5, "#fff");
  for (let i = 0; i < 12; i++) s += `<path d="M320 92.500v${i % 3 ? 2.2 : 4}" stroke="#1c2a6b" stroke-width="1.800" transform="rotate(${i * 30} 320 108)"/>`;
  s += `<path d="M320 108 311.500 102M320 108V96" stroke="#1c2a6b" stroke-width="2.800" stroke-linecap="round"/>` + c(320, 108, 2.2, "#e5484d");
  // Bayroq
  s += r(318, -4, 4, 54, "#dfe7f5", 2) + c(320, -5, 4, "url(#oltin)");
  s += [["#1e9fe0", 0], ["#fff", 11], ["#23a455", 22]].map(([rang, y]) => p(`M322 ${y}q14-6 28 0t28 0v11q-14 6-28 0t-28 0z`, rang)).join("") + p("M322 10.500q14-6 28 0t28 0M322 21.500q14-6 28 0t28 0", "none", 'stroke="#e5484d" stroke-width="1.500"');
  // Kirish: lavha, ustunlar, qo'sh eshik, zina
  s += r(246, 288, 148, 22, "#2459d6", 5) + `<text x="320" y="304.500" text-anchor="middle" font-family="Rubik,Inter,Arial,sans-serif" font-weight="800" font-size="16" letter-spacing="3" fill="#fff">MAKTAB</text>`;
  s += r(284, 316, 72, 68, "#fff", 4) + r(289, 321, 30, 63, "url(#eshik)", 2) + r(321, 321, 30, 63, "url(#eshik)", 2);
  s += r(294, 327, 20, 24, "#ffd98a", 2) + r(326, 327, 20, 24, "#ffd98a", 2) + c(315, 358, 2.4, "#ffe08a") + c(325, 358, 2.4, "#ffe08a");
  for (const x of [254, 374]) s += r(x, 312, 12, 72, "#fff", 3) + r(x - 3, 310, 18, 6, "#e8d3ae", 2) + r(x - 3, 378, 18, 8, "#e8d3ae", 2);
  s += r(258, 384, 124, 8, "#f3e6cd", 2) + r(248, 391, 144, 8, "#e3d0ac", 2) + r(238, 398, 164, 8, "#d1b98d", 2);
  return s;
}

const daraxt = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${r(-5, -34, 10, 36, "#8a5a35", 3)}${c(-16, -48, 21, "#2f9e57")}${c(17, -46, 20, "#2a8f4e")}${c(0, -68, 25, "#46b868")}${c(-7, -75, 9, "#7fdc92", 'opacity=".6"')}</g>`;

const globus = `<g transform="translate(78 372)">${p("M-30 60h60q-4-12-22-13v-12h-16v12q-18 1-22 13z", "url(#oltin)")}<path d="M22-50A52 52 0 1 1-34 36" fill="none" stroke="#e9a21f" stroke-width="6" stroke-linecap="round" transform="translate(4 0)"/>${c(0, -6, 42, "url(#okean)")}
${p("M-34-30q12-18 30-17l4 11-12 6 3 12-15 9-14-5zM6-20l18-9q12 8 16 20l-9 14-13-3-8 9-9-13zM-22 12l16-3 10 14-9 11q-15-5-17-22z", "#62cf74")}${p("M-29-29A38 38 0 0 1-4-43", "none", 'stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".55"')}</g>`;

const qalam = `<g transform="translate(46 340) rotate(-14)">${r(-11, -112, 22, 14, "#ff8fa3", 6)}${r(-11, -102, 22, 11, "#c9d3e6")}${r(-11, -91, 22, 132, "url(#qalam)")}${r(-3.500, -91, 7, 132, "#ffd978", 0, 'opacity=".7"')}${p("M-11 41h22L0 70z", "#f8ddb0")}${p("M-4 59.500h8L0 70z", "#22305f")}</g>`;

const kitoblar = `<g transform="translate(560 432)">${[["#e5484d", "#b52f35", 0, 62], ["#ffb224", "#d98a0b", -19, 56], ["#7c5cff", "#5a3bdb", -38, 50]].map(([a, b, y, w]) => r(-w, y - 18, w * 2, 18, a, 5) + r(-w + 10, y - 14.500, w * 2 - 10, 11, "#fff8e8", 2) + r(-w, y - 4, w * 2, 4, b, 2)).join("")}
<g transform="translate(0 -62)">${p("M-28-12v18q28 14 56 0v-18z", "#1c2a6b")}${p("M0-38 58-15 0 8-58-15z", "url(#qalpoq)")}${p("M0-15 40-9v26", "none", 'stroke="#ffd15c" stroke-width="3" stroke-linejoin="round"')}${p("M35 16h10l3 15H32z", "url(#oltin)")}${c(0, -16, 4, "#ffd15c")}</g></g>`;

const ochiqKitob = `<g transform="translate(320 450)">${p("M0 18Q-50-6-112 8l-8 14q66-14 120 8 54-22 120-8l-8-14Q50-6 0 18z", "#2459d6")}${p("M0 12Q-46-20-106-8v18Q-46 0 0 22 46 0 106 10V-8Q46-20 0 12z", "#fffaf0")}${p("M0 12v10", "none", 'stroke="#d9c7a3" stroke-width="2"')}
${p("M-88-3q36-4 66 8M-86 4q34-3 62 7M88-3q-36-4-66 8M86 4q-34-3-62 7", "none", 'stroke="#a9b7d6" stroke-width="2.500" stroke-linecap="round"')}</g>`;

const yulduz = (x, y, k) => p("M0-10 2.900-3.100 10-2.600 4.500 2 6.300 9.200 0 5.300-6.300 9.200-4.500 2-10-2.600-2.900-3.100z", "#ffd978", `transform="translate(${x} ${y}) scale(${k})"`);
const svg = (box, ichi) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${defs}${ichi}</svg>\n`.replace(/(\.\d*?[1-9])0+(?=\D)/g, "$1").replace(/ \/>/g, "/>");

fs.writeFileSync(path.join(OUT, "maktab-sahna.svg"), svg("0 -14 640 494",
  yulduz(58, 122, 1) + yulduz(140, 64, .7) + yulduz(510, 58, 1.1) + yulduz(596, 150, .8) + yulduz(566, 246, .55)
  + `<ellipse cx="320" cy="424" rx="306" ry="50" fill="#08133f" opacity=".28"/><ellipse cx="320" cy="410" rx="300" ry="50" fill="#237a43"/><ellipse cx="320" cy="402" rx="300" ry="48" fill="url(#maysa)"/>`
  + p("M262 404h116l44 44H218z", "#efdcb6") + maktab() + daraxt(76, 392, .95) + daraxt(566, 392, .9) + qalam + globus + kitoblar + ochiqKitob));

fs.writeFileSync(path.join(OUT, "bolim/maktablar.svg"), svg("62 -36 516 516",
  `<ellipse cx="320" cy="410" rx="252" ry="44" fill="#237a43"/><ellipse cx="320" cy="402" rx="252" ry="42" fill="url(#maysa)"/>` + p("M262 404h116l30 38H232z", "#efdcb6") + maktab()));
