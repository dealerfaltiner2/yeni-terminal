// v15.21 Derinlik → Algı notu: özet, liste seçimi, robot yazma/okuma (D1 taklidi)
import { derinSum, derinSumAll, derinPick, derinPost, derinNow, derinList, DERIN_N, derinKarneCalc, derinGrp, derinSigPick } from '../worker/src/derin.js';
let bad = 0; const ok = (n, c, x) => { console.log((c ? '✓ ' : '✗ ') + n + (c ? '' : ' — ' + JSON.stringify(x))); if (!c) bad++; };
const lv = (p0, st, q) => Array.from({ length: 10 }, (_, i) => [+(p0 + st * i).toFixed(2), q[i] ?? 1000]);
// alıcı ağır: alış kademeleri büyük
const a1 = derinSum(lv(10, -0.01, [50000, 40000, 30000, 20000, 10000]), lv(10.01, 0.01, [5000, 5000, 5000, 5000, 5000]));
ok('alıcı ağır → o5 > 0,25', a1 && a1.o5 > 0.25 && a1.bt > a1.at, a1);
const s1 = derinSum(lv(10, -0.01, [5000, 5000, 5000, 5000, 5000]), lv(10.01, 0.01, [50000, 40000, 30000, 20000, 10000]));
ok('satıcı ağır → o5 < −0,25', s1 && s1.o5 < -0.25, s1);
ok('spread %', Math.abs(a1.sp - 0.1) < 0.01, a1.sp);
const w = derinSum(lv(10, -0.01, []), lv(10.01, 0.01, [1000, 1000, 80000]));   // 3. satış kademesinde 800 bin TL
ok('satış duvarı (≥500 bin TL ve ortancanın 3 katı)', w.wa === 1 && w.wb === 0, w);
ok('küçük emir duvar sayılmaz', derinSum(lv(10, -0.01, []), lv(10.01, 0.01, [1000, 1000, 9000])).wa === 0);
ok('boş taraf → null', derinSum([], lv(10, 0.01, [])) === null);
const all = derinSumAll({ s: { GARAN: { b: [[100, 10]], a: [[100.1, 10]] }, 'kötü<x>': { b: [[1, 1]], a: [[2, 1]] } } });
ok('geçersiz kod atılır', Object.keys(all).join() === 'GARAN', all);
// liste seçimi
const p = derinPick([{ s: 'SASA', stage: 'hazir', sc: 50 }, { s: 'JANTS', stage: 'ates', sc: 40 }, { s: 'ASELS', stage: '', sc: 90 }], ['TUPRS', 'JANTS'], ['THYAO'], ['AKBNK', 'GARAN', 'THYAO'], 6);
ok('sıra: elle → ateşleme → hazır → diğer radar → bugünkü sinyal → BIST 30; tekrar yok; sınır', p.join() === 'THYAO,JANTS,SASA,ASELS,TUPRS,AKBNK', p);
// robot yazma/okuma
const M = {}, T = [];
const env = { BT: { prepare: q => ({ bind: (...a) => ({ run: async () => { if (/INTO derin/.test(q)) T.push(a); else if (/derin_now/.test(q)) M.derin_now = a[0]; },
  first: async () => (a[0] in M ? { v: M[a[0]] } : null), all: async () => ({ results: [{ sym: 'KONTR' }] }) }),
  first: async () => (/derin_now/.test(q) && M.derin_now ? { v: M.derin_now } : null) }) } };
