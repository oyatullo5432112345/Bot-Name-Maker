import test from 'node:test';
import assert from 'node:assert/strict';
import { Olimpiada } from '../lib/olimpiada.js';
import { maktablar } from '../lib/juftlash.js';

let urug = 7;
const tas = () => ((urug = (urug * 16807) % 2147483647) - 1) / 2147483646;

function muhit(n) {
  const soat = { t: 1e12 };
  const o = { odamlar: new Map(), sessiyalar: new Map(), turnirlar: new Map(), oyinlar: new Map(), saqla(t, id, q) { if (q) this[t].set(id, q); }, ochir(t, id) { this[t].delete(id); } };
  for (let i = 0; i < n; i++) o.odamlar.set('u' + i, { id: 'u' + i, rol: 'oyinchi', sinf: 5, maktab: `${i % 4}-maktab`, reyting: { shaxmat: 1200 + i, shashka: 1200 }, soni: { shaxmat: 0, shashka: 0 } });
  const ol = new Olimpiada(o, () => {}, () => soat.t);
  const och = (tizim, tur = 'shashka', qosh = {}) => {
    const t = ol.turnirYarat({ nomi: 'Sinov', tur, tizim, turSoni: 7, daqiqa: 5, qosh: 0, kutish: 60, tanaffus: 10, ...qosh });
    for (const u of o.odamlar.values()) ol.qoshil(t.id, u);
    return t;
  };
  return { soat, o, ol, och };
}

/** Turnirni oxirigacha tasodifiy yurishlar bilan o'ynaydi */
function oyna({ soat, o, ol }, t, hodisa = () => {}) {
  ol.boshla(t.id);
  for (let i = 0; t.holat === 'ketmoqda'; i++) {
    assert.ok(i < 200000, 'turnir tugamay qoldi');
    if (!ol.faol.size) { soat.t += 11000; ol.tik(); continue; }
    const [id, p] = [...ol.faol][Math.floor(tas() * ol.faol.size)];
    const g = o.oyinlar.get(id), y = p.yurishlar();
    soat.t += 20;
    hodisa(g);
    if (g.natija) continue;
    ol.yur(id, p.navbat === 'w' ? g.oq : g.qora, p.q.matn(y[Math.floor(tas() * y.length)]));
  }
}

test('shveytsariya: takror juftlik yo\'q, ranglar teng, ochkolar to\'g\'ri', () => {
  for (const n of [9, 20, 31]) {
    const m = muhit(n), t = m.och('shveytsariya');
    oyna(m, t);
    assert.equal(t.turlar.length, 7);
    const bor = new Set();
    const rang = {}, bosh = {};
    for (const tur of t.turlar) {
      const qatnashdi = tur.juftlar.flatMap((j) => [j.a, j.b]).filter(Boolean);
      assert.equal(new Set(qatnashdi).size, n);
      for (const j of tur.juftlar) {
        if (!j.b) { bosh[j.a] = (bosh[j.a] ?? 0) + 1; continue; }
        const k = [j.a, j.b].sort().join();
        assert.ok(!bor.has(k), `takror juftlik n=${n}`);
        bor.add(k);
        rang[j.a] = (rang[j.a] ?? 0) + 1; rang[j.b] = (rang[j.b] ?? 0) - 1;
      }
    }
    assert.ok(Object.values(bosh).every((x) => x === 1), 'bo\'sh tur bir marta');
    assert.ok(Object.values(rang).every((x) => Math.abs(x) <= 3), `rang farqi n=${n}: ${Object.values(rang)}`);
    const j = m.ol.jadval(t);
    assert.equal(j.reduce((s, x) => s + x.ochko, 0), 7 * Math.ceil(n / 2));
    assert.ok(j.every((x, i) => !i || j[i - 1].ochko >= x.ochko));
    assert.equal(maktablar(j, (id) => m.o.odamlar.get(id).maktab).length, 4);
  }
});

test('shveytsariya: 200 o\'yinchi tez juftlanadi', () => {
  const m = muhit(200), t = m.och('shveytsariya', 'shaxmat', { turSoni: 9 });
  m.ol.boshla(t.id);
  let eng = 0;
  while (t.holat === 'ketmoqda') {
    for (const id of [...m.ol.faol.keys()]) m.ol.hakam(id, ['w', 'b', null][Math.floor(tas() * 3)]);
    m.soat.t += 11000;
    const b = performance.now(); m.ol.tik(); eng = Math.max(eng, performance.now() - b);
  }
  assert.equal(t.turlar.length, 9);
  assert.ok(eng < 1000, `${eng} ms`);
});

test('aylanma: hamma hamma bilan bir marta', () => {
  for (const n of [5, 8]) {
    const m = muhit(n), t = m.och('aylanma', 'shaxmat');
    oyna(m, t);
    const j = t.turlar.flatMap((x) => x.juftlar).filter((x) => x.b).map((x) => [x.a, x.b].sort().join());
    assert.equal(j.length, n * (n - 1) / 2);
    assert.equal(new Set(j).size, j.length);
  }
});

