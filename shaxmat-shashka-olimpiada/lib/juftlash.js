// Turnir juftlashlari va jadvali. Sof funksiyalar: tarmoq va fayl bilan ishi yo'q.
//
// Juftlik: { a, b, n, oyinlar: [], uchinchi? }  a - oq, b - qora (b = null bo'lsa "bo'sh tur")
// n (natija): [a ochkosi, b ochkosi] yoki o'yin tugamagan bo'lsa null

/** Har o'yinchining shu paytgacha bo'lgan turnir tarixi */
export function tarix(turlar, idlar) {
  const t = new Map(idlar.map((id) => [id, { id, ochko: 0, raqib: [], ranglar: '', bosh: false, galaba: 0, natijalar: [] }]));
  turlar.forEach((tur, i) => {
    for (const j of tur.juftlar) {
      const a = t.get(j.a), b = j.b && t.get(j.b);
      if (!j.b) {
        a.bosh = true;
        a.ochko += j.n[0];
        a.natijalar[i] = { ochko: j.n[0] };
        continue;
      }
      a.raqib.push(j.b); b.raqib.push(j.a);
      if (j.oyinlar.length) { a.ranglar += 'w'; b.ranglar += 'b'; }
      a.natijalar[i] = { raqib: j.b, rang: 'w', ochko: j.n?.[0] ?? null };
      b.natijalar[i] = { raqib: j.a, rang: 'b', ochko: j.n?.[1] ?? null };
      if (j.n) {
        a.ochko += j.n[0]; b.ochko += j.n[1];
        if (j.n[0] === 1) a.galaba++;
        if (j.n[1] === 1) b.galaba++;
      }
    }
  });
  return t;
}

const farq = (r) => [...r].reduce((s, x) => s + (x === 'w' ? 1 : -1), 0);
const xohish = (o) => { // musbat - oq kerak, manfiy - qora kerak
  const d = -farq(o.ranglar), oxiri = o.ranglar.slice(-2);
  const uch = oxiri === 'ww' ? -3 : oxiri === 'bb' ? 3 : 0;
  return d * 2 + uch + (oxiri.at(-1) === 'w' ? -0.5 : oxiri.at(-1) === 'b' ? 0.5 : 0);
};

function rangla(x, y, stol) {
  const dx = xohish(x), dy = xohish(y);
  const xOq = dx === dy ? stol % 2 === 0 : dx > dy;
  return xOq ? [x.id, y.id] : [y.id, x.id];
}

const yangi = (a, b) => ({ a, b, n: null, oyinlar: [] });

/**
 * Shveytsariya tizimi. Ochkosi yaqinlar o'zaro o'ynaydi, bir juftlik takrorlanmaydi,
 * rang navbatlashadi. `faol` - hozir o'ynayotganlar: [{ id, reyting }]
 */
export function shveytsariya(turlar, idlar, faol) {
  const t = tarix(turlar, idlar);
  const r = new Map(faol.map((x) => [x.id, x.reyting]));
  const list = faol.map((x) => t.get(x.id)).sort((x, y) => y.ochko - x.ochko || r.get(y.id) - r.get(x.id) || (x.id < y.id ? -1 : 1));
  let bosh = null;
  if (list.length % 2) {
    let i = list.findLastIndex((x) => !x.bosh);
    if (i < 0) i = list.length - 1;
    [bosh] = list.splice(i, 1);
  }
  let tugun = 0;
  const izla = (qolgan, takrorMumkin) => {
    if (!qolgan.length) return [];
    if (++tugun > 20000 && !takrorMumkin) return null;
    const [x, ...q] = qolgan;
    const guruh = q.filter((y) => y.ochko === x.ochko).length + 1;
    const nishon = Math.floor(guruh / 2) - 1;
    const nomzod = q
      .map((y, i) => {
        const dx = xohish(x), dy = xohish(y);
        const rangZid = dx * dy > 0 ? Math.min(Math.abs(dx), Math.abs(dy)) * 3 : 0;
        const kerak = x.raqib.filter((k) => k === y.id).length;
        return { y, i, kerak, narx: (x.ochko - y.ochko) * 100 + Math.abs(i - nishon) + rangZid + kerak * 1e5 };
      })
      .filter((k) => takrorMumkin || !k.kerak)
      .sort((m, n) => m.narx - n.narx);
    for (const { y, i } of nomzod) {
      const d = izla([...q.slice(0, i), ...q.slice(i + 1)], takrorMumkin);
      if (d) return [[x, y], ...d];
    }
    return null;
  };
  const juft = izla(list, false) ?? izla(list, true);
  const chiq = juft.map(([x, y], i) => yangi(...rangla(x, y, i + turlar.length)));
  if (bosh) chiq.push({ a: bosh.id, b: null, n: [1, 0], oyinlar: [] });
  return chiq;
}

