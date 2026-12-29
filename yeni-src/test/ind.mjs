// Gösterge hesapları: bilinen değerlerle denetim
import { ema, vwap, rsi, macd, sma, boll, stochRsi, atr, supertrend, ichimoku, obv, pivot, vprofile } from '../src/ind.js';
let bad = 0; const ok = (ad, c) => { console.log((c ? '✓ ' : '✗ ') + ad); if (!c) bad++; };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const v = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const e3 = ema(v, 3);
ok('EMA ilk değer basit ortalama', e3[1] === null && near(e3[2], 2));
ok('EMA sonraki değer', near(e3[3], 4 * 0.5 + 2 * 0.5));
ok('EMA doğrusal seride son değer n-1/2 geride', near(e3[9], 9));
const up = Array.from({ length: 30 }, (_, i) => 100 + i);
ok('RSI hep yükselen seride 100', rsi(up, 14)[29] === 100);
const zz = Array.from({ length: 60 }, (_, i) => 100 + (i % 2 ? 1 : -1));
const r = rsi(zz, 14)[59]; ok('RSI zikzakta 50 civarı', r > 40 && r < 60);
const up2 = Array.from({ length: 60 }, (_, i) => 100 + i * i / 10), m = macd(up2); ok('MACD hızlanan yükselişte artı, sinyal 34. mumdan', m.m[59] > 0 && m.sig[32] === null && m.sig[33] != null && m.h[59] > 0);
const day = 1767000000 - (1767000000 % 86400) - 10800 + 86400; // İstanbul gece yarısı
const b = [[day + 25200, 1, 12, 8, 10, 100], [day + 25500, 1, 22, 18, 20, 300], [day + 86400 + 25200, 1, 6, 4, 5, 10]];
const w = vwap(b);
ok('VWAP gün içi birikimli', near(w[0], 10) && near(w[1], (10 * 100 + 20 * 300) / 400));
ok('VWAP yeni günde sıfırlanır', near(w[2], 5));
ok('SMA', sma([1, 2, 3, 4], 2)[3] === 3.5 && sma([1, 2, 3, 4], 2)[0] === null);
const bb = boll(Array(25).fill(10)); ok('Bollinger düz seride bantlar ortada', bb.up[24] === 10 && bb.dn[24] === 10 && bb.mid[24] === 10);
const sr = stochRsi(Array.from({ length: 80 }, (_, i) => 100 + Math.sin(i / 3) * 5)); ok('Stok RSI 0-100 arası', sr.k.filter(x => x != null).every(x => x >= 0 && x <= 100) && sr.d[79] != null);
const fb = Array.from({ length: 40 }, (_, i) => [i * 60, 10, 11, 9, 10, 100]); ok('ATR sabit aralıkta 2', Math.abs(atr(fb, 14)[39] - 2) < 1e-9);
const ub = Array.from({ length: 60 }, (_, i) => [i * 60, 100 + i, 101 + i, 99 + i, 100.5 + i, 100]); const st = supertrend(ub); ok('Supertrend yükselişte yukarı ve fiyatın altında', st.dir[59] === 1 && st.line[59] < ub[59][4]);
const ic = ichimoku(ub); ok('Ichimoku bulut 26 mum ileride', ic.A.length === 86 && ic.A[85] != null && ic.B[85] != null && ic.ten[59] != null);
ok('OBV yükselişte artar', obv(ub)[59] === 5900);
const pb = [[day + 25200, 10, 12, 8, 11, 1], [day + 86400 + 25200, 11, 13, 10, 12, 1]]; const pv = pivot(pb); ok('Pivot önceki günden', Math.abs(pv.P - 31 / 3) < 1e-9 && Math.abs(pv.R1 - (2 * 31 / 3 - 8)) < 1e-9);
const vp = vprofile([[0, 1, 11, 10, 10.5, 1000], [60, 1, 15, 14, 14.5, 10]], 10); ok('Hacim profili POC en çok işlem gören fiyatta', vp.pocPx < 11.5 && vp.val <= vp.pocPx && vp.vah >= vp.pocPx);
if (bad) { console.log('HATA: ' + bad); process.exit(1); } else console.log('GÖSTERGELER GEÇTİ');
