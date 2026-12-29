// Grafik çizimlerinde dokunma isabeti (saf geometri; test/ind.mjs ile denetlenir)
// e: çizimin ekran noktaları { k, ax, ay, bx, by, pw }; x, y: dokunulan nokta. Dönüş: 'a' | 'b' | 'govde' | null
export const TUT = 24;   // tutamaç yarıçapı (parmakla kolay tutulsun)
export const YAKIN = 16; // çizgiye yakınlık

export function dogruMesafe(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  let t = l2 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0; t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function isabet(e, x, y, fib = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]) {
  if (e.ax == null || e.ay == null) return null;
  const yakin = (px, py) => Math.hypot(x - px, y - py) <= TUT;
  if (e.k === 'hline') return Math.abs(y - e.ay) <= YAKIN && x >= 0 && x <= e.pw ? 'a' : null;
  if (e.bx == null || e.by == null) return null;
  if (yakin(e.bx, e.by)) return 'b';
  if (yakin(e.ax, e.ay)) return 'a';
  const x0 = Math.min(e.ax, e.bx), x1 = Math.max(e.ax, e.bx), y0 = Math.min(e.ay, e.by), y1 = Math.max(e.ay, e.by);
  if (e.k === 'trend') return dogruMesafe(x, y, e.ax, e.ay, e.bx, e.by) <= YAKIN ? 'govde' : null;
  if (e.k === 'rect' || e.k === 'olc') return x >= x0 - YAKIN && x <= x1 + YAKIN && y >= y0 - YAKIN && y <= y1 + YAKIN ? 'govde' : null;
  if (e.k === 'fib') {
    if (x < x0 - YAKIN || x > Math.max(x1, e.pw) + YAKIN) return null;
    if (y >= y0 && y <= y1) return 'govde';
    return fib.some(f => Math.abs(y - (e.by + (e.ay - e.by) * f)) <= YAKIN) ? 'govde' : null;
  }
  return null;
}
