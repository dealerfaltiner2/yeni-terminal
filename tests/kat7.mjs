// v15.28 EMA KATMAN — tek kart: index.html çekirdeği (k7Step) verilen ENF Katman motoruyla (tests/data/katman-engine.mjs) olay olay birebir mi + kart birleştirme + sunucu
import fs from 'fs';
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const h = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const a = h.indexOf('const K7_P='), b = h.indexOf('/*K7CORE-END*/');
const M = new Function(h.slice(a, b) + '\nreturn {k7Step,k7New,k7Rows,k7Vals,k7Kart,KE,K7_TF};')();
// Karşılaştırma motoru: tek bilerek fark (giriş fiyatı = o anki 1 dk kapanışı) uygulanır; satırlar bulunamazsa test düşer
let src = fs.readFileSync(new URL('./data/katman-engine.mjs', import.meta.url), 'utf8');
for (const [o, n] of [['const entryC = curCls[1];', 'const entryC = close1;'], ['const cl5 = m5.c[k];', 'const cl5 = bars1[k].c;']]) { if (src.split(o).length !== 2) ok(false, 'yama yeri yok: ' + o); src = src.replace(o, n); }
const E = await import('data:text/javascript;base64,' + Buffer.from(src).toString('base64'));
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function gen(seed, days, miss) { const r = rng(seed), g = () => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(6.28318 * r()), o = []; let p = 100, dr = 0; const d0 = Date.UTC(2026, 8, 7) / 1e3;
  for (let d = 0; d < days; d++) { if (d % 7 > 4) continue; p *= 1 + g() * .006; for (let m = 0; m < 490; m++) { if (m % 60 === 0) dr = g() * .00012; const op = p; p *= 1 + dr + g() * .0009; if (r() < miss) continue;
    o.push({ t: d0 + d * 86400 + 7 * 3600 + m * 60, o: op, h: Math.max(op, p) * (1 + r() * .0004), l: Math.min(op, p) * (1 - r() * .0004), c: p, v: Math.round(1000 * (1 + r() * 2) * (1 + Math.abs(p / op - 1) * 1500)) }); } } return o; }
const cs = B => B.map(x => ({ time: x.t, open: x.o, high: x.h, low: x.l, close: x.c, volume: x.v }));
const f8 = x => (x == null ? 'y' : (+x).toFixed(8)), N = { kt1: 0, kt5: 0, kts: 0 }, H = { kt1: 0, kt5: 0, kts: 0 }, bad = { kt1: 0, kt5: 0, kts: 0 };
for (let sd = 1; sd <= 24; sd++) {
  const b1 = gen(sd, 25, sd % 3 === 0 ? .1 : 0), ag = E.katmanFull.aggregate, b5 = ag(b1, 5), b60 = ag(b1, 60);
  const tf = { 15: ag(b1, 15), 30: ag(b1, 30), 60: b60, 120: ag(b60, 120), 240: ag(b60, 240) }, all = { 1: b1, 5: b5, 20: ag(b5, 20), ...tf };
  const R = {}; for (const [k, sec] of M.K7_TF) R[k] = M.k7Rows(cs(all[k]), sec, k === '1' || k === '5');
  for (const s of ['kt1', 'kt5', 'kts']) {
    const ref = s === 'kts' ? E.katmanS.simulate(b1, { native: { b5, tf } }) : E.katmanFull.simulate(b1, { mode: s === 'kt1' ? 'dip' : '5dk', native: { b5, tf } });
    const st = M.k7New(), mine = []; for (const r of R['1']) for (const e of M.k7Step(st, s, M.k7Vals(R, r))) { if (e.k === 'cikis') { mine.push([(e.et / 1000 - 60), f8(e.px), (e.t / 1000 - 60), f8(e.xpx), e.why === 'stop' ? 1 : 0, e.n].join('|')); H[s] += e.n; } }
    // Katman-S motoru son hedefte de sayacı artırır; ikisinde de 'hits' = alınan hedef
    const rf = ref.trades.map(t => [t.entryT, f8(t.entryPx), t.exitT, f8(t.exitPx), t.reason === 'stop' ? 1 : 0, t.hits].join('|'));
    N[s] += rf.length; if (rf.join('\n') !== mine.join('\n')) { bad[s]++; if (bad[s] === 1) { const i = rf.findIndex((x, j) => x !== mine[j]); console.log('  ilk fark', s, sd, rf[i], '≠', mine[i]); } }
    const lv = ref.live; if (!!lv !== st.inPos || (lv && (f8(lv.entryPx) !== f8(st.entryPx) || f8(lv.stopPx) !== f8(st.stopPx) || f8(lv.tgtPx) !== f8(st.tgtJ >= 0 ? st.c200[st.tgtJ] : null)))) bad[s]++;
  }
}
for (const [s, ad] of [['kt1', 'Dip dönüşü'], ['kt5', '5 dk kesişim'], ['kts', 'Katman-S']]) ok(!bad[s] && N[s] > 10, ad + ': verilen motorla birebir (24 seri, ' + N[s] + ' işlem, ' + H[s] + ' hedef; giriş, stop, hedef, çıkış)');
{ const B = gen(3, 6, 0), x = E.score(B, { aN: 12, mF: 8, mS: 17 }), y = M.KE.score(B, { aN: 12, mF: 8, mS: 17 }); ok(x.join() === y.join(), '24 şart puanı verilen motorla aynı'); }
{ const B = gen(4, 6, 0); B[500].v = undefined; const r = M.k7Rows(cs(B), 60, true); ok(r.slice(1500).some(z => z.sc >= 18), 'tek mumda hacim eksikse sonraki puanlar bozulmuyor'); }
// --- tek kart ---
{ const K = {}; const g = (t, px) => ({ k: 'giris', t, px, pu: 19 });
  ok(M.k7Kart(K, 'kt5', 'GARAN', g(1, 100)).k === 'ac' && M.k7Kart(K, 'kts', 'GARAN', g(2, 101)) === null && Object.keys(K).length === 1 && K.GARAN.px === 100 && Object.keys(K.GARAN.sis).join() === 'kt5,kts', 'ikinci sistem yeni kart açmaz, onay ekler; giriş fiyatı ilk sisteminki');
  ok(M.k7Kart(K, 'kts', 'GARAN', { k: 'cikis' }) === null && K.GARAN && Object.keys(K.GARAN.sis).join() === 'kt5', 'onaylayan sistem çıkınca yalnız onayı düşer');
  ok(M.k7Kart(K, 'kt5', 'GARAN', { k: 'cikis' }).k === 'kapa' && !K.GARAN, 'kartı açan sistem çıkınca kart kapanır');
  ok(M.k7Kart(K, 'kt1', 'GARAN', { k: 'cikis' }) === null, 'kartı olmayan çıkış yok sayılır'); }
