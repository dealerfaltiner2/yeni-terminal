// Grafik çizimleri: araç listesi ve dokunma isabeti (saf geometri; test/ind.mjs ile denetlenir)
// e: çizimin ekran noktaları { k, ax, ay, bx, by, cx, cy, pw, ph }; x, y: dokunulan nokta. Dönüş: 'a' | 'b' | 'c' | 'govde' | null
export const TUT = 24;   // tutamaç yarıçapı (parmakla kolay tutulsun)
export const YAKIN = 16; // çizgiye yakınlık
export const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];
export const FIBU = [0, 0.618, 1, 1.272, 1.618, 2, 2.618];

// sol çubuktaki araç grupları
export const GRUPLAR = [
  { k: 'cizgi', ad: 'Çizgiler', a: [['trend', 'Trend çizgisi'], ['isin', 'Işın'], ['hline', 'Yatay çizgi'], ['hisin', 'Yatay ışın'], ['vline', 'Dikey çizgi'], ['kanal', 'Paralel kanal']] },
  { k: 'fib', ad: 'Fibonacci', a: [['fib', 'Fibonacci düzeltme'], ['fibu', 'Fibonacci uzatma'], ['tirmik', 'Pitchfork']] },
  { k: 'sekil', ad: 'Şekiller', a: [['rect', 'Kutu'], ['ok', 'Ok']] },
  { k: 'poz', ad: 'Pozisyon', a: [['uzun', 'Uzun pozisyon'], ['kisa', 'Kısa pozisyon']] },
  { k: 'not', ad: 'Not', a: [['metin', 'Metin notu']] },
  { k: 'olc', ad: 'Ölç', a: [['olc', 'Ölçüm cetveli']] }
];
export const ADI = Object.fromEntries(GRUPLAR.flatMap(g => g.a));
// tek dokunuşla konan araçlar (sürükleme gerekmez)
export const TEK = new Set(['hline', 'hisin', 'vline', 'metin']);

export function dogruMesafe(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}
// a→b doğrusunu ekranın kenarına kadar uzatır (ışın)
export function uzat(ax, ay, bx, by, pw) {
  if (bx === ax) return [bx, by];
  const x = bx > ax ? pw : 0; return [x, ay + (by - ay) * (x - ax) / (bx - ax)];
}
// Pitchfork: orta çizgi a'dan b–c ortasına; kollar b ve c'den paralel
export function tirmik(e) {
  const mx = (e.bx + e.cx) / 2, my = (e.by + e.cy) / 2, dx = mx - e.ax, dy = my - e.ay;
  const son = (x, y) => uzat(x, y, x + dx, y + dy, e.pw);
  return { orta: [[e.ax, e.ay], uzat(e.ax, e.ay, mx, my, e.pw)], ust: [[e.bx, e.by], son(e.bx, e.by)], alt: [[e.cx, e.cy], son(e.cx, e.cy)] };
}

export function isabet(e, x, y) {
  if (e.ax == null || e.ay == null) return null;
  const yakin = (px, py) => px != null && py != null && Math.hypot(x - px, y - py) <= TUT;
  if (e.k === 'hline') return Math.abs(y - e.ay) <= YAKIN && x >= 0 && x <= e.pw ? 'a' : null;
  if (e.k === 'hisin') { if (yakin(e.ax, e.ay)) return 'a'; return Math.abs(y - e.ay) <= YAKIN && x >= e.ax - YAKIN && x <= e.pw ? 'govde' : null; }
  if (e.k === 'vline') return Math.abs(x - e.ax) <= YAKIN ? 'a' : null;
  if (e.k === 'metin') return x >= e.ax - 8 && x <= e.ax + (e.tw || 60) + 8 && y >= e.ay - 22 && y <= e.ay + 8 ? 'govde' : null;
  if (e.bx == null || e.by == null) return null;
  if (e.cx != null && yakin(e.cx, e.cy)) return 'c';
  if (yakin(e.bx, e.by)) return 'b';
  if (yakin(e.ax, e.ay)) return 'a';
  const x0 = Math.min(e.ax, e.bx), x1 = Math.max(e.ax, e.bx), y0 = Math.min(e.ay, e.by), y1 = Math.max(e.ay, e.by);
  if (e.k === 'trend' || e.k === 'ok') return dogruMesafe(x, y, e.ax, e.ay, e.bx, e.by) <= YAKIN ? 'govde' : null;
  if (e.k === 'isin') { const [ex, ey] = uzat(e.ax, e.ay, e.bx, e.by, e.pw); return dogruMesafe(x, y, e.ax, e.ay, ex, ey) <= YAKIN ? 'govde' : null; }
  if (e.k === 'kanal') {
    const ox = e.cx - e.bx, oy = e.cy - e.by;
    if (dogruMesafe(x, y, e.ax, e.ay, e.bx, e.by) <= YAKIN || dogruMesafe(x, y, e.ax + ox, e.ay + oy, e.bx + ox, e.by + oy) <= YAKIN) return 'govde';
    // iki çizginin arası
    if (x < x0 || x > x1) return null;
    const t = (x - e.ax) / ((e.bx - e.ax) || 1), y1l = e.ay + t * (e.by - e.ay), y2l = y1l + oy;
    return y >= Math.min(y1l, y2l) && y <= Math.max(y1l, y2l) ? 'govde' : null;
  }
  if (e.k === 'tirmik') { const t = tirmik(e); return [t.orta, t.ust, t.alt].some(([p, q]) => dogruMesafe(x, y, p[0], p[1], q[0], q[1]) <= YAKIN) ? 'govde' : null; }
  if (e.k === 'uzun' || e.k === 'kisa') {
    const yy = [e.ay, e.by, e.cy].filter(v => v != null);
    return x >= x0 - YAKIN && x <= x1 + YAKIN && y >= Math.min(...yy) - YAKIN && y <= Math.max(...yy) + YAKIN ? 'govde' : null;
  }
  if (e.k === 'rect' || e.k === 'olc') return x >= x0 - YAKIN && x <= x1 + YAKIN && y >= y0 - YAKIN && y <= y1 + YAKIN ? 'govde' : null;
  if (e.k === 'fib' || e.k === 'fibu') {
    if (x < x0 - YAKIN || x > Math.max(x1, e.pw) + YAKIN) return null;
    const lv = e.k === 'fib' ? FIB.map(f => e.by + (e.ay - e.by) * f) : FIBU.map(f => e.ay + (e.by - e.ay) * f);
    if (e.k === 'fib' && y >= y0 && y <= y1) return 'govde';
    return lv.some(v => Math.abs(y - v) <= YAKIN) || dogruMesafe(x, y, e.ax, e.ay, e.bx, e.by) <= YAKIN ? 'govde' : null;
  }
  return null;
}
