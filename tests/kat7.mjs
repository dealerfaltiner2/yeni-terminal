// v15.22 KATMANLI EMA v7 (Pine) → JS: 15 sn adımı (k7Step), zaman dilimi değerleri (k7Rows/k7Vals) ve sunucu (kat7.js)
import fs from 'fs';
let fail = 0; const ok = (c, m) => { console.log((c ? '✓ ' : '✗ ') + m); if (!c) fail++; };
const h = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const a = h.indexOf('var ERKEN_MIN='), b = h.indexOf('function erkenStarOf'), c = h.indexOf('/*K7CORE*/'), d = h.indexOf('/*K7CORE-END*/');
const pre = "const K7_P={aiMin:14,dipBars:12,maxStop:1.5,gapTarget:2.0,tpMin:0.3,gapEntry:0.5,cross50Bars:12};const K7_TFN=['1 dk','5 dk','15 dk','20 dk','30 dk','1 sa','2 sa','4 sa'];";
const M = new Function(h.slice(a, b) + '\n' + pre + h.slice(c, d) + '\nreturn {erkenCalc,k7Step,k7New,k7Rows,k7Vals,k7At};')();
const { k7Step, k7New, k7Rows, k7Vals } = M;
// --- elle kurulmuş değerlerle kurallar ---
const V0 = () => ({ e20: [10, 10, 10, 10, 10, 10, 10, 10], e200: [9.9, 9.95, 10.3, 10.5, 10.7, 10.9, 11.2, 11.5], erk: [true, true, false, false, false, false, false, false], cls: [10.05, 9.9, 0, 0, 0, 0, 0, 0], prep1: true, prep30: true, e50x5: 9, e200x5: 9.5 });
let st = k7New(), T = Date.UTC(2026, 10, 30, 8, 0, 0), ev;
const step = (V, hi, src = 'kt1') => { const e = k7Step(st, src, { t: T, hi: hi || V.cls[0], lo: V.cls[0] }, V); T += 15000; return e; };
// 1) silah yokken giriş yok (5 dk kapanış EMA20 üstünde)
let V = V0(); V.cls[1] = 10.1; ev = step(V); ok(!ev.length && !st.dip, 'kt1: 5 dk kapanış EMA20 üstündeyken silah yok, giriş yok');
// 2) 5 dk kapanış EMA20 altına İLK inişte silahlanır → aynı adımda tetik şartları tamsa giriş
V = V0(); ev = step(V); ok(ev.length === 1 && ev[0].k === 'giris' && ev[0].px === 10.05 && ev[0].stop === 9.9, 'kt1: dip silahı + 1 dk ERKEN AL + EMA20 üstü → GİRİŞ 10,05 · stop 1 dk EMA200 9,9');
ok(st.tgtJ === 2 && ev[0].tgt === 10.3, 'hedef: girişin üstündeki ilk EMA200 (katmana uzaklık ≥%2) → 15 dk EMA200 10,3');
// 3) takip stop yalnız yukarı
V = V0(); V.e200[0] = 9.95; V.cls[0] = 10.1; step(V); ok(st.stopPx === 9.95, 'stop 1 dk EMA200 ile yukarı taşındı');
V = V0(); V.e200[0] = 9.9; V.cls[0] = 10.1; step(V); ok(st.stopPx === 9.95, 'stop aşağı inmez');
// 4) 15 sn tepe hedefe değince hedef alınır, işlem açık kalır, hedef bir üst EMA200'e geçer
V = V0(); V.e200[0] = 9.95; V.cls[0] = 10.2; ev = step(V, 10.31);
ok(ev.length === 1 && ev[0].k === 'hedef' && st.inPos && st.hitN === 1 && st.tgtJ === 3, 'hedef alındı → işlem açık, yeni hedef 20 dk EMA200');
// 5) 1 dk kapanış stop altında → çıkış
V = V0(); V.e200[0] = 9.95; V.cls[0] = 9.94; ev = step(V);
ok(ev.length === 1 && ev[0].k === 'cikis' && ev[0].why === 'stop' && !st.inPos && Math.abs(ev[0].pnl - (9.94 / 10.05 - 1) * 100) < 1e-9, 'stop: 1 dk kapanış takip stopun altında → çıkış, sonuç kapanıştan');
// 6) çıkıştan sonra 1 dk EMA20/200 yukarı kesişimi olmadan yeni giriş yok
st.below5 = false; V = V0(); ev = step(V); ok(!ev.length && !st.reOK, 'çıkış sonrası kesişim yokken yeni giriş yok');
V = V0(); V.e20[0] = 9.8; step(V); V = V0(); V.cls[1] = 10.1; ev = step(V);
ok(st.reOK && ev.length === 1 && ev[0].k === 'giris', '1 dk EMA20 EMA200\'ü yukarı kesince yeniden giriş serbest');
// 7) risk sınırı: giriş→stop %1,5'ten büyükse giriş yok
st = k7New(); V = V0(); V.e200[0] = 9.8; V.cls[0] = 10.05; ev = step(V); ok(!ev.length, 'risk %2,5 > %1,5 → giriş yok');
// 8) silah 12 adet 5 dk mum (1 saat) sonra kapanır
st = k7New(); V = V0(); V.prep30 = false; step(V); ok(st.dip, 'silahlandı'); for (let i = 0; i < 241; i++) step(V); ok(!st.dip, '1 saat sonra silah kapandı');
// 9) son hedef alınırsa kapanır
st = k7New(); V = V0(); V.e200 = [9.9, 9.95, 10.3, 0, 0, 0, 0, 0]; ev = step(V); ok(ev[0] && ev[0].k === 'giris' && st.tgtJ === 2, 'tek hedef');
V = V0(); V.e200 = [9.9, 9.95, 10.3, 0, 0, 0, 0, 0]; V.cls[0] = 10.2; ev = step(V, 10.35); ok(ev.length === 1 && ev[0].k === 'cikis' && ev[0].why === 'hedef' && ev[0].xpx === 10.3, 'son hedef alındı → kapanış hedef fiyatından');
// 10) kt5: 5 dk EMA50/200 kesişimi son 1 saatte + 5 dk ERKEN AL → giriş 5 dk kapanışından
st = k7New(); V = V0(); V.cls[1] = 10.02; V.e200[1] = 9.95; ev = step(V, 0, 'kt5'); ok(!ev.length, 'kt5: kesişim yokken giriş yok');
V = V0(); V.cls[1] = 10.02; V.e50x5 = 9.6; ev = step(V, 0, 'kt5'); ok(ev.length === 1 && ev[0].px === 10.02 && ev[0].stop === 9.9, 'kt5: EMA50 EMA200\'ü yukarı kesti → GİRİŞ 5 dk kapanışı 10,02');
st = k7New(); V = V0(); V.e50x5 = 9; step(V, 0, 'kt5'); V.e50x5 = 9.6; V.prep1 = false; step(V, 0, 'kt5'); for (let i = 0; i < 241; i++) step(V, 0, 'kt5'); V.prep1 = true; ev = step(V, 0, 'kt5');
ok(!ev.length, 'kt5: kesişimden 1 saat sonra giriş yok');
// --- zaman dilimi değerleri: yalnız E anında KAPANMIŞ son mum, değerler 2 haneye yuvarlı ---
const mk = (sec, n, t0) => Array.from({ length: n }, (_, i) => { const p = 10 + Math.sin(i / 7) * 0.3 + i * 0.001; return { time: t0 + i * sec, open: p - 0.01, high: p + 0.02, low: p - 0.03, close: p, volume: 1000 + (i % 13) * 300 }; });
const t0 = Math.floor(Date.UTC(2026, 10, 30, 7, 0, 0) / 1000), cs1 = mk(60, 300, t0 - 200 * 60);
const R1 = k7Rows(cs1, 60, new Map(), 1e12);
const E = t0 + 30 * 60 + 15, r = M.k7At(R1, E);
ok(r && r.end <= E && r.t === t0 + 29 * 60 && Math.round(r.e20 * 100) === r.e20 * 100, 'E anında kapanmış son 1 dk mum seçildi, EMA 2 haneye yuvarlı');
const Vx = k7Vals({ '1': R1 }, E); ok(Vx.e200[0] === r.e200 && Vx.e200[3] === 0 && Vx.prep30 === false, 'eksik zaman dilimi 0 / hazırlık yok');
// --- sunucu ---
const { kat7Set, kat7Get } = await import('../worker/src/kat7.js');
const db = { v: null, prepare(q) { const self = this; return { bind(...x) { return { run: async () => { self.v = x[0]; }, first: async () => null }; }, first: async () => (self.v ? { v: self.v } : null) }; } };
const json = (o, s) => ({ o, s: s || 200 });
let res = await kat7Set({ text: async () => JSON.stringify({ d: '2026-11-30', pos: [{ src: 'kt1', sym: 'GARAN', t: 1, px: 100, stop: 99, j: 2, lt: 5 }, { src: 'algi', sym: 'X' }], done: [] }) }, { BT: db }, json);
ok(res.o.ok && res.o.n === 1, 'kat7-set: yalnız kt1/kt5 kayıtları alınır');
res = await kat7Get({ BT: db }, json, false); ok(res.o.pos.length === 1 && res.o.pos[0].j === 2 && res.o.pos[0].lt === 5, 'kat7: açık işlem geri okunur (hedef, son işlenen mum)');
res = await kat7Get({ BT: db }, json, true); ok(res.o.pos.length === 0, 'üyeye boş');
if (fail) { console.log(fail + ' hata'); process.exit(1); }
