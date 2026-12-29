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
