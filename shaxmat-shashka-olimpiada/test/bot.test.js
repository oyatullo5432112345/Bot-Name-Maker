import test from 'node:test';
import assert from 'node:assert/strict';
import { tanla } from '../public/js/bot.js';
import { Partiya } from '../public/engine/partiya.js';

test('bot: bir yurishda motni topadi', () => {
  // 1.e4 e5 2.Bc4 Nc6 3.Qh5 Nf6?? 4.Qxf7#
  for (const d of [2, 3, 4]) assert.equal(tanla('shaxmat', ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6'], d), 'h5f7');
});

test('bot: ikkala o\'yinda ham faqat qonuniy yuradi va kuchli daraja kuchsizni yengadi', () => {
  for (const tur of ['shaxmat', 'shashka']) {
    const p = new Partiya(tur);
    while (!p.natija && p.tarix.length < 160) assert.ok(p.yur(tanla(tur, p.tarix, p.navbat === 'w' ? 3 : 1)));
    assert.notEqual(p.natija?.g, 'b', `${tur}: ${JSON.stringify(p.natija)}`);
  }
});
