// Gösterge hesapları: bilinen değerlerle denetim
import { ema, vwap, rsi, macd } from '../src/ind.js';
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
if (bad) { console.log('HATA: ' + bad); process.exit(1); } else console.log('GÖSTERGELER GEÇTİ');
