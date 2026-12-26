import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../public/engine/shaxmat.js';
import * as D from '../public/engine/shashka.js';
import { Partiya } from '../public/engine/partiya.js';

const perft = (q, s, n) => {
  const y = q.yurishlar(s);
  return n === 1 ? y.length : y.reduce((a, m) => a + perft(q, q.qoy(s, m), n - 1), 0);
};

test('shaxmat: perft jahon jadvaliga mos', () => {
  assert.equal(perft(C, C.boshlangich(), 4), 197281);
  const j = [
    ['r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', 3, 97862],
    ['8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', 4, 43238],
    ['r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1', 3, 9467],
    ['rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8', 3, 62379],
  ];
  for (const [f, n, k] of j) assert.equal(perft(C, C.fendan(f), n), k, f);
});

test('shashka: perft rus shashkasi jadvaliga mos', () => {
  const kutilgan = [7, 49, 302, 1469, 7482, 37986, 190146];
  kutilgan.forEach((k, i) => assert.equal(perft(D, D.boshlangich(), i + 1), k, `chuqurlik ${i + 1}`));
});

test('shaxmat: mot, takror va SAN yozuvi', () => {
  const p = new Partiya('shaxmat', ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
  assert.deepEqual(p.natija, { g: 'b', sabab: 'mot' });
  assert.equal(p.yozuv.at(-1), 'Qh4#');
  const o = ['g1f3', 'g8f6', 'f3g1', 'f6g8'];
  assert.equal(new Partiya('shaxmat', [...o, ...o]).natija.sabab, 'takror');
  assert.equal(new Partiya('shaxmat').yur('e2e5'), false);
});

const taxta = (oq, qora, t = 'w') => {
  const b = Array(64).fill('');
  for (const [r, m] of [['w', oq], ['b', qora]]) for (const x of m) {
    const d = x.length === 3;
    b[C.raqam(d ? x.slice(1) : x)] = d ? r.toUpperCase() : r;
  }
  return { b, t, h: 0 };
};
const yur = (s) => D.yurishlar(s).map(D.matn).sort();

test('shashka: majburiy urish, orqaga urish, damka', () => {
  assert.deepEqual(yur(taxta(['c3', 'g1'], ['d4'])), ['c3e5']);
  assert.deepEqual(yur(taxta(['e5'], ['d4'])), ['e5c3']);
  // Urish paytida damkaga aylanib, damka bo'lib davom etadi
  const s = taxta(['f6'], ['e7', 'b6']);
  const m = D.yurishlar(s);
  assert.ok(m.every((x) => x.u.length === 2 && x.y[1] === C.raqam('d8')));
  assert.equal(D.qoy(s, m[0]).b[m[0].y.at(-1)], 'W');
  // Damka urishni davom ettiradigan katakni tanlashi shart
  assert.ok(D.yurishlar(taxta(['Da1'], ['b2', 'e7'])).every((x) => x.u.length === 1 || x.u.length === 2));
  assert.deepEqual(yur(taxta(['Da1'], ['c3', 'f4'])), ['a1e5g3', 'a1e5h2']);
});

test('shashka: qamalgan tomon yutqazadi', () => {
  assert.equal(D.yakun(taxta(['a3'], ['b4', 'c5']), 1).sabab, 'qamaldi');
  assert.equal(D.yakun(taxta([], ['b4']), 1).g, 'b');
});