// --- sunucu ---
const { kat7Set, kat7Get } = await import('../worker/src/kat7.js');
const db = { v: null, prepare() { const self = this; return { bind(...x) { return { run: async () => { self.v = x[0]; } }; }, first: async () => (self.v ? { v: self.v } : null) }; } };
const json = (o, s) => ({ o, s: s || 200 }), P = { src: 'kt5', sym: 'GARAN', t: 1, px: 100, stop: 99, j: 2, lt: 5 };
let res = await kat7Set({ text: async () => JSON.stringify({ d: '2026-12-22', kart: [{ ...P, sis: ['kt5', 'kts', 'x'], pu: 19, lay: [1, -1, 0, 5, 1, 1], rec: 'kat3' }], pos: [P, { ...P, src: 'kts' }, { src: 'algi', sym: 'X' }], done: [] }) }, { BT: db }, json);
ok(res.o.ok && res.o.n === 2, 'kat7-set: yalnız üç sistemin kayıtları alınır');
res = await kat7Get({ BT: db }, json, false); const k = res.o.kart[0]; ok(res.o.kart.length === 1 && k.sis.join() === 'kt5,kts' && k.pu === 19 && k.rec === 'kat3' && k.lay.join() === '1,-1,0,1,1,1' && res.o.pos[0].lt === 5, 'kat7: tek kart + sistem durumları geri okunur');
await kat7Set({ text: async () => JSON.stringify({ d: '2026-12-22', pos: [P, { ...P, src: 'kt1', t: 0 }], done: [] }) }, { BT: db }, json); res = await kat7Get({ BT: db }, json, false);
const i0 = h.indexOf('function k7Eski('), esk = new Function(h.slice(i0, h.indexOf('\n', i0)) + '\nreturn k7Eski')()(res.o.pos);
ok(res.o.kart === null && esk.length === 1 && esk[0].src === 'kt1' && esk[0].sis.join() === 'kt1,kt5', 'motor eski sürümdeyken açık işlemler yine hisse başına tek kart');
res = await kat7Get({ BT: db }, json, true); ok(!res.o.pos.length && !res.o.kart.length, 'üyeye boş');
if (fail) { console.log(fail + ' hata'); process.exit(1); }
