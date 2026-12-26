// Dars videolarini yasaydi (saytda ishlamaydi). Tartibi README.md da.
// node yasa.cjs <ish papkasi> kor <modul...>   har sahnadan kadrlar jadvali
// node yasa.cjs <ish papkasi> yoz <modul> [boshi oxiri]   sahnalarni mp4 qiladi
const fs = require("fs"), path = require("path"), { spawn, execFileSync } = require("child_process");
const { chromium } = require("playwright");
const R = path.resolve(__dirname, "../..") + "/artifacts/", S = { ...require("./sahnalar.cjs"), ...require("./sahnalar-qurilma.cjs") };
const [, , ISH, amal, ...qolgan] = process.argv;
const sharp = require("module").createRequire(R + "api-server/package.json")("sharp");
const FPS = 25, OXIR = 0.7, BOSH = 2.4;
const b64 = (p) => `data:image/${path.extname(p).slice(1).replace("jpg", "jpeg")};base64,` + fs.readFileSync(p).toString("base64");
const kesh = {}, rasm = (p) => (kesh[p] ??= b64(p));
const stiker = (n) => rasm(`${R}platform/public/imagine/bolim/${n}.webp`), logo = rasm(`${R}platform/public/imagine/belgi.webp`);
const uchlar = (n) => fs.readdirSync(`${ISH}/uch`).filter((f) => f.startsWith(n + "-") && f.endsWith(".jpg")).sort().map((f) => `${ISH}/uch/${f}`); // Blender chizgan kadrlar
const foto = (n) => rasm(fs.existsSync(`${ISH}/foto/${n}.jpg`) ? `${ISH}/foto/${n}.jpg` : uchlar(n).at(-1));
const ekran = (n) => rasm(`${ISH}/ekran/${n}.png`);
const M = {};
for (const f of ["oquvchi", "oqituvchi", "sinf_rahbari", "rahbariyat"]) for (const m of JSON.parse(fs.readFileSync(`${R}api-server/src/modules/courses/modullar/${f}.json`))) M[m.id] = m;
if (fs.existsSync(`${ISH}/ovoz/qurilma.json`)) for (const m of JSON.parse(fs.readFileSync(`${ISH}/ovoz/qurilma.json`))) M[m.id] = { ...m, qurilma: true };
const davom = {}; // ovoz fayllari uzunligi
const uzun = (f) => (davom[f] ??= Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", f.startsWith("/audio/") ? `${R}platform/public${f}` : `${ISH}/ovoz/${f}`])));
const uz = (m, i) => (i === 0 ? BOSH : Math.round((uzun(m.slaydlar[i - 1].ovozlar.ayol.fayl) + OXIR) * FPS) / FPS);

const an = (n, t, d = 0.45, e = "cubic-bezier(.2,.8,.3,1)") => `${n} ${d}s ${e} ${Math.max(0, t).toFixed(2)}s both`;
const A = (...x) => `style="animation:${x.join(",")}"`;
let N = 0;
const TICK = '<svg viewBox="0 0 24 24"><path d="M6 12.500l4 4 8-9" fill="none" stroke="#fff" stroke-width="3.400" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CROSS = '<svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="#fff" stroke-width="3.400" stroke-linecap="round"/></svg>';
const belgi = (b) => (b === "ok" ? `<i class="b ok">${TICK}</i>` : b === "no" ? `<i class="b no">${CROSS}</i>` : typeof b === "number" ? `<i class="b">${b}</i>` : `<img class=s src="${stiker(b.slice(1))}">`);
const karta = ([t, matn, b, izoh]) => `<div class=k ${A(an("chiq", t))}>${belgi(b)}<div><b>${matn}</b>${izoh ? `<small>${izoh}</small>` : ""}</div></div>`;

function telefon(o, dur, L = o.tel, EN = 346, keng = 390, sinf = "tel") {
  const K = EN / keng, boshi = L[0][1], tugar = sinf === "tel" && o.tab ? o.tab[0][1] : 0, meniki = (t) => (sinf === "tel" ? !tugar || t < tugar : t >= boshi);
  const y = (t) => { let r = 0; for (const [, b, y0 = 0, y1 = y0] of L) if (t >= b) r = t > b + 1.2 ? y1 : y0; return r; };
  const ek = L.map(([r, t, y0 = 0, y1 = y0], i) => {
    const k = "s" + ++N, ket = L[i + 1]?.[1] ?? dur;
    return `<style>@keyframes ${k}{from{transform:translateY(${-y0 * K}px)}to{transform:translateY(${-y1 * K}px)}}</style><div class=ek ${t ? A(an("yon", t, 0.4)) : ""}><img src="${ekran(r)}" style="animation:${k} ${Math.min(1.6, Math.max(0.6, ket - t - 0.4)).toFixed(2)}s ease-in-out ${(t + 0.6).toFixed(2)}s both"></div>`;
  }).join("");
  const ram = (o.ram ?? []).filter((x) => meniki(x[4])).map(([x, yy, en, b, t, u = L.find((q) => q[1] > t)?.[1]]) => `<div class=ram style="left:${x * K}px;top:${(yy - y(t)) * K}px;width:${en * K}px;height:${b * K}px;animation:${an("ram", t, 0.5)}${u ? `,yoq .2s linear ${u}s forwards` : ""}"></div>`).join("");
  const bos = (o.bos ?? []).filter((x) => meniki(x[2])).map(([x, yy, t]) => {
    const k = "q" + ++N, X = x * K, Y = (yy - y(t)) * K;
    return `<style>@keyframes ${k}{0%{transform:translate(${X + 90}px,${Y + 150}px);opacity:0}25%{opacity:1}100%{transform:translate(${X}px,${Y}px);opacity:1}}</style><i class=halqa style="left:${X}px;top:${Y}px;animation:${an("halqa", t, 0.6, "ease-out")}"></i><div class=ql ${A(an(k, t - 0.8, 0.75, "cubic-bezier(.5,0,.2,1)"), `yoq .25s linear ${(t + 0.5).toFixed(2)}s forwards`)}><svg width="92" height="105" viewBox="0 0 100 114"><path d="M27 17c0-9 14-9 14 0v31l22 5c12 3 17 9 16 20l-3 26c-1 8-5 12-13 12H45c-6 0-10-3-13-8L13 74c-4-8 5-14 11-8l3 4z" fill="#fff" stroke="#1e293b" stroke-width="4.500" stroke-linejoin="round"/></svg></div>`;
  }).join("");
  return `<div class=${sinf} ${A(an("past", boshi + 0.05, 0.6), ...(tugar ? [`yoq .3s linear ${tugar}s forwards`] : []))}><div class=oyna>${ek}${ram}${bos}</div></div>`;
}
/** 3D sahna: [nomi, boshi, harakat davomi, belgi, yozuv]. Kadrlari ko'p sahna harakatlanadi, qolgani sekin yaqinlashadi */
function uchlik(o, dur) {
  return `<div class=uch>${o.uch.map(([n, t, d = 0, b, matn], i) => {
    const F = uchlar(n), ket = o.uch[i + 1]?.[1] ?? dur, k = "z" + ++N;
    const kadr = F.map((f, j) => `<img src="${rasm(f)}" ${j ? A(`kor .01s linear ${(t + 0.35 + (j / (F.length - 1)) * d).toFixed(3)}s both`) : ""}>`).join("");
    return `<div ${t ? A(an("kor", t, 0.4)) : ""}><style>@keyframes ${k}{from{transform:none}to{transform:scale(${F.length > 1 ? 1.03 : 1.055})}}</style><div class=uch style="animation:${k} ${(ket - t + 0.4).toFixed(2)}s linear ${t}s both">${kadr}</div></div>`;
  }).join("")}</div><div class="p u"></div>${o.uch.map(([, t, , b, matn], i) => matn ? `<div class="k tag" ${A(an("chiq", t + 0.3), ...(o.uch[i + 1] ? [`yoq .25s linear ${o.uch[i + 1][1]}s forwards`] : []))}>${belgi(b)}<b>${matn}</b></div>` : "").join("")}${(o.yor ?? []).map(([[x, y], matn, t, dx = 0, dy = -70, rang = ""]) => `<div class="yor ${rang}" style="left:${x}px;top:${y}px"><div ${A(an("sak", t, 0.4))}><i></i><span style="left:${dx}px;top:${dy}px">${matn}</span></div></div>`).join("")}`;
}
const olcham = (f) => { const b = fs.readFileSync(f).subarray(16, 24); return [b.readUInt32BE(0) / 2, b.readUInt32BE(4) / 2]; };
/** Kompyuter ekrani: komp [[rasm, boshi]], zum [[vaqt, kattalik, x, y]] shu nuqtaga yaqinlashadi */
function kompyuter(o, dur) {
  const L = o.komp, t0 = L[0][1], K = 884 / 860, k = "z" + ++N;
  const qara = (t, s, x, y) => { const f = [...L].reverse().find((q) => t >= q[1] - 0.05) ?? L[0], [w, h] = olcham(`${ISH}/ekran/${f[0]}.png`); const q = (m, max, oy) => -Math.max(0, Math.min(m * K * s - oy / 2, max * K * s - oy)); return `translate(${q(x, w, 884).toFixed(1)}px,${q(y, h, 668).toFixed(1)}px) scale(${s})`; };
  const Z = [[t0, 1, 430, 320], ...(o.zum ?? [])], foiz = (t) => Math.min(100, Math.max(0, ((t - t0) / (dur - t0)) * 100)).toFixed(2);
  const kf = Z.map((z, i) => `${i ? `${foiz(z[0])}%{transform:${qara(...Z[i - 1])}}` : ""}${foiz(z[0] + (i ? 0.7 : 0))}%{transform:${qara(...z)}}`).join("") + `100%{transform:${qara(...Z.at(-1))}}`;
  const ram = (o.ram ?? []).filter((x) => x[4] >= t0).map(([x, y, en, b, t, u]) => `<div class=ram style="left:${x * K - 5}px;top:${y * K - 5}px;width:${en * K + 10}px;height:${b * K + 10}px;animation:${an("ram", t, 0.4)}${u ? `,yoq .25s linear ${u}s forwards` : ""}"></div>`).join("");
  return `<style>@keyframes ${k}{${kf}}</style><div class=komp ${t0 ? A(an("kor", t0, 0.35)) : ""}><div class=mon><div class=kam style="animation:${k} ${(dur - t0).toFixed(2)}s linear ${t0}s both">${L.map(([n, t]) => `<div class=ek ${t > t0 ? A(an("kor", t, 0.3)) : ""}><img src="${ekran(n)}"></div>`).join("")}${ram}</div></div>${(o.kbelgi ?? []).map(([t, matn, b]) => `<div class="k tag" ${A(an("chiq", t))}>${belgi(b)}<b>${matn}</b></div>`).join("")}</div>`;
}
const chat = (L) => `<div class=chat>${L.map(([t, kim, h]) => `<div class="m m${kim}" ${A(an("chiq", t))}>${kim === 2 ? `<i class="b no">${CROSS}</i>` : ""}${h}</div>`).join("")}</div>`;
const pinlar = (h, t) => `<div class=pin>${[..."4821"].map((r, i) => `<span ${A(an("sak", t + i * 0.45, 0.4))}>${h ? "•" : r}</span>`).join("")}</div>`;
const Q = {
  pin: ([t]) => `<img class=katta src="${stiker("qulf")}" ${A(an("sak", 0.2, 0.5))}>${pinlar(0, t)}`,
  pin2: ([t, a, b]) => `<div class=pin2><div ${A(an("sak", Math.max(t, a - 0.6)))}>48</div><div ${A(an("sak", b - 0.4))}>21</div></div>`,
  chat,
  son: ([t, n, i]) => `<div class=son ${A(an("sak", t, 0.5))}><b>${n}</b><span>${i}</span></div>`,
  grafik: ([t, u]) => `<div class=graf>${[["Matematika", 5, 5], ["Ona tili", 4, 5], ["Fizika", 5, 3]].map(([f, a, b], i) => `<div ${A(an("chiq", t + i * 0.5))} class="${b < a ? "past" : ""}"><span>${f}</span><p>${[a, a, b].map((x) => `<u>${x}</u>`).join("")}</p>${b < a ? `<em ${A(an("sak", u + 0.6))}>pasaygan</em>` : ""}</div>`).join("")}</div>`,
  tanga: ([t, u]) => `<div class=tangalar>${Array.from({ length: 5 }, (_, i) => `<img src="${stiker("tanga")}" ${A(an("sak", t + i * ((u - t) / 5) * 1.6, 0.45))}>`).join("")}</div>`,
  hisob: ([t, u]) => `<div class=hisob><p ${A(an("chiq", t))}>80 bet : 10 kun</p><b ${A(an("sak", u + 1.6))}>= 8 bet kuniga</b></div>`,
  daftar: ([t, L, q = 1.1]) => `<div class=daftar ${A(an("chiq", t - 0.3))}>${L.map((x, i) => `<p style="animation:yozil .8s linear ${(t + i * q).toFixed(2)}s both">${x}</p>`).join("")}</div>`,
  savol: ([t, u, a, b, c]) => `<div class=savol ${A(an("chiq", t))}><small>Savol</small><h2>${a} <mark style="animation:mark .4s linear ${u.toFixed(2)}s both">${b}</mark>${c}</h2></div>`,
  javob: ([t, u]) => `<div class=javob>${[["Kitob haqida emas", t + 0.8], ["Bunday voqea yo'q", t + 1.9], ["Hoshimjon qalpoqcha topdi", 0]].map(([m, x], i) => `<div ${A(an("chiq", t - 0.4 + i * 0.2), ...(x ? [`ochir .3s linear ${x.toFixed(2)}s forwards`] : [`tanla .3s linear ${(u + 1.4).toFixed(2)}s forwards`]))}><u>${"ABD"[i]}</u>${m}</div>`).join("")}</div>`,
  parol: ([a, b, c]) => `<div class=parol><span ${A(an("sak", a))}>Rayhon</span><em ${A(an("sak", b + 0.6))}>+</em><span ${A(an("sak", b + 0.9))}>chinor</span><em ${A(an("sak", c + 1))}>+</em><span ${A(an("sak", c + 1.3))}>73</span></div><p class=namuna ${A(an("chiq", c + 2))}>Bu namuna, o'zingiznikini o'ylab toping</p>`,
  mezon: ([t]) => `<div class=mezon>${[["5 ta to'g'ri", 5], ["4 ta to'g'ri", 4], ["3 ta to'g'ri", 3]].map(([m, x], i) => `<div ${A(an("chiq", t + 0.6 + i * 0.7))}><span>${m}</span><u class=n${x}>${x}</u></div>`).join("")}</div>`,
  izoh: (L) => `<div class=izoh>${L.map((x, i) => `<div ${A(an("chiq", x[0]))}><u class=n${[5, 4, 5][i]}>${[5, 4, 5][i]}</u><p><b>${x[1]}</b>${x[2]}</p></div>`).join("")}</div>`,
  jamoa: ([t]) => `<div class=jamoa>${["1-jamoa", "2-jamoa"].map((n, j) => `<div ${A(an("chiq", t + j * 0.3))}><b>${n}</b><p>${Array.from({ length: 6 }, (_, i) => `<i class="${(i + j) % 2 ? "x" : "y"}" ${A(an("sak", t + 0.7 + (i * 2 + j) * 0.18, 0.35))}></i>`).join("")}</p></div>`).join("")}</div><div class=legend ${A(an("chiq", t + 3))}><i class=y></i>Kuchli <i class=x></i>Yordam kerak</div>`,
  varaq: ([t, u]) => `<div class=varaq>${["Aliyeva Madina", "Bozorov Sardor", "Hamidova Laylo", "Valiyev Sherzod"].map((x, i) => { const k = "v" + ++N; return `<style>@keyframes ${k}{to{transform:translate(${i % 2 ? 26 : -26}px,${i > 1 ? 22 : -22}px) rotate(${[-3, 2, 2, -3][i]}deg)}}</style><div style="animation:${an("kor", t, 0.3)},${k} .6s ease ${u.toFixed(2)}s forwards"><small>7-A sinf</small><b>${x}</b><span>ID: ••••</span></div>`; }).join("")}</div>`,
  kiosk: ([t, h]) => `<div class=kiosk ${A(an("past", 0.05, 0.6))}><div class=yuz>${h === "ochiq" ? "" : `<img src="${foto("bola")}">`}<svg viewBox="0 0 200 200"><circle cx="100" cy="100" r="92" fill="none" stroke="${h ? "#f59e0b" : "#22c55e"}" stroke-width="7" stroke-dasharray="578" style="animation:chiz 1.4s ease ${t + 0.5}s both"/></svg></div><p ${A(an("chiq", t + 1.8))} class="${h ? "sariq" : "yashil"}">${h === "ochiq" ? "Kamera yoqilmagan" : h ? "Tanib bo'lmadi" : "Yuz aniq ko'rinyapti"}</p></div>`,
  ustunlar: ([t]) => `<div class=ustunlar>${[["7-A", 96], ["7-B", 94], ["8-A", 61], ["8-B", 95]].map(([n, v], i) => `<div><em ${A(an("chiq", t + 0.7 + i * 0.25))}>${v}%</em><i class="${v < 70 ? "qizil" : ""}" style="height:${v * 2.5}px;animation:os .7s cubic-bezier(.2,.8,.3,1) ${(t + i * 0.25).toFixed(2)}s both"></i><span>${n}</span></div>`).join("")}</div>`,
  turniket: ([t, u]) => `<div class=turn><div class=eshik ${A(an("chiq", t - 0.3))}><img src="${stiker("faceid")}"><b>Turniket</b></div><div class=yol><i style="animation:uch 1s ease ${u}s both"></i><i style="animation:uch 1s ease ${u + 1.1}s both"></i></div><div class=eshik ${A(an("chiq", t))}><img src="${logo}" style="border-radius:26px"><b>Platforma</b></div></div>`,
  manzil: ([t]) => `<div class=manzil ${A(an("chiq", t))}><small>Turniket manzili</small><p>https://•••••/turniket/<b>••••••••••••</b></p></div>`,
  ustun: (L) => `<div class=ustun>${L.map(([n, b, q], j) => `<section class=${b}><h3 ${A(an("chiq", Math.min(0.3 + j * 0.2, q[0][0])))}>${belgi(b)}${n}</h3>${q.map(([t, m]) => `<p ${A(an("chiq", t))}>${m}</p>`).join("")}</section>`).join("")}</div>`,
};

const css = `*{box-sizing:border-box;margin:0}body{width:960px;height:890px;overflow:hidden;font-family:Inter;color:#fff;background:#0a1c5c}i{font-style:normal}
#s{position:absolute;inset:0 0 150px;overflow:hidden}.f{position:absolute;inset:0;background-size:cover;background-position:center;animation:kir 1.4s cubic-bezier(.2,.7,.2,1) both}.f.x{filter:blur(9px);inset:-24px}
.p{position:absolute;inset:0;background:linear-gradient(180deg,#081542a8 0,#08154273 35%,#081542d9 100%)}.p.x{background:linear-gradient(135deg,#0b2170d9,#081542ed)}
#c{position:absolute;left:0;right:0;bottom:0;height:150px;background:#0a1c5c;font:600 37px/1.2 Inter;text-align:center}#c p{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:0 36px;text-wrap:balance}
.w{position:absolute;inset:36px 44px;display:flex;flex-direction:column;justify-content:center;gap:20px}.w.t{left:434px;right:30px}.w.a{justify-content:flex-end}
h1.bh{font-size:58px;line-height:1.05;letter-spacing:-1.5px;margin-bottom:8px;text-shadow:0 4px 18px #0008}
.k{display:flex;align-items:center;gap:22px;background:#fff;color:#0f1c4d;border-radius:26px;padding:15px 26px 15px 18px;box-shadow:0 14px 34px #0006;width:fit-content;max-width:100%}.k b{font-size:40px;line-height:1.12;font-weight:700;letter-spacing:-.6px;display:block}.k small{font-size:29px;color:#51608c}.t .k b{font-size:34px}.t .k{gap:16px;padding:13px 20px 13px 14px}
.b{width:62px;height:62px;flex:none;border-radius:50%;background:#2563eb;color:#fff;display:grid;place-items:center;font:800 34px Inter}.b svg{width:42px}.ok{--r:#16a34a}.no{--r:#dc2626}.b.ok{background:#16a34a}.b.no{background:#dc2626}.t .b{width:52px;height:52px}.s{width:74px;height:74px;object-fit:contain;flex:none}.t .s{width:62px;height:62px}
.tel{position:absolute;left:36px;top:34px;width:370px;height:720px;border-radius:54px 54px 0 0;border:12px solid #050a18;border-bottom:0;background:#0b1220;box-shadow:0 0 0 2px #46557f,0 30px 70px #000a}.oyna{position:absolute;inset:0;border-radius:42px 42px 0 0;overflow:hidden}.ek{position:absolute;inset:0;background:#0b1220}.ek img{width:100%;display:block}
.tab{position:absolute;left:30px;top:40px;width:436px;height:636px;border-radius:34px;border:18px solid #050a18;box-shadow:0 0 0 2px #46557f,0 30px 70px #000a}.tab .oyna{border-radius:16px}.w.t.v{left:496px}.q .tel{width:494px;left:24px;top:28px}.w.t.q{left:542px;right:20px;gap:18px}.w.t.q.v{left:492px}.w.t.q .k b{font-size:31px}.w.t.q .k{padding:12px 18px 12px 12px;gap:14px}.w.t.q .b{width:48px;height:48px}.q .tel .ram,.q .tab .ram{box-shadow:0 0 0 5px #fbbf24}
.uch{position:absolute;inset:0;overflow:hidden}.uch img{position:absolute;inset:0;width:960px;height:740px;object-fit:cover}.p.u{background:linear-gradient(180deg,#08154200 55%,#081542b8 100%)}
.yor{position:absolute;z-index:2}.yor i{position:absolute;left:-13px;top:-13px;width:26px;height:26px;border-radius:50%;background:#fbbf24;border:5px solid #fff;box-shadow:0 3px 10px #0008}.yor span{position:absolute;white-space:nowrap;background:#fff;color:#0f1c4d;border-radius:18px;padding:10px 20px;font-size:36px;font-weight:700;letter-spacing:-.5px;box-shadow:0 10px 24px #0006}.yor.qizil span{background:#dc2626;color:#fff}.yor.yashil span{background:#15803d;color:#fff}
.tag{position:absolute;left:36px;bottom:30px}
.komp{position:absolute;inset:0;background:linear-gradient(135deg,#0b2170,#081542)}.mon{position:absolute;left:24px;top:22px;width:912px;height:696px;border-radius:26px;border:14px solid #050a18;box-shadow:0 0 0 2px #46557f,0 24px 60px #000a;overflow:hidden;background:#0b1220}.kam{position:absolute;left:0;top:0;width:884px;height:668px;transform-origin:0 0}.kam .ek{background:none}
.ram{position:absolute;border-radius:14px;box-shadow:0 0 0 5px #fbbf24,0 0 0 1200px #0003}.halqa{position:absolute;width:90px;height:90px;margin:-45px;border-radius:50%;border:8px solid #fbbf24}.ql{position:absolute;left:-30px;top:-8px;filter:drop-shadow(0 8px 10px #0009)}
.chat{display:flex;flex-direction:column;gap:18px}.m{background:#fff;color:#0f172a;border-radius:30px 30px 30px 8px;padding:20px 30px;font-size:40px;line-height:1.22;font-weight:500;max-width:86%;width:fit-content;box-shadow:0 12px 28px #0005;align-self:flex-start}.m1{background:#d9fdd3;border-radius:30px 30px 8px 30px;align-self:flex-end}.m2{background:#dc2626;color:#fff;font-weight:800;font-size:52px;align-self:center;border-radius:30px;display:flex;align-items:center;gap:16px}.m2 .b{background:#fff3}.m3{background:#fee2e2;text-decoration:line-through;text-decoration-color:#dc2626;text-decoration-thickness:4px}
.katta{width:210px;height:210px;object-fit:contain;align-self:center;filter:drop-shadow(0 16px 20px #0008)}.pin{display:flex;gap:20px;align-self:center;margin-bottom:14px}.pin span{width:104px;height:120px;border-radius:24px;background:#fff;color:#1537ab;display:grid;place-items:center;font:800 70px Inter;box-shadow:0 14px 30px #0006}
.pin2{display:flex;gap:56px;align-self:center;margin-bottom:22px}.pin2 div{background:#fff;color:#1537ab;border-radius:36px;padding:20px 54px;font:800 120px Inter;letter-spacing:14px;text-indent:14px;box-shadow:0 14px 30px #0006}
.son{align-self:center;text-align:center;margin-bottom:12px}.son b{display:block;font-size:230px;line-height:.95;letter-spacing:-10px;color:#fde68a;text-shadow:0 10px 30px #0008}.son span{font-size:46px;font-weight:700}
.graf{display:grid;gap:16px}.graf>div{background:#fff;color:#0f1c4d;border-radius:26px;padding:18px 26px;display:flex;align-items:center;gap:22px;font-size:38px;font-weight:700}.graf span{width:250px}.graf p{display:flex;gap:12px}.graf u,.mezon u,.izoh u,.javob u{text-decoration:none;width:66px;height:66px;border-radius:18px;background:#16a34a;color:#fff;display:grid;place-items:center;font-weight:800;flex:none}.graf .past u:last-child{background:#ea580c}.graf em{font-style:normal;color:#c2410c;font-size:34px}
.tangalar{display:flex;align-self:center;margin-bottom:10px}.tangalar img{width:170px;height:170px;object-fit:contain;margin:0 -8px;filter:drop-shadow(0 12px 14px #0008)}
.hisob{background:#fff;color:#0f1c4d;border-radius:34px;padding:34px 44px;align-self:center;text-align:center;box-shadow:0 14px 34px #0006}.hisob p{font-size:58px;font-weight:700}.hisob b{display:block;font-size:76px;color:#1d4ed8;letter-spacing:-2px;margin-top:6px}
.daftar{background:repeating-linear-gradient(#fffef8 0 74px,#b9cdf0 74px 76px);color:#1d3fae;border-radius:14px;padding:4px 40px 8px 76px;box-shadow:inset 56px 0 0 -2px #fff,inset 58px 0 0 -1px #f3a4a4,0 18px 40px #0007;transform-origin:50% 0}.daftar p{font:600 42px/76px Inter;white-space:nowrap}
.savol{background:#fff;color:#0f1c4d;border-radius:34px;padding:34px 44px;box-shadow:0 14px 34px #0006;margin-bottom:10px}.savol small{font-size:32px;color:#51608c}.savol h2{font-size:72px;letter-spacing:-2px}mark{color:inherit;border-radius:12px;padding:0 8px}
.javob{display:grid;gap:16px}.javob div{background:#fff;color:#0f1c4d;border-radius:26px;padding:15px 22px;display:flex;align-items:center;gap:22px;font-size:40px;font-weight:700}.javob u{background:#64748b}
.parol{display:flex;align-items:center;gap:20px;align-self:center}.parol span{background:#fff;color:#1537ab;border-radius:26px;padding:24px 34px;font-size:58px;font-weight:800;box-shadow:0 14px 30px #0006}.parol em{font:800 60px Inter}.namuna{align-self:center;font-size:32px;color:#dbe7ff;margin-bottom:16px}
.mezon{display:grid;gap:14px;align-self:center;width:620px}.mezon div{background:#fff;color:#0f1c4d;border-radius:24px;padding:13px 22px 13px 34px;display:flex;justify-content:space-between;align-items:center;font-size:42px;font-weight:700}.mezon u,.izoh u{font-size:42px}.n4{background:#2563eb!important}.n3{background:#ea580c!important}
.izoh{display:grid;gap:22px}.izoh div{background:#fff;color:#0f1c4d;border-radius:28px;padding:22px 28px;display:flex;gap:24px;align-items:center;box-shadow:0 12px 30px #0005}.izoh u{width:88px;height:88px;font-size:52px}.izoh p{font-size:38px;line-height:1.2}.izoh b{display:block;color:#51608c;font-size:31px}
.jamoa{display:grid;grid-template-columns:1fr 1fr;gap:26px}.jamoa div{background:#fff;color:#0f1c4d;border-radius:30px;padding:26px}.jamoa b{font-size:42px}.jamoa p{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin-top:18px}.jamoa i{height:96px;border-radius:50% 50% 24px 24px}.x{background:#f59e0b}.y{background:#2563eb}.legend{display:flex;align-items:center;gap:14px;font-size:34px;font-weight:600;align-self:center}.legend i{width:34px;height:34px;border-radius:50%;margin-left:26px;border:3px solid #fff}
.varaq{display:grid;grid-template-columns:1fr 1fr;align-self:center;width:760px;margin:20px 0 40px}.varaq div{background:#fff;color:#0f1c4d;border:3px dashed #94a3b8;padding:22px 26px}.varaq small{font-size:28px;color:#51608c}.varaq b{display:block;font-size:38px}.varaq span{font-size:36px;color:#1d4ed8;font-weight:700}
.kiosk{position:absolute;left:44px;top:56px;width:350px;height:640px;border-radius:44px;border:16px solid #0b0f1c;background:linear-gradient(#12309a,#0a1c5c);box-shadow:0 0 0 3px #46557f,0 30px 70px #000a;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px}.yuz{position:relative;width:270px;height:270px;border-radius:50%;background:#0b1220}.yuz img{position:absolute;inset:14px;width:242px;height:242px;border-radius:50%;object-fit:cover;object-position:50% 25%}.yuz svg{position:absolute;inset:0;transform:rotate(-90deg)}.kiosk p{font-size:30px;font-weight:700;border-radius:20px;padding:14px 18px;text-align:center}.yashil{background:#16a34a}.sariq{background:#b45309}
.ustunlar{display:flex;gap:34px;align-items:flex-end;justify-content:center;height:340px;margin-bottom:10px}.ustunlar div{width:130px;text-align:center;font-size:34px;font-weight:700}.ustunlar i{display:block;background:#60a5fa;border-radius:16px 16px 0 0;transform-origin:50% 100%;margin:6px 0}.ustunlar .qizil{background:#f87171}.ustunlar em{font-style:normal;display:block}
.turn{display:flex;align-items:center;justify-content:center;gap:20px;margin-bottom:16px}.eshik{background:#fff;color:#0f1c4d;border-radius:34px;padding:22px 26px;text-align:center;width:260px}.eshik img{width:170px;height:170px;object-fit:contain}.eshik b{display:block;font-size:36px;margin-top:8px}.yol{position:relative;width:250px;height:60px;border-bottom:6px dotted #fff9}.yol i{position:absolute;left:0;top:18px;width:78px;height:54px;border-radius:14px;background:#fde68a;box-shadow:inset 0 0 0 5px #d97706}
.manzil{background:#fff;color:#0f1c4d;border-radius:30px;padding:28px 34px;margin-bottom:12px}.manzil small{font-size:32px;color:#51608c}.manzil p{font-size:39px;font-weight:600}.manzil b{color:#dc2626}
.ustun{display:grid;grid-template-columns:1fr 1fr;gap:26px}.ustun section{background:#ffffff1c;border:3px solid #ffffff38;border-radius:34px;padding:24px;min-height:330px;display:flex;flex-direction:column;gap:16px}.ustun h3{display:flex;align-items:center;gap:16px;font-size:40px;letter-spacing:-.8px;margin-bottom:4px}.ustun p{background:#fff;color:#0f1c4d;border-left:10px solid var(--r);border-radius:18px;padding:15px 20px;font-size:36px;line-height:1.15;font-weight:700}
.muq{position:absolute;inset:0 0 0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:60px}.muq img{width:170px;border-radius:40px;background:#fff;box-shadow:0 18px 40px #0008}.muq h1{font-size:88px;line-height:1.04;letter-spacing:-2.5px;margin:40px 0 18px;text-wrap:balance;text-shadow:0 6px 24px #000a}.muq p{font-size:42px;color:#dbe7ff}
@keyframes kor{from{opacity:0}to{opacity:1}}@keyframes yoq{to{opacity:0}}@keyframes chiq{from{opacity:0;transform:translateY(30px)}to{opacity:1;transform:none}}@keyframes kir{from{transform:scale(1.1)}to{transform:none}}
@keyframes sak{0%{opacity:0;transform:scale(.4)}65%{opacity:1;transform:scale(1.07)}100%{opacity:1;transform:none}}@keyframes past{from{transform:translateY(120px);opacity:0}to{transform:none;opacity:1}}@keyframes yon{from{transform:translateX(100%)}to{transform:none}}
@keyframes ram{from{opacity:0;transform:scale(1.15)}to{opacity:1;transform:none}}@keyframes halqa{0%{opacity:0;transform:scale(.2)}20%{opacity:1}100%{opacity:0;transform:scale(1.7)}}@keyframes yozil{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 -10% 0 0)}}@keyframes mark{from{background:#fff}to{background:#fde047}}
@keyframes ochir{to{opacity:.45;text-decoration:line-through}}@keyframes tanla{to{background:#dcfce7;box-shadow:inset 0 0 0 7px #16a34a}}@keyframes chiz{from{stroke-dashoffset:578}to{stroke-dashoffset:0}}@keyframes os{from{transform:scaleY(0)}to{transform:none}}@keyframes uch{0%{opacity:0;transform:none}20%,80%{opacity:1}100%{opacity:0;transform:translateX(180px)}}`;

const gaplar = (m) => m.match(/[^.!?]+[.!?]+/g).map((x) => x.trim());
function html(m, i) {
  if (!i) return `<style>${css}</style><div class=f style="background-image:url(${foto(S[m.id][m.slaydlar.length - 1]([0, 1, 2, 3, 4]).foto)})"></div><div class=p style="background:linear-gradient(#0b2170c9,#081542e6)"></div><div class=muq><img src="${logo}" ${A(an("sak", 0.1, 0.6))}><h1 ${A(an("chiq", 0.35, 0.6))}>${m.nom}</h1><p ${A(an("chiq", 0.7, 0.6))}>${m.qurilma ? "Video qo'llanma" : "Video dars"}</p></div>`;
  const d = m.slaydlar[i - 1], g = d.ovozlar.ayol.vaqt, p = gaplar(d.matn), o = S[m.id][i - 1](g);
  if (p.length !== g.length) throw new Error(`gap soni: ${m.id} ${i}`);
  const chap = o.tel || o.tab || o.kiosk, xira = chap || o.ustun || o.chat || o.izoh || o.jamoa || o.mezon || o.javob;
  const ichi = Object.keys(o).filter((x) => Q[x] && x !== "kiosk").map((x) => Q[x](o[x])).join("");
  const oldin = o.chat ? o.chat[0][0] : 0; // suhbatdan oldin chiqadigan kartalar uning tepasida turadi
  const [tepa, kartalar] = [(t) => t < oldin, (t) => t >= oldin].map((f) => (o.k ?? []).filter((x) => f(x[0])).map(karta).join(""));
  const past = !xira && !ichi && !o.bosh, dur = uz(m, i);
  return `<style>${css}</style><div id=s class="${m.qurilma ? "q" : ""}">${o.uch ? uchlik(o, dur) : `<div class="f${xira ? " x" : ""}" style="background-image:url(${foto(o.foto)})"></div><div class="p${xira ? " x" : ""}"></div>`}
  ${o.tel ? telefon(o, dur, o.tel, m.qurilma ? 470 : 346) : ""}${o.tab ? telefon(o, dur, o.tab, 400, 600, "tab") : ""}${o.kiosk ? Q.kiosk(o.kiosk) : ""}<div class="w${chap ? " t" : ""}${m.qurilma ? " q" : ""}${o.tab ? " v" : ""}${past ? " a" : ""}">${o.bosh ? `<h1 class=bh ${A(an("chiq", 0.1))}>${o.bosh}</h1>` : ""}${tepa}${ichi}${kartalar}</div>${o.komp ? kompyuter(o, dur) : ""}</div>
  <div id=c>${p.map((x, j) => `<p style="animation:kor .01s linear ${g[j]}s both${j + 1 < p.length ? `,yoq .01s linear ${g[j + 1]}s forwards` : ""}"><span>${x.replace(/\S+-\S+/g, "<span style='white-space:nowrap'>$&</span>")}</span></p>`).join("")}</div>`;
}
const ber = (p, t) => p.evaluate((t) => { for (const a of document.getAnimations()) { a.pause(); a.currentTime = t * 1000; } }, t);
/** Harakat bor oraliqlar: qolgan paytda kadr takrorlanadi, tezroq yasaladi */
const oraliq = (p) => p.evaluate(() => document.getAnimations().map((a) => { const c = a.effect.getComputedTiming(); return [c.delay / 1000, c.endTime / 1000]; }));

(async () => {
  const br = await chromium.launch(), p = await br.newPage({ viewport: { width: 960, height: 890 } });
  if (amal === "kor") {
    for (const id of qolgan) {
      const m = M[id], o = [];
      for (let i = 0; i <= m.slaydlar.length; i++) {
        await p.setContent(html(m, i)); await p.waitForTimeout(120);
        for (const [q, f] of [0.45, 0.97].entries()) { await ber(p, uz(m, i) * f); o.push({ input: await sharp(await p.screenshot()).resize(480).toBuffer(), left: ((i * 2 + q) % 4) * 486, top: ((i * 2 + q) >> 2) * 451 }); }
        const chiq = await p.evaluate(() => [...document.querySelectorAll(".w>*,.k,.m,.ustun p,#c p")].filter((e) => { const r = e.getBoundingClientRect(); return r.right > 962 || r.left < 0 || r.top < 4 || (r.bottom > 742 && !e.closest("#c")) || e.scrollWidth > e.clientWidth + 2; }).map((e) => e.textContent.slice(0, 40)));
        if (chiq.length) console.log("SIG'MADI", id, i, chiq.join(" | "));
      }
      await sharp({ create: { width: 1938, height: Math.ceil((m.slaydlar.length + 1) / 2) * 451, channels: 3, background: "#334155" } }).composite(o).jpeg({ quality: 85 }).toFile(`${ISH}/kor-${id}.jpg`);
    }
    return br.close();
  }
  const m = M[qolgan[0]], a = +(qolgan[1] ?? 0), b = +(qolgan[2] ?? m.slaydlar.length);
  for (let i = a; i <= b; i++) {
    await p.setContent(html(m, i)); await p.waitForTimeout(200);
    const L = await oraliq(p), n = Math.round(uz(m, i) * FPS);
    const ff = spawn("ffmpeg", ["-y", "-v", "error", "-f", "image2pipe", "-c:v", "mjpeg", "-r", String(FPS), "-i", "-", "-c:v", "libx264", "-threads", "1", "-preset", "medium", "-crf", "25", "-pix_fmt", "yuv420p", "-g", "75", `${ISH}/${m.id}-${i}.mp4`], { stdio: ["pipe", "inherit", "inherit"] });
    const tam = new Promise((r) => ff.on("close", r));
    let kadr = null;
    for (let f = 0; f < n; f++) {
      const t = f / FPS;
      if (!kadr || L.some(([x, y]) => t >= x - 0.001 && t <= y + 1.5 / FPS)) { await ber(p, t); kadr = await p.screenshot({ type: "jpeg", quality: 92 }); }
      if (!ff.stdin.write(kadr)) await new Promise((r) => ff.stdin.once("drain", r));
    }
    ff.stdin.end(); await tam;
  }
  console.log(m.id, a, b); await br.close();
})();
