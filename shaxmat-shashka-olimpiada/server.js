// Shaxmat va shashka olimpiadasi serveri. Tashqi kutubxona kerak emas: `node server.js`
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { Ombor } from './lib/ombor.js';
import { Olimpiada, Xato, yangiId } from './lib/olimpiada.js';
import { maktablar } from './lib/juftlash.js';
import { Partiya } from './public/engine/partiya.js';

const scrypt = promisify(crypto.scrypt);
const ILDIZ = path.dirname(fileURLToPath(import.meta.url));
const OCHIQ = path.join(ILDIZ, 'public');
const PORT = Number(process.env.PORT) || 3000;
const ombor = new Ombor(process.env.MALUMOT_PAPKA || path.join(ILDIZ, 'data'), ['odamlar', 'sessiyalar', 'turnirlar', 'oyinlar']);
const talab = (shart, m, kod) => { if (!shart) throw new Xato(m, kod); };

// ---------- Jonli xabarlar (Server-Sent Events) ----------
const ulangan = new Set(); // { res, uid, kanallar:Set }
const kutmoqda = new Map();
const yubor = (c, hodisa, d) => c.res.write(`event: ${hodisa}\ndata: ${JSON.stringify(d ?? {})}\n\n`);
const onlayn = (uid) => { for (const c of ulangan) if (c.uid === uid) return true; return false; };

function xabar(kanal, hodisa, d) {
  if (hodisa === 'yangila') { // ko'p o'zgarish bitta xabarga jamlanadi
    if (kutmoqda.has(kanal)) return;
    kutmoqda.set(kanal, setTimeout(() => {
      kutmoqda.delete(kanal);
      for (const c of ulangan) if (c.kanallar.has(kanal)) yubor(c, 'yangila', { kanal });
    }, 700));
    return;
  }
  if (hodisa === 'holat') d = oyinKorinishi(ombor.oyinlar.get(kanal.slice(2)));
  for (const c of ulangan) if (c.kanallar.has(kanal)) yubor(c, hodisa, d);
}

const ol = new Olimpiada(ombor, xabar);
const soat = setInterval(() => ol.tik(), 200);
const yurak = setInterval(() => { for (const c of ulangan) c.res.write(': yurak\n\n'); }, 20000);

// ---------- Hisoblar ----------
const parolXesh = async (p, tuz = crypto.randomBytes(16).toString('hex')) => `${tuz}:${(await scrypt(p, tuz, 32)).toString('hex')}`;
async function parolTogri(p, x) {
  const [tuz, h] = x.split(':');
  return crypto.timingSafeEqual(Buffer.from(h, 'hex'), await scrypt(p, tuz, 32));
}
const tokenXesh = (t) => crypto.createHash('sha256').update(t).digest('hex');
const loginBoyicha = (l) => { for (const u of ombor.odamlar.values()) if (u.login === l) return u; };
const yangiOdam = (x) => ({ id: yangiId(), reyting: { shaxmat: 1200, shashka: 1200 }, soni: { shaxmat: 0, shashka: 0 }, yaratildi: Date.now(), ...x });

async function hakamniTayyorla() {
  const u = loginBoyicha('hakam');
  const berilgan = process.env.HAKAM_PAROL;
  if (u && !berilgan) return;
  const parol = berilgan || crypto.randomBytes(6).toString('base64url');
  const h = u ?? yangiOdam({ login: 'hakam', ism: 'Bosh hakam', maktab: '', sinf: 0, rol: 'hakam' });
  if (u && await parolTogri(parol, u.parol)) return;
  h.parol = await parolXesh(parol);
  ombor.saqla('odamlar', h.id, h);
  if (!berilgan) console.log(`\n  Hakam hisobi yaratildi.  Login: hakam   Parol: ${parol}\n  Bu parol faqat bir marta ko'rsatiladi, yozib qo'ying.\n`);
}

