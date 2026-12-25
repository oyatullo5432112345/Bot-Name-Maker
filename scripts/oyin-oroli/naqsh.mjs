// Olam uchun naqshlar: koshin, do'ppi, adras, sudoku. node naqsh.mjs <papka>
import { createRequire } from "module"; const { chromium } = createRequire(import.meta.url)("playwright");
const D = process.argv[2];
const star = (x, y, r, k, f) => `<path fill="${f}" d="M${Array.from({ length: 16 }, (_, i) => { const a = i * Math.PI / 8, q = i % 2 ? r * k : r; return `${x + q * Math.cos(a)} ${y + q * Math.sin(a)}`; }).join("L")}Z"/>`;
const koshin = (() => { let s = `<rect width="256" height="256" fill="#0d6f86"/>`;
  for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256], [128, 128]]) s += star(x, y, 92, .62, "#f0ead8") + star(x, y, 82, .62, "#123a86") + star(x, y, 52, .7, "#19a5b5") + star(x, y, 30, .6, "#f0ead8") + `<circle cx="${x}" cy="${y}" r="9" fill="#d79a2b"/>`;
  for (const [x, y] of [[128, 0], [0, 128], [256, 128], [128, 256]]) s += star(x, y, 40, .5, "#f0ead8") + star(x, y, 30, .5, "#d79a2b") + `<circle cx="${x}" cy="${y}" r="8" fill="#123a86"/>`; return s; })();
const hoshiya = (() => { let s = `<rect width="256" height="64" fill="#123a86"/><rect y="4" width="256" height="4" fill="#e9dfc4"/><rect y="56" width="256" height="4" fill="#e9dfc4"/>`;
  for (let i = 0; i <= 4; i++) s += star(i * 64, 32, 20, .55, "#e9dfc4") + star(i * 64, 32, 13, .55, "#19a5b5") + `<path d="M${i * 64 + 22} 32l10-10 10 10-10 10z" fill="#d79a2b"/>`; return s; })();
const gisht = (() => { let s = `<rect width="256" height="256" fill="#b98d5c"/>`; const c = ["#d9b27c", "#cfa56d", "#e0bc89", "#c99c63", "#d4ac77"]; let k = 0;
  for (let r = 0; r < 8; r++) for (let i = -1; i < 4; i++) s += `<rect x="${i * 64 + (r % 2 ? 32 : 0) + 1.5}" y="${r * 32 + 1.5}" width="61" height="29" rx="2" fill="${c[(k += 3) % 5]}"/>`; return s; })();
const tosh = (() => { let s = `<rect width="256" height="256" fill="#a58f6e"/>`; const c = ["#d8c6a4", "#cdb992", "#e2d3b4", "#c6b088", "#d3bf9b"]; let k = 1;
  for (let r = 0; r < 4; r++) for (let i = -1; i < 4; i++) s += `<rect x="${i * 64 + (r % 2 ? 32 : 0) + 2}" y="${r * 64 + 2}" width="60" height="60" rx="7" fill="${c[(k += 7) % 5]}"/>`; return s; })();
const adras = (() => { let s = `<rect width="256" height="256" fill="#f3e6c8"/>`; const c = ["#b3202c", "#e0a321", "#1d5fa8", "#157a5b"];
  for (let i = 0; i < 4; i++) { const x = i * 64 + 32; for (const [w, f] of [[30, c[i]], [20, "#f3e6c8"], [12, c[(i + 1) % 4]]]) s += `<path fill="${f}" d="M${x} ${128 - w * 4}L${x + w} 128L${x} ${128 + w * 4}L${x - w} 128Z"/>`; } return s; })();
const doppi = (() => { let s = `<rect width="256" height="256" fill="#12161f"/>`; for (let i = 0; i < 4; i++) { const x = i * 64 + 32; s += `<path fill="none" stroke="#f4f1e6" stroke-width="7" d="M${x} 215C${x - 40} 170 ${x + 20} 120 ${x} 80C${x - 8} 105 ${x - 34} 130 ${x - 20} 175"/><circle cx="${x}" cy="60" r="7" fill="#f4f1e6"/><rect y="232" x="${x - 32}" width="64" height="8" fill="#f4f1e6"/>`; } return s; })();
const tom = (() => { let s = `<rect width="256" height="256" fill="#7d2f1f"/>`; const c = ["#b8492f", "#a9402a", "#c25538", "#b04630"]; let k = 0;
  for (let r = 7; r >= 0; r--) for (let i = -1; i < 9; i++) s += `<path fill="${c[(k += 3) % 4]}" d="M${i * 32 + (r % 2 ? 16 : 0) + 1} ${r * 32 - 8}h30v30a15 12 0 0 1-30 0z"/>`; return s; })();
const sud = [[1, 2, 3, 4], [3, 4, 1, 2], [2, 1, 4, 3], [4, 3, 2, 1]], bosh = "0 3 6 9 10 13".split(" ").map(Number);
const sudoku = `<rect width="512" height="512" fill="#0b2a63"/>` + sud.flatMap((r, i) => r.map((n, j) => { const x = j * 122 + 14 + (j > 1 ? 10 : 0), y = i * 122 + 14 + (i > 1 ? 10 : 0), b = !bosh.includes(i * 4 + j); return `<rect x="${x}" y="${y}" width="112" height="112" rx="14" fill="${b ? "#f4ecd8" : "#19a5b5"}"/>` + (b ? `<text x="${x + 56}" y="${y + 86}" font-size="84" font-weight="900" text-anchor="middle" fill="#123a86" font-family="Inter">${n}</text>` : ""); })).join("");
const br = await chromium.launch(), p = await br.newPage();
for (const [n, w, h, s, k] of [["koshin", 256, 256, koshin, 3], ["hoshiya", 256, 64, hoshiya, 3], ["gisht", 256, 256, gisht, 2], ["tosh", 256, 256, tosh, 2], ["adras", 256, 256, adras, 2], ["doppi", 256, 256, doppi, 1], ["tom", 256, 256, tom, 2], ["sudoku", 512, 512, sudoku, 2]]) {
  await p.setViewportSize({ width: w * k, height: h * k }); await p.setContent(`<body style="margin:0"><svg width="${w * k}" height="${h * k}" viewBox="0 0 ${w} ${h}">${s}</svg>`); await p.screenshot({ path: `${D}/${n}.png` });
}
await br.close();
