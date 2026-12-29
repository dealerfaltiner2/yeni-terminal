<script>
  import { onMount } from 'svelte';
  import { S } from './store.svelte.js';
  import { bars, LS, tr, sgn, trClock, srcName, inSession, hisseListe, hisseAra } from './api.js';
  import { ema, vwap, rsi, macd, boll, stochRsi, atr, supertrend, ichimoku, obv, pivot, vprofile } from './ind.js';
  import { isabet, TUT } from './cizim.js';

  // v16.16–16.18 (29.12, Fatih: göstergeli grafik, alt sekmede; 'daha detaylı yap, çizim araçları da olsun')
  const TFS = [{ k: '1', ad: '1 dk' }, { k: '5', ad: '5 dk' }, { k: '15', ad: '15 dk' }, { k: '60', ad: '1 saat' }, { k: 'D', ad: 'Günlük' }];
  const N = 400;
  const SERIT = [20, 25, 30, 35, 40, 45, 50, 55], SERITR = ['#3ee6b4', '#4fd8c0', '#62c9cc', '#77b9d8', '#8ca9e2', '#a199ea', '#b58af0', '#c79bff'];
  const GRUP = [
    { ad: 'Fiyat üstünde', g: [
      { k: 'e9', ad: 'EMA 9', c: '#ffd27a' }, { k: 'e21', ad: 'EMA 21', c: '#7cc4ff' }, { k: 'e50', ad: 'EMA 50', c: '#c79bff' }, { k: 'e200', ad: 'EMA 200', c: '#ff8a94' },
      { k: 'serit', ad: 'EMA şeridi', c: '#62c9cc' }, { k: 'vwap', ad: 'VWAP', c: '#e8f6f4' }, { k: 'bb', ad: 'Bollinger', c: '#9fd3ff' },
      { k: 'st', ad: 'Supertrend', c: '#3ee6b4' }, { k: 'ichi', ad: 'Ichimoku', c: '#ffb36b' }] },
    { ad: 'Seviyeler', g: [{ k: 'pivot', ad: 'Pivot seviyeleri', c: '#ffd27a' }, { k: 'vp', ad: 'Hacim profili', c: '#7cc4ff' }] },
    { ad: 'Alt panel', g: [{ k: 'hacim', ad: 'Hacim' }, { k: 'rsi', ad: 'RSI' }, { k: 'srsi', ad: 'Stokastik RSI' }, { k: 'macd', ad: 'MACD' }, { k: 'atr', ad: 'ATR' }, { k: 'obv', ad: 'OBV' }] }
  ];
  const TUM = GRUP.flatMap(x => x.g);
  const ARAC = [{ k: 'trend', ad: 'Trend' }, { k: 'hline', ad: 'Yatay' }, { k: 'rect', ad: 'Kutu' }, { k: 'fib', ad: 'Fibonacci' }, { k: 'olc', ad: 'Ölç' }];
  const FIB = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1];

  const ilk = S.chart && S.chart.sym;
  let sym = $state(ilk || LS.get('grafikSym', 'XU100')), giris = $state(ilk || LS.get('grafikSym', 'XU100'));
  let tf = $state(LS.get('grafikTf', '5'));
  let on = $state(Object.assign({ e9: 1, e21: 1, e50: 1, vwap: 1, hacim: 1 }, LS.get('grafikGst', {})));
  let sig = $state(S.chart && S.chart.sym ? S.chart : null);
  let B = $state([]), msg = $state(''), busy = $state(false), son = $state(null), oner = $state([]);
  let panel = $state(false), tam = $state(false), arac = $state(''), leg = $state(null), olcY = $state('');
  let cizim = $state(LS.get('grafikCiz', {}));
  let liste = $state([]), odak = $state(false), secili = $state(-1);
  const benim = $derived(cizim[sym] || []);
  let el, cvs, L = null, chart = null, ser = {}, times = [], dt = 300, ichiV = null;

  const hizli = $derived([...new Set(['XU100', ...S.list.map(x => x.sym)])].slice(0, 12));
  const acik = $derived(TUM.filter(g => on[g.k]));
  const altSay = $derived(['hacim', 'rsi', 'srsi', 'macd', 'atr', 'obv'].filter(k => on[k]).length);
  const eslesen = $derived(odak && giris && giris.toUpperCase() !== sym ? hisseAra(liste, giris, 6) : []);
  const adi = $derived((liste.find(x => x[0] === sym) || [])[1] || '');
  const T = t => t + 10800; // İstanbul saati göster

  async function yukle(sessiz = false) {
    if (!sessiz) { busy = true; msg = ''; oner = []; }
    try {
      const b = await bars(sym, tf, N);
      if (!b.length) { if (!sessiz) msg = sym + ' için veri gelmedi.'; }
      else { B = b; son = b[b.length - 1]; }
    } catch (e) {
      if (!sessiz) {
        if (e.message === 'bulunamadı') { msg = sym + ' diye bir hisse bulunamadı.'; oner = hisseAra(liste, sym, 3); }
        else msg = sym + ' için veri şu an alınamadı, biraz sonra tekrar dene.';
      }
    }
    busy = false;
    if (sessiz && chart) doldur(); else kur();
  }

  const OPT = () => ({
    autoSize: true, layout: { background: { color: 'transparent' }, textColor: '#a6d6cf', fontSize: 12, panes: { separatorColor: 'rgba(255,255,255,.12)' } },
    grid: { vertLines: { color: 'rgba(255,255,255,.05)' }, horzLines: { color: 'rgba(255,255,255,.05)' } },
    rightPriceScale: { borderColor: 'rgba(255,255,255,.12)' }, timeScale: { borderColor: 'rgba(255,255,255,.12)', timeVisible: tf !== 'D', secondsVisible: false, rightOffset: 6 },
    crosshair: { mode: 0 }, localization: { locale: 'tr-TR', priceFormatter: p => tr(p) }
  });

  // grafiği ve serileri baştan kurar (zaman dilimi, hisse ya da gösterge değişince)
  async function kur() {
    if (!el) return;
    if (!B.length) { try { chart && chart.remove(); } catch (e) {} chart = null; ser = {}; ciz(); return; }
    try {
      L = L || await import('lightweight-charts');
      try { chart && chart.remove(); } catch (e) {}
      chart = L.createChart(el, OPT()); ser = {};
      const line = (k, renk, pane = 0, w = 2, extra = {}) => { ser[k] = chart.addSeries(L.LineSeries, { color: renk, lineWidth: w, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false, ...extra }, pane); };
      ser.mum = chart.addSeries(L.CandlestickSeries, { upColor: '#3ee6b4', downColor: '#ff8a94', borderVisible: false, wickUpColor: '#3ee6b4', wickDownColor: '#ff8a94' });
      for (const g of TUM.slice(0, 4)) if (on[g.k]) line(g.k, g.c);
      if (on.serit) SERIT.forEach((n, i) => line('s' + n, SERITR[i], 0, 1));
      if (on.vwap && tf !== 'D') line('vwap', '#e8f6f4', 0, 2, { lineStyle: 2 });
      if (on.bb) { line('bbu', '#9fd3ff', 0, 1); line('bbm', 'rgba(159,211,255,.6)', 0, 1, { lineStyle: 2 }); line('bbd', '#9fd3ff', 0, 1); }
      if (on.st) line('st', '#3ee6b4', 0, 2);
      if (on.ichi) { line('ten', '#ff8a94', 0, 1); line('kij', '#7cc4ff', 0, 1); line('spa', 'rgba(62,230,180,.7)', 0, 1); line('spb', 'rgba(255,138,148,.7)', 0, 1); }
      let pane = 1;
      if (on.hacim) ser.hacim = chart.addSeries(L.HistogramSeries, { priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false }, pane++);
      const yatay = (s, ps) => ps.forEach(([p, c]) => s.createPriceLine({ price: p, color: c, lineWidth: 1, lineStyle: 2, axisLabelVisible: false }));
      if (on.rsi) { line('rsi', '#ffd27a', pane++, 2, { lastValueVisible: true }); yatay(ser.rsi, [[70, 'rgba(255,138,148,.6)'], [30, 'rgba(62,230,180,.6)']]); }
      if (on.srsi) { const p = pane++; line('sk', '#7cc4ff', p, 2, { lastValueVisible: true }); line('sd', '#ff8a94', p, 1); yatay(ser.sk, [[80, 'rgba(255,138,148,.6)'], [20, 'rgba(62,230,180,.6)']]); }
      if (on.macd) { const p = pane++; ser.mh = chart.addSeries(L.HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, p); line('mm', '#7cc4ff', p); line('ms', '#ffd27a', p); }
      if (on.atr) line('atr', '#c79bff', pane++, 2, { lastValueVisible: true });
      if (on.obv) line('obv', '#9fd3ff', pane++, 2, { priceFormat: { type: 'volume' } });
      if (sig && sig.sym === sym && sig.px > 0) {
        const pl = (p, renk, ad) => ser.mum.createPriceLine({ price: p, color: renk, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: ad });
        pl(sig.px, '#e8f6f4', 'Giriş'); pl(sig.px * 1.03, '#3ee6b4', 'Hedef'); pl(sig.px * 0.99, '#ff8a94', 'Stop');
      }
      pivotLines = [];
      doldur();
      try { const ps = chart.panes(); for (let i = 1; i < ps.length; i++) ps[i].setHeight(80); } catch (e) {}
      chart.timeScale().scrollToRealTime();
      chart.timeScale().subscribeVisibleLogicalRangeChange(() => ciz());
      chart.subscribeCrosshairMove(p => { leg = efsane(p && p.time != null ? times.indexOf(p.time) : -1); });
      leg = efsane(-1); requestAnimationFrame(ciz);
    } catch (e) { msg = 'Grafik açılamadı, sayfayı yenileyip tekrar dene.'; try { chart && chart.remove(); } catch (x) {} chart = null; }
  }

  let pivotLines = [];
  // verileri serilere yazar (canlı yenilemede yakınlaştırma bozulmaz)
  function doldur() {
    if (!chart || !B.length) return;
    const tt = r => T(r[0]), c = B.map(r => r[4]);
    times = B.map(tt);
    const fark = []; for (let i = Math.max(1, B.length - 30); i < B.length; i++) fark.push(times[i] - times[i - 1]);
    fark.sort((a, b) => a - b); dt = fark[Math.floor(fark.length / 2)] || 300;
    const set = (k, arr) => ser[k] && ser[k].setData(B.map((r, i) => arr[i] == null ? { time: tt(r) } : { time: tt(r), value: arr[i] }));
    ser.mum.setData(B.map(r => ({ time: tt(r), open: r[1], high: r[2], low: r[3], close: r[4] })));
    for (const g of TUM.slice(0, 4)) set(g.k, ema(c, +g.k.slice(1)));
    if (on.serit) SERIT.forEach(n => set('s' + n, ema(c, n)));
    if (ser.vwap) set('vwap', vwap(B));
    if (ser.bbu) { const b = boll(c); set('bbu', b.up); set('bbm', b.mid); set('bbd', b.dn); }
    if (ser.st) { const s = supertrend(B); ser.st.setData(B.map((r, i) => s.line[i] == null ? { time: tt(r) } : { time: tt(r), value: s.line[i], color: s.dir[i] === 1 ? '#3ee6b4' : '#ff8a94' })); }
    ichiV = null;
    if (ser.ten) {
      const ic = ichimoku(B), ext = [...times]; for (let k = 1; k <= 26; k++) ext.push(times[times.length - 1] + k * dt);
      set('ten', ic.ten); set('kij', ic.kij);
      ser.spa.setData(ext.map((t, i) => ic.A[i] == null ? { time: t } : { time: t, value: ic.A[i] }));
      ser.spb.setData(ext.map((t, i) => ic.B[i] == null ? { time: t } : { time: t, value: ic.B[i] }));
      ichiV = ic;
    }
    if (ser.hacim) ser.hacim.setData(B.map(r => ({ time: tt(r), value: r[5] || 0, color: r[4] >= r[1] ? 'rgba(62,230,180,.5)' : 'rgba(255,138,148,.5)' })));
    if (ser.rsi) set('rsi', rsi(c, 14));
    if (ser.sk) { const s = stochRsi(c); set('sk', s.k); set('sd', s.d); }
    if (ser.mh) {
      const m = macd(c);
      ser.mh.setData(B.map((r, i) => m.h[i] == null ? { time: tt(r) } : { time: tt(r), value: m.h[i], color: m.h[i] >= 0 ? 'rgba(62,230,180,.55)' : 'rgba(255,138,148,.55)' }));
      set('mm', m.m); set('ms', m.sig);
    }
    if (ser.atr) set('atr', atr(B));
    if (ser.obv) set('obv', obv(B));
    pivotLines.forEach(p => { try { ser.mum.removePriceLine(p); } catch (e) {} }); pivotLines = [];
    if (on.pivot) {
      const pv = pivot(B, tf === 'D');
      if (pv) for (const [k, renk] of [['R2', '#ff8a94'], ['R1', '#ffb0b6'], ['P', '#ffd27a'], ['S1', '#9fe8cf'], ['S2', '#3ee6b4']])
        pivotLines.push(ser.mum.createPriceLine({ price: pv[k], color: renk, lineWidth: 1, lineStyle: 1, axisLabelVisible: true, title: k }));
    }
    if (sig && sig.sym === sym && sig.t) {
      const st = Math.floor(sig.t / 1000); let i = -1;
      for (let k = 0; k < B.length; k++) { if (B[k][0] <= st) i = k; else break; }
      try { if (i >= 0) { if (ser.mk) ser.mk.setMarkers([]); ser.mk = L.createSeriesMarkers(ser.mum, [{ time: tt(B[i]), position: 'belowBar', color: '#9fd3ff', shape: 'arrowUp', text: srcName(sig.src) }]); } } catch (e) {}
    }
    leg = efsane(-1); ciz();
  }

  // mum bilgisi (artı imleç ya da son mum)
  function efsane(i) {
    if (!B.length) return null;
    if (i < 0 || i >= B.length) i = B.length - 1;
    const r = B[i], p = i ? B[i - 1][4] : r[1];
    return { t: r[0], o: r[1], h: r[2], l: r[3], c: r[4], v: r[5] || 0, ch: (r[4] / p - 1) * 100 };
  }
  const hac = v => v >= 1e9 ? tr(v / 1e9, 1) + ' Mr' : v >= 1e6 ? tr(v / 1e6, 1) + ' Mn' : v >= 1e3 ? tr(v / 1e3, 0) + ' B' : tr(v, 0);
  const zaman = t => tf === 'D' ? new Date((t + 10800) * 1000).toISOString().slice(0, 10).split('-').reverse().join('.') : trClock(t * 1000);

  // ---- çizim katmanı: zaman ↔ mantıksal sıra ↔ ekran ----
  function t2l(t) {
    const n = times.length; if (!n) return 0;
    if (t >= times[n - 1]) return n - 1 + (t - times[n - 1]) / dt;
    if (t <= times[0]) return (t - times[0]) / dt;
    let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (times[m] <= t) lo = m; else hi = m; }
    return lo + (t - times[lo]) / (times[hi] - times[lo]);
  }
  function l2t(l) {
    const n = times.length; if (!n) return 0;
    if (l >= n - 1) return times[n - 1] + (l - (n - 1)) * dt;
    if (l <= 0) return times[0] + l * dt;
    const i = Math.floor(l); return times[i] + (l - i) * (times[i + 1] - times[i]);
  }
  const X = t => chart.timeScale().logicalToCoordinate(t2l(t));
  const Y = p => ser.mum.priceToCoordinate(p);
  function nokta(e) {
    const r = cvs.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const l = chart.timeScale().coordinateToLogical(x), p = ser.mum.coordinateToPrice(y);
    return l == null || p == null ? null : [l2t(l), p];
  }

  let gecici = null;
  function ciz() {
    if (!cvs || !el) return;
    const W = el.clientWidth, H = el.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (cvs.width !== Math.round(W * dpr) || cvs.height !== Math.round(H * dpr)) { cvs.width = Math.round(W * dpr); cvs.height = Math.round(H * dpr); }
    const c = cvs.getContext('2d'); if (!c) return;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    if (!chart || !ser.mum) return;
    let pw = W, ph = H;
    try { pw = W - chart.priceScale('right').width(); ph = chart.panes()[0].getHeight(); } catch (e) {}
    c.save(); c.beginPath(); c.rect(0, 0, pw, ph); c.clip();
    // Ichimoku bulutu
    if (ichiV) {
      const n = ichiV.A.length;
      for (let i = 1; i < n; i++) {
        const a0 = ichiV.A[i - 1], b0 = ichiV.B[i - 1], a1 = ichiV.A[i], b1 = ichiV.B[i];
        if ([a0, b0, a1, b1].some(v => v == null)) continue;
        const x0 = chart.timeScale().logicalToCoordinate(i - 1), x1 = chart.timeScale().logicalToCoordinate(i);
        if (x0 == null || x1 == null || x1 < 0 || x0 > pw) continue;
        c.fillStyle = a1 >= b1 ? 'rgba(62,230,180,.12)' : 'rgba(255,138,148,.12)';
        c.beginPath(); c.moveTo(x0, Y(a0)); c.lineTo(x1, Y(a1)); c.lineTo(x1, Y(b1)); c.lineTo(x0, Y(b0)); c.closePath(); c.fill();
      }
    }
    // hacim profili (görünen mumlar)
    if (on.vp && B.length) {
      const r = chart.timeScale().getVisibleLogicalRange();
      const i0 = Math.max(0, Math.floor(r ? r.from : 0)), i1 = Math.min(B.length - 1, Math.ceil(r ? r.to : B.length - 1));
      const vp = i1 >= i0 ? vprofile(B.slice(i0, i1 + 1), 30) : null;
      if (vp) {
        const mx = Math.max(...vp.v) || 1, bw = pw * 0.28;
        vp.v.forEach((v, k) => {
          const lo = vp.lo + k * vp.w, y0 = Y(lo + vp.w), y1 = Y(lo); if (y0 == null || y1 == null) return;
          const inVA = lo >= vp.val - 1e-9 && lo + vp.w <= vp.vah + 1e-9, w = v / mx * bw;
          c.fillStyle = k === vp.poc ? 'rgba(255,210,122,.55)' : inVA ? 'rgba(124,196,255,.32)' : 'rgba(124,196,255,.14)';
          c.fillRect(pw - w, y0 + 0.5, w, Math.max(1, y1 - y0 - 1));
        });
        const yp = Y(vp.pocPx);
        if (yp != null) { c.strokeStyle = '#ffd27a'; c.setLineDash([5, 4]); c.lineWidth = 1; c.beginPath(); c.moveTo(0, yp); c.lineTo(pw, yp); c.stroke(); c.setLineDash([]); c.fillStyle = '#ffd27a'; c.font = '11px Inter,sans-serif'; c.fillText('POC ' + tr(vp.pocPx), 6, yp - 4); }
      }
    }
    // çizimler
    c.font = '11px Inter,sans-serif'; c.lineWidth = 1.5;
    benim.forEach((d, i) => cizBir(c, d, pw, i === secili));
    if (gecici) cizBir(c, gecici, pw, false);
    c.restore();
  }
  function ekran(d, pw) { return { k: d.k, ax: X(d.a[0]), ay: Y(d.a[1]), bx: d.b ? X(d.b[0]) : null, by: d.b ? Y(d.b[1]) : null, pw }; }
  function cizBir(c, d, pw, sec) {
    cizSekil(c, d, pw);
    if (!sec) return;
    const e = ekran(d, pw), pts = d.k === 'hline' ? [[Math.min(pw - 30, 40), e.ay]] : [[e.ax, e.ay], [e.bx, e.by]];
    for (const [x, y] of pts) { if (x == null || y == null) continue; c.beginPath(); c.arc(x, y, 9, 0, 7); c.fillStyle = d.kilit ? '#a6d6cf' : '#04161a'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = d.kilit ? '#a6d6cf' : '#e8f6f4'; c.stroke(); }
    c.lineWidth = 1.5;
  }
  function cizSekil(c, d, pw) {
    const ax = X(d.a[0]), ay = Y(d.a[1]); if (ax == null || ay == null) return;
    const bx = d.b ? X(d.b[0]) : null, by = d.b ? Y(d.b[1]) : null;
    if (d.k === 'hline') { c.strokeStyle = '#ffd27a'; c.beginPath(); c.moveTo(0, ay); c.lineTo(pw, ay); c.stroke(); c.fillStyle = '#ffd27a'; c.fillText(tr(d.a[1]), 6, ay - 4); return; }
    if (bx == null || by == null) return;
    if (d.k === 'trend') { c.strokeStyle = '#9fd3ff'; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); [[ax, ay], [bx, by]].forEach(([x, y]) => { c.fillStyle = '#9fd3ff'; c.beginPath(); c.arc(x, y, 3, 0, 7); c.fill(); }); }
    else if (d.k === 'rect') { c.strokeStyle = '#c79bff'; c.fillStyle = 'rgba(199,155,255,.14)'; c.fillRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay)); c.strokeRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay)); }
    else if (d.k === 'fib') {
      const x0 = Math.min(ax, bx), x1 = Math.max(pw, Math.max(ax, bx));
      FIB.forEach(f => { const p = d.b[1] + (d.a[1] - d.b[1]) * f, y = Y(p); if (y == null) return; c.strokeStyle = f === 0.618 || f === 0.5 ? '#ffd27a' : 'rgba(255,210,122,.6)'; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke(); c.fillStyle = '#ffd27a'; c.fillText(tr(f * 100, 1) + '%  ' + tr(p), x0 + 4, y - 3); });
      c.strokeStyle = 'rgba(255,210,122,.4)'; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); c.setLineDash([]);
    }
    else if (d.k === 'olc') {
      const up = d.b[1] >= d.a[1]; c.fillStyle = up ? 'rgba(62,230,180,.18)' : 'rgba(255,138,148,.18)'; c.strokeStyle = up ? '#3ee6b4' : '#ff8a94';
      c.fillRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay)); c.strokeRect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
      const n = Math.round(Math.abs(t2l(d.b[0]) - t2l(d.a[0]))), txt = sgn((d.b[1] / d.a[1] - 1) * 100) + ' · ' + n + ' mum';
      c.font = 'bold 12px Inter,sans-serif'; c.fillStyle = up ? '#3ee6b4' : '#ff8a94'; c.fillText(txt, Math.min(ax, bx) + 4, Math.max(14, Math.min(ay, by) - 6));
    }
  }
  function kaydet(l) { const n = { ...cizim }; if (l.length) n[sym] = l.slice(-60); else delete n[sym]; cizim = n; LS.set('grafikCiz', n); }

  // ---- dokunma: araçla çiz (tek kullanımlık), dokununca seç, tutamaçtan uzat, gövdeden taşı ----
  let basla = null, akis = 0, tut = null;
  const dl = p => [t2l(p[0]), p[1]];
  function pdown(e) {
    if (!arac || !chart || !ser.mum) return; e.preventDefault();
    const p = nokta(e); if (!p) return;
    try { cvs.setPointerCapture(e.pointerId); } catch (x) {}
    if (arac === 'hline') { kaydet([...benim, { k: 'hline', a: p }]); secili = benim.length - 1; arac = ''; ciz(); return; }
    basla = p; gecici = { k: arac, a: p, b: p }; ciz();
  }
  function pmove(e) { if (!basla) return; const p = nokta(e); if (!p) return; gecici = { ...gecici, b: p }; if (gecici.k === 'olc') olcY = sgn((p[1] / basla[1] - 1) * 100); ciz(); }
  function pup() {
    if (!basla) return;
    const d = gecici; basla = null; arac = '';
    if (d && d.k !== 'olc' && (Math.abs(t2l(d.a[0]) - t2l(d.b[0])) > 0.2 || d.a[1] !== d.b[1])) { kaydet([...benim, d]); secili = benim.length - 1; gecici = null; }
    else if (d && d.k !== 'olc') gecici = null;
    ciz();
  }
  // araç kapalıyken: çizime dokunulduysa grafiğin kaymasını engelle ve çizimi tut
  function yakala(e) {
    if (arac || !chart || !ser.mum || !cvs) return;
    const r = cvs.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    let pw = r.width; try { pw = r.width - chart.priceScale('right').width(); } catch (er) {}
    if (x > pw) return;
    let bul = -1, yer = null;
    const sira = benim.map((_, i) => i).sort((a, b) => (b === secili) - (a === secili));
    for (const i of sira) { const h = isabet(ekran(benim[i], pw), x, y); if (h) { bul = i; yer = h; break; } }
    if (gecici && gecici.k === 'olc' && bul < 0) { gecici = null; olcY = ''; }
    if (bul < 0) { if (secili >= 0) { secili = -1; ciz(); } return; }
    e.stopPropagation(); e.preventDefault();
    secili = bul;
    const p = nokta(e);
    if (!benim[bul].kilit && p) tut = { i: bul, yer, p0: dl(p), d0: JSON.parse(JSON.stringify(benim[bul])), id: e.pointerId };
    ciz();
  }
  function surukle(e) {
    if (!tut || e.pointerId !== tut.id) return;
    e.preventDefault(); tasi(e);
  }
  function tasi(e) {
    const p = nokta(e); if (!p) return;
    const q = dl(p), d = JSON.parse(JSON.stringify(tut.d0));
    if (d.k === 'hline') d.a = [d.a[0], p[1]];
    else if (tut.yer === 'a') d.a = p;
    else if (tut.yer === 'b') d.b = p;
    else { const ddl = q[0] - tut.p0[0], ddp = q[1] - tut.p0[1]; d.a = [l2t(t2l(d.a[0]) + ddl), d.a[1] + ddp]; d.b = [l2t(t2l(d.b[0]) + ddl), d.b[1] + ddp]; }
    const l = [...benim]; l[tut.i] = d; cizim = { ...cizim, [sym]: l }; ciz();
  }
  function birak(e) { if (!tut || (e && e.pointerId != null && e.pointerId !== tut.id)) return; tut = null; kaydet(benim); ciz(); }
  // dokunmatikte tarayıcı işaretçi olayını keserse dokunma olaylarıyla sürdür
  function engelle(e) {
    if (!tut) return; e.stopPropagation(); if (e.cancelable) e.preventDefault();
    if (e.type === 'touchmove' && e.touches && e.touches[0]) tasi(e.touches[0]);
  }
  function seciliSil() { if (secili < 0) return; const l = benim.filter((_, i) => i !== secili); secili = -1; kaydet(l); ciz(); }
  function seciliKilit() { if (secili < 0) return; const l = [...benim]; l[secili] = { ...l[secili], kilit: l[secili].kilit ? 0 : 1 }; kaydet(l); ciz(); }
  function geriAl() { gecici = null; olcY = ''; secili = -1; kaydet(benim.slice(0, -1)); ciz(); }
  function hepsiniSil() { if (!benim.length || !confirm(sym + ' için tüm çizimler silinsin mi?')) return; gecici = null; secili = -1; kaydet([]); ciz(); }
  function aracSec(k) { arac = arac === k ? '' : k; gecici = null; olcY = ''; secili = -1; ciz(); }
  // grafik sürüklenirken çizimleri birlikte taşı
  function canli() { cancelAnimationFrame(akis); const f = () => { ciz(); akis = requestAnimationFrame(f); }; f(); }
  function dur() { cancelAnimationFrame(akis); ciz(); }
  const ADLAR = { trend: 'Trend çizgisi', hline: 'Yatay çizgi', rect: 'Kutu', fib: 'Fibonacci' };

  // hisse seçimi: kod, şirket adı ya da yazım hatası
  function sec(s, dogrudan = false) {
    odak = false; oner = [];
    let k = String(s || '').trim().toLocaleUpperCase('tr-TR').replace(/^BIST:/, '').replace(/İ/g, 'I');
    if (!dogrudan && liste.length > 20 && !liste.some(x => x[0] === k)) {
      const m = hisseAra(liste, s, 6);
      if (m.length && sadeBas(m[0], s) && (m.length === 1 || !sadeBas(m[1], s))) k = m[0][0];
      else { msg = m.length ? '“' + s + '” diye bir hisse kodu yok. Bunlardan biri mi?' : '“' + s + '” diye bir hisse bulunamadı.'; oner = m.slice(0, 4); return; }
    }
    if (!/^[A-Z0-9]{2,12}$/.test(k)) { msg = 'Hisse kodu ya da şirket adı yaz, ör. THYAO ya da Aselsan.'; return; }
    if (sig && sig.sym !== k) sig = null;
    sym = k; giris = k; LS.set('grafikSym', k); B = []; gecici = null; secili = -1; msg = ''; yukle();
  }
  // tek ve açık eşleşme (kod başı ya da şirket adı başı) varsa doğrudan aç
  function sadeBas(x, q) {
    const Q = String(q).toLocaleUpperCase('tr-TR').replace(/İ/g, 'I').replace(/Ş/g, 'S').replace(/Ğ/g, 'G').replace(/Ü/g, 'U').replace(/Ö/g, 'O').replace(/Ç/g, 'C').trim();
    const A = x[1].toLocaleUpperCase('tr-TR').replace(/İ/g, 'I').replace(/Ş/g, 'S').replace(/Ğ/g, 'G').replace(/Ü/g, 'U').replace(/Ö/g, 'O').replace(/Ç/g, 'C');
    return Q.length >= 3 && (x[0].startsWith(Q.replace(/ /g, '')) || A.startsWith(Q));
  }
  function tfSec(k) { tf = k; LS.set('grafikTf', k); B = []; gecici = null; yukle(); }
  function gstSec(k) { on[k] = on[k] ? 0 : 1; LS.set('grafikGst', { ...on }); kur(); }

  const fark = $derived(S.q[sym] ? S.q[sym].ch : (tf === 'D' && B.length > 1 ? (B[B.length - 1][4] / B[B.length - 2][4] - 1) * 100 : null));

  onMount(() => {
    S.chart = null; yukle();
    hisseListe().then(l => { liste = l; }).catch(() => {});
    const id = setInterval(() => { if (!document.hidden && tf !== 'D' && inSession() && B.length) yukle(true); }, 20000);
    const ro = new ResizeObserver(() => requestAnimationFrame(ciz)); ro.observe(el);
    const kap = el.parentElement, o = { capture: true, passive: false };
    kap.addEventListener('pointerdown', yakala, o); ['mousedown', 'touchstart', 'touchmove'].forEach(t => kap.addEventListener(t, engelle, o)); kap.addEventListener('touchend', () => birak(), o);
    addEventListener('pointermove', surukle, { passive: false }); addEventListener('pointerup', birak);
    return () => { removeEventListener('pointermove', surukle); removeEventListener('pointerup', birak); clearInterval(id); ro.disconnect(); cancelAnimationFrame(akis); try { chart && chart.remove(); } catch (e) {} chart = null; };
  });
  $effect(() => { tam; requestAnimationFrame(() => requestAnimationFrame(ciz)); });