const urinish = new Map();
function chekla(kalit, nechta, oyna) {
  const h = Date.now(), x = urinish.get(kalit);
  if (!x || h > x.gacha) { urinish.set(kalit, { n: 1, gacha: h + oyna }); return; }
  talab(++x.n <= nechta, 'Juda ko\'p urinish. Birozdan keyin qayta urinib ko\'ring', 429);
}
setInterval(() => { const h = Date.now(); for (const [k, x] of urinish) if (h > x.gacha) urinish.delete(k); }, 60000).unref();

const SESSIYA = 30 * 864e5;
function sessiyaOch(req, res, u) {
  const t = crypto.randomBytes(32).toString('base64url');
  ombor.saqla('sessiyalar', tokenXesh(t), { uid: u.id, gacha: Date.now() + SESSIYA });
  const xavfsiz = req.headers['x-forwarded-proto'] === 'https' ? '; Secure' : '';
  res.setHeader('Set-Cookie', `ol_s=${t}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSIYA / 1000}${xavfsiz}`);
}
const cookie = (req) => /(?:^|;\s*)ol_s=([\w-]+)/.exec(req.headers.cookie || '')?.[1];
function kim(req) {
  const t = cookie(req), s = t && ombor.sessiyalar.get(tokenXesh(t));
  if (!s) return null;
  if (s.gacha < Date.now()) { ombor.ochir('sessiyalar', tokenXesh(t)); return null; }
  return ombor.odamlar.get(s.uid) ?? null;
}
const matnTozala = (s, a, b, n) => {
  const x = String(s ?? '').replace(/\s+/g, ' ').trim();
  talab(x.length >= a && x.length <= b, `${n}: ${a}-${b} belgi bo'lsin`);
  return x;
};
const maktabNomi = (s) => { const x = matnTozala(s, 1, 60, 'Maktab'); const m = /^(\d+)\s*[-–]?\s*(sonli)?\s*(maktab)?$/i.exec(x); return m ? `${+m[1]}-maktab` : x; };

// ---------- Ko'rinishlar (tashqariga chiqadigan ma'lumot) ----------
const odam = (id, tur) => {
  const u = ombor.odamlar.get(id);
  return u ? { id, ism: u.ism, maktab: u.maktab, sinf: u.sinf, r: tur ? u.reyting[tur] : undefined } : { id, ism: 'O\'chirilgan', maktab: '', sinf: 0, r: 0 };
};
function oyinKorinishi(g) {
  const t = g.turnir && ombor.turnirlar.get(g.turnir);
  return {
    id: g.id, tur: g.tur, oq: odam(g.oq, g.tur), qora: odam(g.qora, g.tur), vaqt: g.vaqt,
    yurishlar: g.yurishlar, sarf: g.sarf, soat: ol.qolgan(g), yuradi: !g.natija && g.yurishlar.length >= 2,
    birinchi: !g.natija && g.yurishlar.length < 2 ? Math.max(0, g.belgi + g.vaqt.kutish * 1000 - Date.now()) : null,
    natija: g.natija, durang: g.durang, dr: g.dr, onlayn: [onlayn(g.oq), onlayn(g.qora)], boshlandi: g.boshlandi,
    turnir: t ? { id: t.id, nomi: t.nomi, tn: g.tn + 1 } : null,
  };
}
const turnirQisqa = (t) => ({
  id: t.id, nomi: t.nomi, tur: t.tur, tizim: t.tizim, sinf: t.sinf, vaqt: t.vaqt, turSoni: t.turSoni, holat: t.holat,
  boshlanish: t.boshlanish, soni: t.odamlar.length, tn: t.turlar.length, tugadi: t.tugadi,
  golib: t.holat === 'tugadi' ? ol.jadval(t).slice(0, 3).map((q) => odam(q.id)) : undefined,
});
function turnirToliq(t, u) {
  const jadval = ol.jadval(t);
  const odamlar = {};
  for (const q of t.odamlar) odamlar[q.id] = { ...odam(q.id, t.tur), faol: q.faol };
  return {
    ...turnirQisqa(t), tanaffus: t.tanaffus, pauza: t.pauza, keyingi: t.keyingi && Math.max(0, t.keyingi - Date.now()),
    odamlar, jadval: jadval.map(({ id, orin, ochko, buxgolts, berger, galaba, natijalar }) => ({ id, orin, ochko, buxgolts, berger, galaba, natijalar })),
    turlar: t.turlar.map((x) => x.juftlar),
    maktablar: maktablar(jadval, (id) => odamlar[id].maktab),
    men: !!u && t.odamlar.some((q) => q.id === u.id && q.faol), band: t.holat === 'royxat' ? ol.bandlar(t) : 0,
  };
}
function medallar() {
  const m = new Map();
  for (const t of ombor.turnirlar.values()) if (t.holat === 'tugadi' && t.turlar.length)
    ol.jadval(t).slice(0, 3).forEach((q, i) => {
      const k = odam(q.id).maktab || '-';
      if (!m.has(k)) m.set(k, [0, 0, 0]);
      m.get(k)[i]++;
    });
  return [...m].map(([maktab, s]) => ({ maktab, s })).sort((a, b) => b.s[0] - a.s[0] || b.s[1] - a.s[1] || b.s[2] - a.s[2]).slice(0, 10);
}
const men = (u) => u && ({ id: u.id, login: u.login, ism: u.ism, maktab: u.maktab, sinf: u.sinf, rol: u.rol, reyting: u.reyting, oyin: ol.band.get(u.id) ?? null, navbat: Object.keys(ol.navbat).find((k) => ol.navbat[k] === u.id) ?? null });

