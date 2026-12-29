// Grafik göstergeleri (saf hesap; test/ind.cjs ile denetlenir). Girdi: mumlar [t(sn), o, h, l, c, v]
export function ema(v, n) {
  const out = new Array(v.length).fill(null), k = 2 / (n + 1);
  let e = null, s = 0;
  for (let i = 0; i < v.length; i++) {
    if (i < n - 1) { s += v[i]; continue; }
    if (i === n - 1) { s += v[i]; e = s / n; } else e = v[i] * k + e * (1 - k);
    out[i] = e;
  }
  return out;
}

// VWAP: her İstanbul günü baştan başlar (tipik fiyat × hacim)
export function vwap(b) {
  const out = []; let day = '', pv = 0, vv = 0;
  for (const r of b) {
    const d = new Date((r[0] + 10800) * 1000).toISOString().slice(0, 10);
    if (d !== day) { day = d; pv = 0; vv = 0; }
    const tp = (r[2] + r[3] + r[4]) / 3, v = r[5] || 0;
    pv += tp * v; vv += v;
    out.push(vv > 0 ? pv / vv : tp);
  }
  return out;
}

// RSI (Wilder)
export function rsi(v, n = 14) {
  const out = new Array(v.length).fill(null);
  if (v.length <= n) return out;
  let g = 0, l = 0;
  for (let i = 1; i <= n; i++) { const d = v[i] - v[i - 1]; if (d > 0) g += d; else l -= d; }
  g /= n; l /= n;
  out[n] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  for (let i = n + 1; i < v.length; i++) {
    const d = v[i] - v[i - 1];
    g = (g * (n - 1) + Math.max(d, 0)) / n; l = (l * (n - 1) + Math.max(-d, 0)) / n;
    out[i] = l === 0 ? 100 : 100 - 100 / (1 + g / l);
  }
  return out;
}

// MACD 12/26/9: çizgi, sinyal, histogram
export function macd(v, f = 12, s = 26, g = 9) {
  const a = ema(v, f), b = ema(v, s);
  const m = v.map((_, i) => a[i] != null && b[i] != null ? a[i] - b[i] : null);
  const i0 = m.findIndex(x => x != null), sig = new Array(v.length).fill(null);
  if (i0 >= 0) { const e = ema(m.slice(i0), g); e.forEach((x, k) => { sig[i0 + k] = x; }); }
  return { m, sig, h: m.map((x, i) => x != null && sig[i] != null ? x - sig[i] : null) };
}

export function sma(v, n) {
  const out = new Array(v.length).fill(null);
  for (let i = n - 1; i < v.length; i++) {
    let s = 0, ok = true; for (let k = i - n + 1; k <= i; k++) { if (v[k] == null) { ok = false; break; } s += v[k]; }
    if (ok) out[i] = s / n;
  }
  return out;
}

// Bollinger 20, 2 standart sapma
export function boll(v, n = 20, m = 2) {
  const mid = sma(v, n), up = [], dn = [];
  for (let i = 0; i < v.length; i++) {
    if (mid[i] == null) { up.push(null); dn.push(null); continue; }
    let q = 0; for (let k = i - n + 1; k <= i; k++) q += (v[k] - mid[i]) ** 2;
    const sd = Math.sqrt(q / n); up.push(mid[i] + m * sd); dn.push(mid[i] - m * sd);
  }
  return { mid, up, dn };
}

// Stokastik RSI 14,14,3,3 (0–100)
export function stochRsi(v, rn = 14, sn = 14, kn = 3, dn = 3) {
  const r = rsi(v, rn), raw = new Array(v.length).fill(null);
  for (let i = 0; i < v.length; i++) {
    if (i < sn - 1 || r[i - sn + 1] == null) continue;
    let lo = Infinity, hi = -Infinity; for (let k = i - sn + 1; k <= i; k++) { lo = Math.min(lo, r[k]); hi = Math.max(hi, r[k]); }
    raw[i] = hi > lo ? Math.min(100, Math.max(0, (r[i] - lo) / (hi - lo) * 100)) : 50;
  }
  const k = sma(raw, kn); return { k, d: sma(k, dn) };
}

// ATR (Wilder)
export function atr(b, n = 14) {
  const out = new Array(b.length).fill(null); let a = null, s = 0;
  for (let i = 0; i < b.length; i++) {
    const [, , h, l, c] = b[i], pc = i ? b[i - 1][4] : c;
    const tr = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
    if (i < n) { s += tr; if (i === n - 1) { a = s / n; out[i] = a; } }
    else { a = (a * (n - 1) + tr) / n; out[i] = a; }
  }
  return out;
}