</script>

{#if !tam}
  <header class="hd"><b>Grafik</b><span class="live">{#if busy}yükleniyor…{:else if inSession()}<i></i>canlı{:else}Seans kapalı{#if son && tf !== 'D'} · son mum {trClock(son[0] * 1000)}{/if}{/if}</span></header>
{/if}
<div class={['gr', { tam }]}>
  {#if !tam}
    <form class="ara" onsubmit={e => { e.preventDefault(); sec(eslesen.length === 1 ? eslesen[0][0] : giris, eslesen.length === 1); }}>
      <label class="vh" for="gsym">Hisse kodu ya da şirket adı</label>
      <input id="gsym" bind:value={giris} autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Kod ya da şirket adı, ör. THYAO, Aselsan"
        onfocus={e => { odak = true; e.target.select(); }} onblur={() => setTimeout(() => { odak = false; }, 200)} />
      <button type="submit">Aç</button>
      {#if eslesen.length}
        <ul class="oneri glass" role="listbox" aria-label="Eşleşen hisseler">
          {#each eslesen as x}<li><button type="button" role="option" aria-selected="false" onpointerdown={e => e.preventDefault()} onclick={() => sec(x[0], true)}><b>{x[0]}</b><span>{x[1]}</span></button></li>{/each}
        </ul>
      {/if}
    </form>
    <div class="cips" role="list" aria-label="Hızlı seçim">
      {#each hizli as h}<button type="button" role="listitem" class={{on: h === sym}} onclick={() => sec(h, true)}>{h}</button>{/each}
    </div>
  {/if}
  <div class="bas">
    <b>{sym}</b>{#if son}<span class="fy">{tr(son[4])}</span>{/if}{#if fark != null}<span class={fark >= 0 ? 'up' : 'dn'}>{sgn(fark)} bugün</span>{/if}
    <span class="sag">
      <a class="tvb" href={'https://www.tradingview.com/chart/?symbol=BIST%3A' + sym} target="_blank" rel="noopener">TradingView'da aç</a>
      <button class="ikon" type="button" aria-pressed={tam} onclick={() => tam = !tam}>{tam ? 'Küçült' : 'Tam ekran'}</button>
    </span>
  </div>
  {#if adi || (sig && sig.sym === sym)}<div class="sub alt">{adi}{#if sig && sig.sym === sym}{adi ? ' · ' : ''}{srcName(sig.src)} sinyali · giriş {tr(sig.px)}{/if}</div>{/if}
  <div class="cips tf" role="group" aria-label="Zaman dilimi">
    {#each TFS as t}<button type="button" class={{on: t.k === tf}} aria-pressed={t.k === tf} onclick={() => tfSec(t.k)}>{t.ad}</button>{/each}
    <button type="button" class={['gbt', { on: panel }]} aria-expanded={panel} onclick={() => panel = !panel}>Göstergeler · {acik.length}</button>
  </div>
  {#if msg}<p class="warn">{msg}</p>{/if}
  {#if oner.length}<div class="cips">{#each oner as x}<button type="button" onclick={() => sec(x[0], true)}><b>{x[0]}</b>&nbsp;<span class="sub">{x[1]}</span></button>{/each}</div>{/if}
  <div class="cvw" style:min-height={(300 + altSay * 80) + 'px'}>
    <div class="cv" bind:this={el} aria-label="{sym} mum grafiği" onpointerdown={canli} onpointerup={dur} onpointercancel={dur} onpointerleave={dur}></div>
    <canvas class={['ov', { aktif: !!arac }]} bind:this={cvs} onpointerdown={pdown} onpointermove={pmove} onpointerup={pup} onpointercancel={pup} aria-hidden="true"></canvas>
    {#if leg}
      <div class="leg">
        <span>{zaman(leg.t)}</span> A <b>{tr(leg.o)}</b> Y <b>{tr(leg.h)}</b> D <b>{tr(leg.l)}</b> K <b>{tr(leg.c)}</b>
        <b class={leg.ch >= 0 ? 'up' : 'dn'}>{sgn(leg.ch)}</b> <span>Hacim {hac(leg.v)}</span>
      </div>
    {/if}
    {#if arac}<div class="ipucu">{arac === 'hline' ? 'Çizgi için grafiğe dokun' : arac === 'olc' ? 'Ölçmek için sürükle' : 'Çizmek için başlangıçtan bitişe sürükle'}</div>
    {:else if olcY}<div class="ipucu">Ölçüm {olcY} · kapatmak için grafiğe dokun</div>{/if}
    {#if secili >= 0 && benim[secili]}
      <div class="smenu glass" role="toolbar" aria-label="Seçili çizim">
        <span>{ADLAR[benim[secili].k] || 'Çizim'}{benim[secili].kilit ? ' · kilitli' : ''}</span>
        <button type="button" onclick={seciliKilit}>{benim[secili].kilit ? 'Kilidi aç' : 'Kilitle'}</button>
        <button type="button" class="dng" onclick={seciliSil}>Sil</button>
        <button type="button" onclick={() => { secili = -1; ciz(); }}>Kapat</button>
      </div>
    {/if}
  </div>
  <div class="cips arac" role="group" aria-label="Çizim araçları">
    {#each ARAC as a}<button type="button" class={{on: arac === a.k}} aria-pressed={arac === a.k} onclick={() => aracSec(a.k)}>{a.ad}</button>{/each}
    <button type="button" disabled={!benim.length} onclick={geriAl}>Geri al</button>
    <button type="button" class="dng" disabled={!benim.length} onclick={hepsiniSil}>Çizimleri sil</button>
  </div>
  {#if panel}
    <div class="panel glass" role="dialog" aria-label="Göstergeler">
      {#each GRUP as gr}
        <small>{gr.ad}</small>
        <div class="tg">
          {#each gr.g as g}<button type="button" class={{on: on[g.k]}} aria-pressed={!!on[g.k]} onclick={() => gstSec(g.k)}>{#if g.c}<i style:background={g.c}></i>{/if}{g.ad}</button>{/each}
        </div>
      {/each}
      {#if on.vwap && tf === 'D'}<p class="sub">VWAP gün içi zaman dilimlerinde görünür.</p>{/if}
      <button class="kapat" type="button" onclick={() => panel = false}>Tamam</button>
    </div>
  {/if}
</div>

<style>
  .gr{flex:1;display:flex;flex-direction:column;min-height:0;padding:0 10px 8px;gap:6px;overflow-y:auto;position:relative}
  .gr.tam{position:fixed;inset:0;z-index:60;background:var(--bg);padding:calc(env(safe-area-inset-top,0px) + 6px) calc(env(safe-area-inset-right,0px) + 8px) calc(env(safe-area-inset-bottom,0px) + 6px) calc(env(safe-area-inset-left,0px) + 8px)}
  .ara{display:flex;gap:8px;position:relative;flex:none}
  .ara input{flex:1;min-height:42px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.25);color:var(--ink);padding:0 12px;font:inherit}
  .ara button[type=submit]{min-height:42px;padding:0 16px;border-radius:12px;border:0;background:#3ee6b4;color:#04161a;font-weight:700}
  .oneri{position:absolute;left:0;right:0;top:46px;z-index:80;list-style:none;margin:0;padding:4px;border-radius:14px;background-color:rgba(6,30,34,.98)}
  .oneri button{width:100%;min-height:44px;display:flex;gap:10px;align-items:center;text-align:left;background:none;border:0;border-radius:10px;padding:0 10px}
  .oneri button:active{background:rgba(255,255,255,.08)}
  .oneri span{font-size:13px;color:var(--mut);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  .cips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px;flex:none}
  .cips button{flex:none;min-height:36px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:transparent;font-size:14px;display:flex;align-items:center;gap:6px}
  .cips button.on{background:#e8f6f4;color:#04161a;border-color:#e8f6f4}
  .cips .gbt{border-color:rgba(124,196,255,.5)}
  .cips .dng{color:var(--dn);border-color:rgba(255,138,148,.45)}
  .bas{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;padding:2px 2px 0;flex:none}
  .bas b{font-family:"Space Grotesk",sans-serif;font-size:22px}
  .bas .fy{font-size:18px;font-variant-numeric:tabular-nums}
  .alt{padding:0 2px;margin-top:-4px}
  .sag{margin-left:auto;display:flex;gap:6px}
  .tvb,.ikon{min-height:34px;padding:0 10px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:transparent;color:var(--ink);font-size:13px;text-decoration:none;display:inline-flex;align-items:center}
  .cvw{position:relative;flex:1;border-radius:16px;overflow:hidden;background:rgba(0,0,0,.18)}
  .cv{position:absolute;inset:0}
  .ov{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:3}
  .ov.aktif{pointer-events:auto;touch-action:none;cursor:crosshair}
  .leg{position:absolute;left:8px;top:6px;z-index:4;font-size:12px;color:var(--mut);pointer-events:none;font-variant-numeric:tabular-nums;background:rgba(4,22,26,.6);border-radius:8px;padding:2px 6px;max-width:calc(100% - 80px)}
  .leg b{color:var(--ink);font-weight:600}
  .smenu{position:absolute;left:50%;top:34px;transform:translateX(-50%);z-index:5;display:flex;align-items:center;gap:6px;padding:4px 6px 4px 10px;border-radius:14px;background-color:rgba(6,30,34,.95);font-size:13px;white-space:nowrap}
  .smenu button{min-height:36px;padding:0 10px;border-radius:10px;border:1px solid rgba(255,255,255,.18);background:transparent;font-size:13px}
  .smenu .dng{color:var(--dn);border-color:rgba(255,138,148,.45)}
  .ipucu{position:absolute;left:50%;bottom:30px;transform:translateX(-50%);z-index:4;font-size:12px;background:rgba(4,22,26,.85);border:1px solid rgba(255,255,255,.15);border-radius:999px;padding:4px 10px;pointer-events:none;white-space:nowrap}
  .panel{position:absolute;left:10px;right:10px;bottom:56px;z-index:70;border-radius:18px;padding:12px;max-height:60vh;overflow-y:auto;background-color:rgba(6,30,34,.97)}
  .panel small{display:block;color:var(--mut);font-size:13px;margin:6px 2px 4px}
  .tg{display:flex;flex-wrap:wrap;gap:6px}
  .tg button{min-height:38px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:transparent;font-size:14px;display:flex;align-items:center;gap:6px}
  .tg button.on{background:#e8f6f4;color:#04161a;border-color:#e8f6f4}
  .tg i{width:10px;height:3px;border-radius:2px;display:inline-block}
  .kapat{margin-top:10px;width:100%;min-height:42px;border-radius:12px;border:0;background:#3ee6b4;color:#04161a;font-weight:700}
</style>
