// Mikro motorun bağlamı (v15.26): Pusula sunucusunun /bars yolundan 15 dk ve 4 sa mumlar → EMA 20/50, 4 sa yön; BIST 100 1 dk → son 5 dk %.
// Hisse başına 5 dakikada bir, BIST 100 dakikada bir. Hata olursa eski değer kalır (bağlam yoksa motor sinyal vermez, yalnız kayıt sürer).
const ema = (a, n) => { if (a.length < n) return null; const k = 2 / (n + 1); let e = a.slice(0, n).reduce((x, y) => x + y, 0) / n; for (let i = n; i < a.length; i++) e = a[i] * k + e * (1 - k); return e; };

export function ctxCalc(b15, b240) {
  const c15 = (b15 || []).map(b => b[4]).filter(x => x > 0), c4 = (b240 || []).map(b => b[4]).filter(x => x > 0);
  const e20 = ema(c15, 20), e50 = ema(c15, 50);
  let h4 = 0;
  if (c4.length >= 21) { const a = ema(c4, 20), p = ema(c4.slice(0, -3), 20), l = c4[c4.length - 1]; if (a && p) h4 = l > a && a >= p ? 1 : l < a && a < p ? -1 : 0; }
  return e20 && e50 ? { ema20_15: e20, ema50_15: e50, h4 } : null;
}
export function idx5m(b1) { const c = (b1 || []).map(b => b[4]).filter(x => x > 0); if (c.length < 6) return null; return (c[c.length - 1] / c[c.length - 6] - 1) * 100; }

export class Context {
  constructor(base, own, log = () => {}) { this.base = base; this.own = own; this.log = log; this.c = new Map(); this.at = new Map(); this.ix = { v: null, at: 0 }; this.busy = false; this.err = ''; this.okAt = 0; }
  async _bars(syms, tf, n) {
    const u = this.base + '/bars?own=' + encodeURIComponent(this.own) + '&tf=' + tf + '&n=' + n + '&s=' + syms.join(',');
    const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); const t = await r.text();
    let j = null; try { j = JSON.parse(t); } catch (e) {}
    if (!j || !j.ok) { this.err = 'HTTP ' + r.status + ' ' + t.slice(0, 120); this.log('bağlam: ' + this.err); return {}; }
    const raw = j.data || {}, d = {};
    for (const k of Object.keys(raw)) d[k.replace(/^BIST:/, '')] = raw[k];   // sunucu anahtarları 'BIST:THYAO' biçiminde
    const bad = syms.filter(s => !(d[s] && d[s].bars && d[s].bars.length));
    if (bad.length) { this.err = tf + ' dk mum boş: ' + bad.join(',') + ' ' + ((d[bad[0]] && d[bad[0]].err) || ''); this.log('bağlam: ' + this.err); }
    else { this.err = ''; this.okAt = Date.now(); }
    return d;
  }
  // Saniyede bir çağrılabilir; kendi aralığını kendisi tutar
  async refresh(syms, now = Date.now()) {
    if (this.busy || !this.base) return; this.busy = true;
    try {
      if (now - this.ix.at > 60000) { this.ix.at = now; try { const d = await this._bars(['XU100'], '1', 12); this.ix.v = idx5m(d.XU100 && d.XU100.bars); } catch (e) { this.err = String(e.message || e); this.log('bağlam: BIST 100 alınamadı ' + this.err); } }
      const need = syms.filter(s => now - (this.at.get(s) || 0) > 300000).slice(0, 4);
      if (need.length) {
        need.forEach(s => this.at.set(s, now));
        try {
          const [a, b] = await Promise.all([this._bars(need, '15', 80), this._bars(need, '240', 40)]);
          for (const s of need) { const x = ctxCalc(a[s] && a[s].bars, b[s] && b[s].bars); if (x) this.c.set(s, x); }
        } catch (e) { this.err = String(e.message || e); this.log('bağlam: mum alınamadı ' + this.err); }
      }
    } finally { this.busy = false; }
  }
  get(sym) { return this.c.get(sym) || null; }
  market() { return { idx5m: this.ix.v }; }
}