// Supertrend 10, 3: çizgi ve yön (1 yukarı, −1 aşağı)
export function supertrend(b, n = 10, m = 3) {
  const a = atr(b, n), line = new Array(b.length).fill(null), dir = new Array(b.length).fill(null);
  let fu = null, fl = null, d = 1;
  for (let i = 0; i < b.length; i++) {
    if (a[i] == null) continue;
    const hl2 = (b[i][2] + b[i][3]) / 2, c = b[i][4], pc = i ? b[i - 1][4] : c;
    const bu = hl2 + m * a[i], bl = hl2 - m * a[i];
    fu = fu == null || bu < fu || pc > fu ? bu : fu;
    fl = fl == null || bl > fl || pc < fl ? bl : fl;
    if (d === 1 && c < fl) d = -1; else if (d === -1 && c > fu) d = 1;
    dir[i] = d; line[i] = d === 1 ? fl : fu;
  }
  return { line, dir };
}

// Ichimoku 9/26/52: spanA ve spanB 26 mum ileri kaydırılmış dizilerdir (uzunluk b.length + 26)
export function ichimoku(b, t = 9, k = 26, s = 52) {
  const mid = (i, n) => { if (i < n - 1) return null; let h = -Infinity, l = Infinity; for (let j = i - n + 1; j <= i; j++) { h = Math.max(h, b[j][2]); l = Math.min(l, b[j][3]); } return (h + l) / 2; };
  const ten = b.map((_, i) => mid(i, t)), kij = b.map((_, i) => mid(i, k));
  const L = b.length + k, A = new Array(L).fill(null), B = new Array(L).fill(null);
  for (let i = 0; i < b.length; i++) { if (ten[i] != null && kij[i] != null) A[i + k] = (ten[i] + kij[i]) / 2; B[i + k] = mid(i, s); }
  const lag = new Array(b.length).fill(null); for (let i = k; i < b.length; i++) lag[i - k] = b[i][4];
  return { ten, kij, A, B, lag };
}

// OBV
export function obv(b) {
  let o = 0; return b.map((r, i) => { if (i) { if (r[4] > b[i - 1][4]) o += r[5] || 0; else if (r[4] < b[i - 1][4]) o -= r[5] || 0; } return o; });
}

// Klasik pivot: son mumun gününden önceki İstanbul gününün yüksek/düşük/kapanışı (günlükte bir önceki mum)
export function pivot(b, gunluk = false) {
  if (b.length < 2) return null;
  let H, Lo, C;
  if (gunluk) { const p = b[b.length - 2]; H = p[2]; Lo = p[3]; C = p[4]; }
  else {
    const day = r => new Date((r[0] + 10800) * 1000).toISOString().slice(0, 10);
    const son = day(b[b.length - 1]); let i = b.length - 1; while (i >= 0 && day(b[i]) === son) i--;
    if (i < 0) return null; const pd = day(b[i]); H = -Infinity; Lo = Infinity; C = b[i][4];
    for (; i >= 0 && day(b[i]) === pd; i--) { H = Math.max(H, b[i][2]); Lo = Math.min(Lo, b[i][3]); }
  }
  const P = (H + Lo + C) / 3;
  return { P, R1: 2 * P - Lo, S1: 2 * P - H, R2: P + (H - Lo), S2: P - (H - Lo), R3: H + 2 * (P - Lo), S3: Lo - 2 * (H - P) };
}

// Hacim profili: fiyat aralığına göre hacim, POC ve %70 değer alanı
export function vprofile(b, bins = 24) {
  if (!b.length) return null;
  let lo = Infinity, hi = -Infinity; for (const r of b) { lo = Math.min(lo, r[3]); hi = Math.max(hi, r[2]); }
  if (!(hi > lo)) return null;
  const w = (hi - lo) / bins, v = new Array(bins).fill(0);
  for (const r of b) {
    const a = Math.max(0, Math.min(bins - 1, Math.floor((r[3] - lo) / w))), z = Math.max(0, Math.min(bins - 1, Math.floor((r[2] - lo) / w))), per = (r[5] || 0) / (z - a + 1);
    for (let k = a; k <= z; k++) v[k] += per;
  }
  const tot = v.reduce((x, y) => x + y, 0); let poc = 0; v.forEach((x, k) => { if (x > v[poc]) poc = k; });
  let i = poc, j = poc, acc = v[poc];
  while (acc < tot * 0.7 && (i > 0 || j < bins - 1)) { const dn = i > 0 ? v[i - 1] : -1, up = j < bins - 1 ? v[j + 1] : -1; if (up >= dn) acc += v[++j]; else acc += v[--i]; }
  return { lo, hi, w, v, poc, vah: lo + (j + 1) * w, val: lo + i * w, pocPx: lo + (poc + 0.5) * w };
}