const tegsiz = (s) => String(s).replace(/["\\\r\n]/g, ' ');
function pgn(g) {
  const p = new Partiya(g.tur, g.yurishlar), t = ombor.turnirlar.get(g.turnir);
  const n = !g.natija ? '*' : g.natija.sabab === 'bekor' ? '*' : g.natija.g === 'w' ? '1-0' : g.natija.g === 'b' ? '0-1' : '1/2-1/2';
  const d = new Date(g.boshlandi).toISOString().slice(0, 10).replaceAll('-', '.');
  const teg = { Event: t?.nomi ?? 'Tezkor o\'yin', Site: 'Onlayn', Date: d, Round: g.tn === null ? '-' : g.tn + 1, White: odam(g.oq).ism, Black: odam(g.qora).ism, Result: n, TimeControl: `${g.vaqt.asos}+${g.vaqt.qosh}`, ...(g.tur === 'shashka' ? { GameType: '25' } : {}) };
  return Object.entries(teg).map(([k, v]) => `[${k} "${tegsiz(v)}"]`).join('\n') + '\n\n' + p.yozuv.map((y, i) => (i % 2 ? y : `${i / 2 + 1}. ${y}`)).join(' ') + ` ${n}\n`;
}
const csvKatak = (x) => { let s = String(x ?? ''); if (/^[=+\-@\t]/.test(s)) s = `'${s}`; return `"${s.replaceAll('"', '""')}"`; };

// ---------- Yo'llar ----------
const yollar = [];
/** kirish: 0 - hamma, 1 - kirgan, 2 - hakam */
const yol = (usul, naqsh, kirish, f) => yollar.push({ usul, re: new RegExp('^/api/' + naqsh.replace(/:id/g, '([\\w-]+)') + '$'), kirish, f });
const turTekshir = (x) => { talab(['shaxmat', 'shashka'].includes(x), 'O\'yin turini tanlang'); return x; };

yol('POST', 'royxat', 0, async ({ req, res, d, ip }) => {
  chekla('r:' + ip, 300, 6e5); // butun maktab bitta IP dan kirishi mumkin
  const login = String(d.login ?? '').trim().toLowerCase();
  talab(/^[a-z0-9_.]{3,20}$/.test(login), 'Login: 3-20 ta lotin harfi, raqam, nuqta yoki _');
  const parol = String(d.parol ?? '');
  talab(parol.length >= 6 && parol.length <= 100, 'Parol kamida 6 belgi bo\'lsin');
  const ism = matnTozala(d.ism, 3, 60, 'Ism va familiya'), maktab = maktabNomi(d.maktab), sinf = Number(d.sinf);
  talab(Number.isInteger(sinf) && sinf >= 1 && sinf <= 11, 'Sinfni tanlang');
  const xesh = await parolXesh(parol);
  talab(!loginBoyicha(login), 'Bu login band, boshqasini tanlang');
  const u = yangiOdam({ login, ism, maktab, sinf, rol: 'oyinchi', parol: xesh });
  ombor.saqla('odamlar', u.id, u);
  sessiyaOch(req, res, u);
  return men(u);
});
yol('POST', 'kirish', 0, async ({ req, res, d, ip }) => {
  const login = String(d.login ?? '').trim().toLowerCase().slice(0, 40);
  chekla(`k:${ip}:${login}`, 10, 6e5);
  const u = loginBoyicha(login);
  talab(u && await parolTogri(String(d.parol ?? '').slice(0, 100), u.parol), 'Login yoki parol noto\'g\'ri', 401);
  urinish.delete(`k:${ip}:${login}`);
  sessiyaOch(req, res, u);
  return men(u);
});
yol('POST', 'chiqish', 1, ({ req, res }) => {
  ombor.ochir('sessiyalar', tokenXesh(cookie(req)));
  res.setHeader('Set-Cookie', 'ol_s=; HttpOnly; Path=/; Max-Age=0');
});
yol('GET', 'men', 0, ({ u }) => men(u));
yol('GET', 'bosh', 0, () => {
  const jonli = [...ol.faol.keys()].map((id) => ombor.oyinlar.get(id));
  const kuch = (g) => ombor.odamlar.get(g.oq).reyting[g.tur] + ombor.odamlar.get(g.qora).reyting[g.tur];
  const tartib = { ketmoqda: 0, royxat: 1, tugadi: 2 };
  return {
    turnirlar: [...ombor.turnirlar.values()].sort((a, b) => tartib[a.holat] - tartib[b.holat] || (a.holat === 'royxat' ? (a.boshlanish ?? 9e15) - (b.boshlanish ?? 9e15) : b.yaratildi - a.yaratildi)).slice(0, 60).map(turnirQisqa),
    jonliSoni: jonli.length,
    jonli: jonli.sort((a, b) => !!b.turnir - !!a.turnir || kuch(b) - kuch(a)).slice(0, 12).map(oyinKorinishi),
    medallar: medallar(),
  };
});
yol('GET', 'reyting', 0, ({ q }) => {
  const tur = turTekshir(q.get('tur'));
  return [...ombor.odamlar.values()].filter((u) => u.rol === 'oyinchi' && u.soni[tur]).sort((a, b) => b.reyting[tur] - a.reyting[tur]).slice(0, 200).map((u) => ({ ...odam(u.id, tur), soni: u.soni[tur] }));
});
yol('GET', 'turnir/:id', 0, ({ p, u }) => turnirToliq(ol.turnir(p[0]), u));
yol('GET', 'turnir/:id/csv', 0, ({ p, res }) => {
  const t = ol.turnir(p[0]);
  const q = [['O\'rin', 'Ism', 'Maktab', 'Sinf', 'Ochko', 'Buxgolts', 'Berger', 'G\'alaba'], ...ol.jadval(t).map((x) => { const o = odam(x.id); return [x.orin, o.ism, o.maktab, o.sinf, x.ochko, x.buxgolts, x.berger, x.galaba]; })];
  fayl(res, `natija-${t.id}.csv`, 'text/csv', '\ufeff' + q.map((r) => r.map((x) => typeof x === 'number' ? `"${String(x).replace('.', ',')}"` : csvKatak(x)).join(';')).join('\r\n'));
});
yol('POST', 'turnir', 2, ({ d }) => ({ id: ol.turnirYarat(d).id }));
yol('POST', 'turnir/:id/qoshil', 1, ({ p, u }) => ol.qoshil(p[0], u));
yol('POST', 'turnir/:id/chiq', 1, ({ p, u }) => ol.chiq(p[0], u.id));
yol('POST', 'turnir/:id/chetlat', 2, ({ p, d }) => ol.chiq(p[0], String(d.uid)));
yol('POST', 'turnir/:id/boshla', 2, ({ p }) => ol.boshla(p[0]));
yol('POST', 'turnir/:id/keyingi', 2, ({ p }) => ol.keyingiTur(p[0]));
yol('POST', 'turnir/:id/pauza', 2, ({ p }) => ol.pauza(p[0]));
yol('POST', 'turnir/:id/yakunla', 2, ({ p }) => ol.yakunla(p[0]));
yol('POST', 'turnir/:id/ochir', 2, ({ p }) => ol.turnirOchir(p[0]));

const oyinTop = (id) => { const g = ombor.oyinlar.get(id); talab(g, 'Bunday o\'yin topilmadi', 404); return g; };
yol('GET', 'oyin/:id', 0, ({ p, u }) => { const g = oyinTop(p[0]); return { ...oyinKorinishi(g), ...(u?.rol === 'hakam' ? { chiqish: g.chiqish } : {}) }; });
yol('GET', 'oyin/:id/pgn', 0, ({ p, res }) => { const g = oyinTop(p[0]); fayl(res, `${g.tur}-${g.id}.${g.tur === 'shaxmat' ? 'pgn' : 'pdn'}`, 'text/plain', pgn(g)); });
yol('POST', 'oyin/:id/yur', 1, ({ p, u, d }) => { ol.yur(p[0], u.id, d.yurish, d.n); });
yol('POST', 'oyin/:id/taslim', 1, ({ p, u }) => ol.taslim(p[0], u.id));
yol('POST', 'oyin/:id/durang', 1, ({ p, u, d }) => ol.durang(p[0], u.id, d.rad === true));
yol('POST', 'oyin/:id/chiqdi', 1, ({ p, u }) => ol.chiqdi(p[0], u.id));
yol('POST', 'oyin/:id/hakam', 2, ({ p, d }) => ol.hakam(p[0], d.natija));
yol('POST', 'tezkor', 1, ({ u, d }) => {
  talab(u.rol === 'oyinchi', 'Hakam hisobi bilan o\'ynab bo\'lmaydi');
  return { id: ol.tezkor(u.id, turTekshir(d.tur))?.id ?? null };
});
yol('POST', 'tezkor/bekor', 1, ({ u }) => ol.tezkorBekor(u.id));
yol('GET', 'odamlar', 2, () => [...ombor.odamlar.values()].filter((u) => u.rol === 'oyinchi').map((u) => ({ id: u.id, login: u.login, ism: u.ism, maktab: u.maktab, sinf: u.sinf })).sort((a, b) => a.ism.localeCompare(b.ism)));
yol('POST', 'odam/:id/parol', 2, async ({ p }) => {
  const u = ombor.odamlar.get(p[0]);
  talab(u && u.rol === 'oyinchi', 'O\'yinchi topilmadi', 404);
  const parol = crypto.randomBytes(5).toString('hex');
  u.parol = await parolXesh(parol);
  ombor.saqla('odamlar', u.id);
  for (const [k, s] of ombor.sessiyalar) if (s.uid === u.id) ombor.ochir('sessiyalar', k);
  return { parol };
});
yol('GET', 'oqim', 0, ({ req, res, q, u }) => {
  res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no', Connection: 'keep-alive' });
  const k = q.get('kanal') || '';
  const c = { res, uid: u?.id, kanallar: new Set(u ? ['u:' + u.id] : []) };
  if (/^(bosh|[gt]:[\w-]+)$/.test(k)) c.kanallar.add(k);
  const oldin = u && onlayn(u.id);
  ulangan.add(c);
  res.write('retry: 1500\n\n');
  const g = k.startsWith('g:') && ombor.oyinlar.get(k.slice(2));
  if (g) yubor(c, 'holat', oyinKorinishi(g));
  const holatAyt = () => { const id = u && ol.band.get(u.id); if (id) xabar('g:' + id, 'holat'); };
  if (!oldin) holatAyt();
  res.on('close', () => {
    ulangan.delete(c);
    // Sahifa almashganda oqim qayta ochiladi: shuning uchun biroz kutib, keyin "oflayn" deymiz
    if (u) setTimeout(() => { if (!onlayn(u.id)) { ol.tezkorBekor(u.id); holatAyt(); } }, 4000).unref();
  });
});

function fayl(res, nom, tur, matn) {
  res.writeHead(200, { 'Content-Type': `${tur}; charset=utf-8`, 'Content-Disposition': `attachment; filename="${nom}"` });
  res.end(matn);
}

// ---------- HTTP ----------
const TURLAR = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.txt': 'text/plain' };
const XAVFSIZ = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
};
function statik(req, res, yolNomi) {
  let f = path.join(OCHIQ, path.normalize(yolNomi === '/' ? '/index.html' : yolNomi));
  if (!f.startsWith(OCHIQ + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404).end('Topilmadi'); return; }
  const s = fs.statSync(f), etag = `"${s.size}-${Math.round(s.mtimeMs)}"`;
  const h = { ETag: etag, 'Cache-Control': f.endsWith('.woff2') ? 'public, max-age=31536000' : 'no-cache' };
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, h).end(); return; }
  const t = TURLAR[path.extname(f)] ?? 'application/octet-stream';
  res.writeHead(200, { ...h, 'Content-Type': t.startsWith('text') || t.includes('svg') ? t + '; charset=utf-8' : t });
  fs.createReadStream(f).pipe(res);
}
async function tana(req) {
  talab((req.headers['content-type'] || '').startsWith('application/json'), 'JSON kutilgan', 415); // CSRF himoyasi ham
  let s = '';
  req.setEncoding('utf8');
  for await (const x of req) { s += x; talab(s.length < 20000, 'So\'rov juda katta', 413); }
  try { const d = JSON.parse(s || '{}'); return d && typeof d === 'object' ? d : {}; } catch { throw new Xato('JSON noto\'g\'ri'); }
}