/** Aylanma tizim: hamma hamma bilan. Butun jadval oldindan tuziladi. */
export function aylanma(idlar) {
  const l = idlar.slice();
  if (l.length % 2) l.push(null);
  const n = l.length, turlar = [];
  for (let k = 0; k < n - 1; k++) {
    const j = [];
    for (let i = 0; i < n / 2; i++) {
      let a = l[i], b = l[n - 1 - i];
      if (i === 0 ? k % 2 : i % 2) [a, b] = [b, a];
      if (a === null) [a, b] = [b, a];
      j.push(b === null ? { a, b, n: [0, 0], oyinlar: [] } : yangi(a, b));
    }
    turlar.push(j);
    l.splice(1, 0, l.pop());
  }
  return turlar;
}

/** Olimpiya (nokaut) tizimining birinchi turi: kuchlilar bir-biridan uzoqqa joylanadi */
export function nokautBoshi(idlar) {
  let orin = [0];
  while (orin.length < idlar.length) { const n = orin.length * 2; orin = orin.flatMap((x) => [x, n - 1 - x]); }
  const j = [];
  for (let i = 0; i < orin.length; i += 2) {
    const a = idlar[orin[i]], b = idlar[orin[i + 1]] ?? null;
    if (b === null) j.push({ a, b, n: [1, 0], oyinlar: [] });
    else j.push((i / 2) % 2 ? yangi(b, a) : yangi(a, b));
  }
  return j;
}

export const golib = (j) => (j.n[0] > j.n[1] ? j.a : j.n[1] > j.n[0] ? j.b : null);
export const maglub = (j) => (j.b ? (golib(j) === j.a ? j.b : golib(j) === j.b ? j.a : null) : null);

/** Nokautning keyingi turi; final o'tgan bo'lsa null */
export function nokautKeyingi(turlar) {
  const oldin = turlar.at(-1).juftlar.filter((j) => !j.uchinchi);
  if (oldin.length === 1) return null;
  const j = [];
  const qosh = (x, y, qosh = {}) => {
    if (!x && !y) return j.push({ a: null, b: null, n: [0, 0], oyinlar: [], ...qosh });
    if (!x || !y) return j.push({ a: x || y, b: null, n: [1, 0], oyinlar: [], ...qosh });
    // Oldingi turda qora o'ynagan bo'lsa endi oq oladi
    const xQora = oldin.some((k) => k.b === x);
    j.push({ ...(xQora ? yangi(x, y) : yangi(y, x)), ...qosh });
  };
  for (let i = 0; i < oldin.length; i += 2) qosh(golib(oldin[i]), golib(oldin[i + 1]));
  if (oldin.length === 2) {
    const [x, y] = oldin.map(maglub);
    if (x || y) qosh(x, y, { uchinchi: true });
  }
  return j;
}

/** Yakuniy yoki joriy jadval, o'rinlar bo'yicha tartiblangan */
export function jadval(tizim, turlar, qatnashchilar) {
  const haqiqiy = turlar.map((t) => ({ juftlar: t.juftlar.filter((j) => j.a) }));
  const t = tarix(haqiqiy, qatnashchilar.map((q) => q.id));
  const q = [...t.values()];
  const och = (id) => t.get(id).ochko;
  for (const o of q) {
    o.buxgolts = o.raqib.reduce((s, id) => s + och(id), 0);
    o.berger = 0;
    for (const n of o.natijalar) if (n?.raqib && n.ochko) o.berger += n.ochko * och(n.raqib);
  }
  const r = new Map(qatnashchilar.map((x) => [x.id, x]));
  const daraja = new Map();
  if (tizim === 'nokaut') {
    haqiqiy.forEach((tur, i) => {
      const final = turlar[i].juftlar.filter((j) => !j.uchinchi).length === 1;
      for (const j of tur.juftlar) for (const id of [j.a, j.b]) if (id) {
        const yutdi = j.n && golib(j) === id;
        // 3-o'rin uchun o'yin finaldan past turadi
        const d = j.uchinchi ? i + (yutdi ? 0.5 : 0.25) : i + (final ? 1 : 0) + (yutdi ? 1 : 0);
        daraja.set(id, Math.max(d, j.uchinchi ? d : daraja.get(id) ?? 0));
      }
    });
  }
  const asos = tizim === 'aylanma' ? ['ochko', 'berger', 'galaba'] : ['ochko', 'buxgolts', 'berger', 'galaba'];
  q.sort((x, y) => {
    if (tizim === 'nokaut') { const d = (daraja.get(y.id) ?? 0) - (daraja.get(x.id) ?? 0); if (d) return d; }
    for (const k of asos) if (y[k] !== x[k]) return y[k] - x[k];
    return r.get(y.id).reyting - r.get(x.id).reyting || (x.id < y.id ? -1 : 1);
  });
  return q.map((o, i) => ({ orin: i + 1, ...o }));
}

/** Maktablar jamoaviy hisobi: har maktabdan eng yaxshi 3 o'yinchi ochkosi */
export function maktablar(jadvalQatorlari, maktabi, nechta = 3) {
  const m = new Map();
  for (const q of jadvalQatorlari) {
    const k = maktabi(q.id);
    if (!m.has(k)) m.set(k, { maktab: k, ochko: 0, soni: 0, engYaxshi: q.orin });
    const x = m.get(k);
    if (x.soni++ < nechta) x.ochko += q.ochko;
  }
  return [...m.values()].sort((a, b) => b.ochko - a.ochko || a.engYaxshi - b.engYaxshi);
}
