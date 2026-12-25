// Sertifikat foni (qog'oz, himoya naqshi, oltin hoshiya, ikki logotip, muhr) bir marta shu yerda chiziladi, saytda ishlamaydi.
// node scripts/sertifikat/fon.cjs  ->  artifacts/api-server/assets/sertifikat/fon.jpg. Ustidagi yozuvlarni server o'zi qo'yadi.
const fs = require("fs"), path = require("path");
const api = path.resolve(__dirname, "../../artifacts/api-server");
const { chromium } = require("playwright");
const sharp = require("module").createRequire(api + "/package.json")("sharp");
const logo = JSON.parse(fs.readFileSync(__dirname + "/logolar.json"));
const b64 = (f, t) => `data:${t};base64,${fs.readFileSync(f).toString("base64")}`;
const shrift = (n) => b64(`${api}/assets/fonts/${n}.ttf`, "font/ttf");
const W = 1200, H = 849, KOK = "#1b2a6b", BINAFSHA = "#3d1a78";

// Himoya naqshi: bir-birini kesib o'tuvchi ingichka to'lqinlar
function tolqin(x0, y0, uz, yon, kuch) {
  const out = [];
  const davr = uz / Math.round(uz / 46);
  for (let j = 0; j < 9; j++) {
    const f = (j / 9) * Math.PI * 2;
    let d = "";
    for (let s = 0; s <= uz; s += 3) {
      const t = (s / davr) * Math.PI * 2, v = kuch * Math.sin(t / 2 + f) * (0.72 + 0.28 * Math.cos(t));
      const [x, y] = yon === "x" ? [x0 + s, y0 + v] : [x0 + v, y0 + s];
      d += `${s ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    out.push(`<path d="${d}" stroke="${j % 2 ? KOK : BINAFSHA}"/>`);
  }
  return out.join("");
}
/** Aylana naqsh: r radiusli gul */
function gul(cx, cy, r, barg, qavat, ich) {
  let o = "";
  for (let j = 0; j < qavat; j++) {
    let d = "";
    for (let i = 0; i <= 720; i++) {
      const a = (i / 720) * Math.PI * 2, q = r * (ich + (1 - ich) * (0.5 + 0.5 * Math.cos(barg * a + (j / qavat) * Math.PI * 2)));
      d += `${i ? "L" : "M"}${(cx + q * Math.cos(a)).toFixed(1)} ${(cy + q * Math.sin(a)).toFixed(1)}`;
    }
    o += `<path d="${d}"/>`;
  }
  return o;
}
const burchak = [[60, 60], [W - 60, 60], [60, H - 60], [W - 60, H - 60]].map(([x, y]) => `
  <circle cx="${x}" cy="${y}" r="35" fill="#fffdf6" stroke="url(#oltin)" stroke-width="3"/><circle cx="${x}" cy="${y}" r="30" fill="none" stroke="url(#oltin)" stroke-width="1"/>
  <g fill="none" stroke="${KOK}" stroke-width=".6" opacity=".9">${gul(x, y, 27, 12, 5, 0.32)}</g><circle cx="${x}" cy="${y}" r="5" fill="url(#oltin)"/>`).join("");
const e = 60;
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <linearGradient id="oltin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8f6418"/><stop offset=".16" stop-color="#e9c768"/><stop offset=".28" stop-color="#fdf0bd"/><stop offset=".42" stop-color="#c2922f"/><stop offset=".58" stop-color="#8f6418"/><stop offset=".74" stop-color="#f3da8c"/><stop offset=".88" stop-color="#c2922f"/><stop offset="1" stop-color="#8f6418"/></linearGradient>
  <linearGradient id="oltin2" x1="0" x2="1"><stop offset="0" stop-color="#8f6418" stop-opacity="0"/><stop offset=".3" stop-color="#b98a2b"/><stop offset=".5" stop-color="#f0d587"/><stop offset=".7" stop-color="#b98a2b"/><stop offset="1" stop-color="#8f6418" stop-opacity="0"/></linearGradient>
  <radialGradient id="qogoz" cx=".5" cy=".42" r=".75"><stop offset="0" stop-color="#fffefa"/><stop offset=".6" stop-color="#fdf9ee"/><stop offset="1" stop-color="#f4ebd4"/></radialGradient>
  <filter id="tola" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".035 .5" numOctaves="3" seed="4" result="a"/><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves="2" seed="9" result="b"/><feMerge><feMergeNode in="a"/><feMergeNode in="b"/></feMerge><feColorMatrix values="0 0 0 0 .45  0 0 0 0 .36  0 0 0 0 .2  .16 .16 0 0 -.05"/></filter>
</defs>
<rect width="${W}" height="${H}" fill="url(#qogoz)"/>
<g fill="none" stroke="${KOK}" stroke-width=".7" opacity=".13">${gul(W / 2, 440, 300, 24, 7, 0.45)}${gul(W / 2, 440, 150, 16, 5, 0.3)}</g>
<g fill="none" stroke-width=".55" opacity=".85">${tolqin(e, e, W - 2 * e, "x", 15)}${tolqin(e, H - e, W - 2 * e, "x", 15)}${tolqin(e, e, H - 2 * e, "y", 15)}${tolqin(W - e, e, H - 2 * e, "y", 15)}</g>
<g fill="none"><rect x="20" y="20" width="${W - 40}" height="${H - 40}" stroke="${KOK}" stroke-width="9"/><rect x="29" y="29" width="${W - 58}" height="${H - 58}" stroke="url(#oltin)" stroke-width="5"/>
<rect x="41" y="41" width="${W - 82}" height="${H - 82}" stroke="${KOK}" stroke-width=".8"/><rect x="79" y="79" width="${W - 158}" height="${H - 158}" stroke="${KOK}" stroke-width=".8"/><rect x="84" y="84" width="${W - 168}" height="${H - 168}" stroke="url(#oltin)" stroke-width="3"/></g>
${burchak}
<g transform="translate(122 112) scale(.68)" fill="${KOK}" fill-rule="evenodd"><path d="${logo.bolim.d}"/></g>
<g fill="${KOK}" font-family="M7"><text x="216" y="137" font-size="13.5" letter-spacing=".6">TOSHLOQ TUMANI</text><rect x="216" y="145" width="225" height="2" fill="url(#oltin2)"/><g font-size="17.5"><text x="216" y="168">MAKTABGACHA VA</text><text x="216" y="188">MAKTAB TA'LIMI BO'LIMI</text></g></g>
<g transform="translate(862 108) scale(.36)" fill="${BINAFSHA}" fill-rule="evenodd"><path d="${logo.kelajak.d}"/></g>
<text x="600" y="287" text-anchor="middle" font-family="P7" font-size="78" letter-spacing="13" fill="${KOK}">SERTIFIKAT</text>
<rect x="330" y="312" width="540" height="2.5" fill="url(#oltin2)"/><path d="M600 304l9 9-9 9-9-9z" fill="url(#oltin)"/>
<rect width="${W}" height="${H}" filter="url(#tola)"/>
<image href="${b64(__dirname + "/muhr.webp", "image/webp")}" x="511" y="596" width="178" height="221" style="filter:drop-shadow(0 4px 4px #3b2a0a80)"/>
</svg>`;
(async () => {
  const br = await chromium.launch(), p = await br.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 });
  await p.setContent(`<style>@font-face{font-family:P7;src:url(${shrift("PlayfairDisplay-Bold")})}@font-face{font-family:M7;src:url(${shrift("Montserrat-Bold")})}*{margin:0}svg{display:block}</style>${svg}`);
  await p.evaluate(() => document.fonts.ready);
  await p.waitForTimeout(300);
  const out = api + "/assets/sertifikat";
  fs.mkdirSync(out, { recursive: true });
  await sharp(await p.screenshot()).jpeg({ quality: 88, mozjpeg: true }).toFile(out + "/fon.jpg");
  console.log(fs.statSync(out + "/fon.jpg").size);
  await br.close();
})();