const json = (o, st) => ({ o, st: st || 200 });
const body = JSON.stringify({ v: 1, src: 'matriks', t: 1, s: { GARAN: { b: lv(100, -0.1, [9000]), a: lv(100.1, 0.1, [100]) } } });
const req = { method: 'POST', text: async () => body };
const r1 = await derinPost(req, env, new URL('https://x/derin?d=2026-12-01&m=601&n=1'), json);
ok('yazma: ham satır + özet', r1.o.ok && r1.o.n === 1 && T.length === 1 && JSON.parse(M.derin_now).s.GARAN.o5 > 0, r1);
ok('gün/dakika eksik → 400', (await derinPost(req, env, new URL('https://x/derin?d=x&m=1'), json)).st === 400);
const r2 = await derinNow(env, json, false);
ok('okuma: son özet', r2.o.ok && r2.o.s.GARAN && r2.o.m === 601, r2);
ok('üyeye boş', Object.keys((await derinNow(env, json, true)).o.s).length === 0);
M.algi_rows = JSON.stringify({ rows: [{ s: 'SASA', stage: 'ates' }] }); M.idx_list = JSON.stringify({ x30: Array.from({ length: 30 }, (_, i) => 'X' + String.fromCharCode(65 + i % 26) + i) });
const l = await (await derinList(env)).text();
ok('liste: varsayılan ' + DERIN_N + ' hisse, radar + bugünkü sinyal önde', l.split(',').length === DERIN_N && l.startsWith('SASA,KONTR'), l);
M.derin_n = '3'; ok('meta derin_n ile sayı değişir', (await (await derinList(env)).text()).split(',').length === 3);
// v15.24 derinlik karnesi
const kc = derinKarneCalc([
  { dp: { o5: 0.4, wa: 0 }, done: 1, o31: 1 }, { dp: { o5: 0.3, wa: 1 }, done: 1, o31: 2 }, { dp: { o5: 0.1, wa: 0 }, done: 1, o31: 0, rc: 0.5 },
  { dp: { o5: -0.5, wa: 1 }, done: 1, o31: 2 }, { dp: null, done: 0 }, { dp: null, done: 1, o31: 1, tg: 1 }]);
ok('karne: gruplar', kc.gr.alici.n === 2 && kc.gr.alici.h === 1 && kc.gr.alici.s === 1 && kc.gr.alici.isa === 50 && kc.gr.alici.ort === 1, kc.gr.alici);
ok('karne: dengede gün sonu, satıcı stop, yok + bekleyen', kc.gr.denge.ort === 0.5 && kc.gr.satici.s === 1 && kc.gr.yok.n === 2 && kc.gr.yok.b === 1 && kc.gr.yok.h === 1, kc.gr);
ok('karne: duvar ayrımı ve sayı', kc.duvar.duvar.n === 2 && kc.duvar.duvarsiz.n === 2 && kc.n === 6 && kc.dp === 4, kc);
ok('grup eşikleri', derinGrp(0.25) === 'alici' && derinGrp(-0.25) === 'satici' && derinGrp(0) === 'denge' && derinGrp(null) === 'yok');
// v15.25 derinlik sinyali
const P = { A: { o5: 0.4, wa: 0, sp: 0.1 }, B: { o5: 0.4, wa: 0, sp: 0.1 }, C: { o5: 0.1, wa: 0, sp: 0.1 }, D: { o5: 0.5, wa: 0, sp: 0.1 } };
const C = { A: { o5: 0.35, wa: 0, sp: 0.1 }, B: { o5: 0.5, wa: 1, sp: 0.1 }, C: { o5: 0.6, wa: 0, sp: 0.1 }, D: { o5: 0.5, wa: 0, sp: 0.1 } };
const PR = { A: { bid: 10, ask: 10.01 }, B: { bid: 10, ask: 10.01 }, C: { bid: 10, ask: 10.01 }, D: { bid: 10, ask: 10.01 } };
const CR = { A: { bid: 10.01, ask: 10.02 }, B: { bid: 10.01, ask: 10.02 }, C: { bid: 10.01, ask: 10.02 }, D: { bid: 10, ask: 10.01 } };
const sp = derinSigPick(P, C, [], PR, CR);
ok('derinlik sinyali: 2 dk alıcı ağır + duvarsız + fiyat adımı (A); duvarlı (B), tek dakika (C), fiyat yerinde (D) yok', sp.map(x => x.sym).join() === 'A' && sp[0].px === 10.02, sp);
ok('derinlik sinyali: hisseye günde bir', derinSigPick(P, C, ['A'], PR, CR).length === 0);
if (bad) { console.log('DERİNLİK: ' + bad + ' HATA'); process.exit(1); } else console.log('DERİNLİK: hepsi geçti');