const server = http.createServer(async (req, res) => {
  for (const k in XAVFSIZ) res.setHeader(k, XAVFSIZ[k]);
  try {
    const url = new URL(req.url, 'http://x');
    const nomi = decodeURIComponent(url.pathname);
    if (!nomi.startsWith('/api/')) return statik(req, res, nomi);
    res.setHeader('Cache-Control', 'no-store');
    for (const y of yollar) {
      const m = y.usul === req.method && y.re.exec(nomi);
      if (!m) continue;
      const u = kim(req);
      talab(y.kirish === 0 || u, 'Avval hisobingizga kiring', 401);
      talab(y.kirish < 2 || u.rol === 'hakam', 'Bu amal faqat hakam uchun', 403);
      const ip = (process.env.PROKSI ? String(req.headers['x-forwarded-for'] || '').split(',').at(-1).trim() : '') || req.socket.remoteAddress;
      const j = await y.f({ req, res, u, ip, p: m.slice(1), q: url.searchParams, d: req.method === 'POST' ? await tana(req) : {} });
      if (!res.headersSent) { res.setHeader('Content-Type', 'application/json; charset=utf-8'); res.end(JSON.stringify(j ?? null)); }
      return;
    }
    throw new Xato('Bunday manzil yo\'q', 404);
  } catch (e) {
    if (!(e instanceof Xato) && !(e instanceof URIError)) console.error(e);
    if (res.headersSent) return res.end();
    res.writeHead(e.kod ?? (e instanceof URIError ? 400 : 500), { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ xato: e instanceof Xato ? e.message : 'Serverda xato yuz berdi' }));
  }
});

await hakamniTayyorla();
server.listen(PORT, () => console.log(`Olimpiada tayyor: http://localhost:${PORT}`));

function toxta() {
  clearInterval(soat); clearInterval(yurak);
  ombor.yop();
  for (const c of ulangan) c.res.end();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGTERM', toxta);
process.on('SIGINT', toxta);