test('nokaut: bitta g\'olib, 3-o\'rin uchun o\'yin, yutqazgan bo\'shaydi', () => {
  for (const n of [2, 3, 4, 6, 8, 13]) {
    const m = muhit(n), t = m.och('nokaut');
    oyna(m, t);
    const oxir = t.turlar.at(-1).juftlar, final = oxir.find((x) => !x.uchinchi);
    const jad = m.ol.jadval(t);
    assert.equal(jad[0].id, final.n[0] ? final.a : final.b);
    assert.equal(jad[1].id, final.n[0] ? final.b : final.a);
    if (n >= 4) { const u = oxir.find((x) => x.uchinchi); assert.equal(jad[2].id, u.n[0] ? u.a : u.b); }
    assert.equal(m.ol.band.size, 0);
  }
});

test('chiqib ketish va yakunlash turnirni to\'xtatib qo\'ymaydi', () => {
  for (const tizim of ['shveytsariya', 'aylanma', 'nokaut']) {
    const m = muhit(10), t = m.och(tizim);
    let k = 0;
    oyna(m, t, (g) => { if (++k % 150 === 0 && t.odamlar.find((q) => q.id === g.oq).faol) m.ol.chiq(t.id, g.oq); });
    assert.equal(t.holat, 'tugadi');
    m.ol.jadval(t);
  }
  const m = muhit(6), t = m.och('shveytsariya');
  m.ol.boshla(t.id); m.ol.yakunla(t.id);
  assert.equal(t.holat, 'tugadi'); assert.equal(m.ol.faol.size, 0); assert.equal(t.turlar.length, 1);
});

test('soat: kelmagan yutqazadi, vaqt tugasa yutqazadi, ikki marta kelmagan chiqariladi', () => {
  const m = muhit(2), g = m.ol.oyinYarat({ tur: 'shaxmat', oq: 'u0', qora: 'u1', vaqt: { asos: 60, qosh: 2, kutish: 30 } });
  m.soat.t += 5000; m.ol.yur(g.id, 'u0', 'e2e4');
  assert.throws(() => m.ol.yur(g.id, 'u0', 'd2d4'), /navbati/);
  assert.throws(() => m.ol.yur(g.id, 'u1', 'e7e2'), /mumkin emas/);
  m.ol.yur(g.id, 'u1', 'e7e5');
  assert.deepEqual(m.ol.qolgan(g), [60000, 60000]); // birinchi yurishga qo'shimcha soniya berilmaydi;
  m.soat.t += 10000; m.ol.yur(g.id, 'u0', 'g1f3');
  assert.equal(g.soat[0], 52000);
  m.soat.t += 62001; m.ol.tik();
  assert.deepEqual(g.natija, { g: 'w', sabab: 'vaqt' });
  const t = muhit(6), tt = t.och('shveytsariya');
  t.ol.boshla(tt.id);
  for (let i = 0; i < 30; i++) { t.soat.t += 61000; t.ol.tik(); }
  assert.equal(tt.holat, 'tugadi');
});

test('hakam qarori reytingni qayta hisoblaydi; ikki turnirda bir vaqtda o\'ynab bo\'lmaydi', () => {
  const m = muhit(4), t = m.och('shveytsariya', 'shaxmat'), t2 = m.och('nokaut', 'shashka');
  m.ol.boshla(t.id);
  assert.throws(() => m.ol.boshla(t2.id), /boshqa turnirda/);
  const j = t.turlar[0].juftlar[0], g = m.o.oyinlar.get(j.oyinlar[0]);
  const r = () => [g.oq, g.qora].map((u) => m.o.odamlar.get(u).reyting.shaxmat), oldin = r();
  m.ol.yur(g.id, g.oq, 'e2e4'); m.ol.yur(g.id, g.qora, 'e7e5'); m.ol.taslim(g.id, g.qora);
  assert.deepEqual(j.n, [1, 0]); assert.ok(r()[0] > oldin[0]);
  m.ol.hakam(g.id, 'b');
  assert.deepEqual(j.n, [0, 1]); assert.ok(r()[0] < oldin[0]);
  assert.equal(r()[0] + r()[1], oldin[0] + oldin[1]);
});

test('server qayta yonganda o\'yin davom etadi', () => {
  const m = muhit(4), t = m.och('shveytsariya', 'shaxmat');
  m.ol.boshla(t.id);
  const g = [...m.o.oyinlar.values()][0];
  m.ol.yur(g.id, g.oq, 'e2e4'); m.ol.yur(g.id, g.qora, 'e7e5');
  m.soat.t += 1e6;
  const y = new Olimpiada(m.o, () => {}, () => m.soat.t);
  assert.equal(y.faol.size, 2);
  assert.equal(y.qolgan(g)[0], 300000);
  y.yur(g.id, g.oq, 'g1f3');
});
