<script>
  import { onMount } from 'svelte';
  import { S } from './store.svelte.js';
  import { bars, LS, tr, sgn, trClock, srcName, inSession } from './api.js';
  import { ema, vwap, rsi, macd } from './ind.js';

  // v16.16 (29.12, Fatih: 'grafik bakabilmek için göstergeler de olsun', alt sekmede)
  const TFS = [{ k: '1', ad: '1 dk', n: 400 }, { k: '5', ad: '5 dk', n: 400 }, { k: '15', ad: '15 dk', n: 400 }, { k: '60', ad: '1 saat', n: 400 }, { k: 'D', ad: 'Günlük', n: 400 }];
  const GST = [
    { k: 'e9', ad: 'EMA 9', c: '#ffd27a' }, { k: 'e21', ad: 'EMA 21', c: '#7cc4ff' }, { k: 'e50', ad: 'EMA 50', c: '#c79bff' }, { k: 'e200', ad: 'EMA 200', c: '#ff8a94' },
    { k: 'vwap', ad: 'VWAP', c: '#e8f6f4' }, { k: 'hacim', ad: 'Hacim' }, { k: 'rsi', ad: 'RSI' }, { k: 'macd', ad: 'MACD' }
  ];
  const ilk = S.chart && S.chart.sym;
  let sym = $state(ilk || LS.get('grafikSym', 'XU100')), giris = $state(ilk || LS.get('grafikSym', 'XU100'));
  let tf = $state(LS.get('grafikTf', '5'));
  let on = $state(Object.assign({ e9: 1, e21: 1, e50: 1, e200: 0, vwap: 1, hacim: 1, rsi: 0, macd: 0 }, LS.get('grafikGst', {})));
  let sig = $state(S.chart && S.chart.sym ? S.chart : null);
  let B = $state([]), msg = $state(''), busy = $state(false), son = $state(null);
  let el, L = null, chart = null, ser = {};

  const hizli = $derived([...new Set(['XU100', ...S.list.map(x => x.sym)])].slice(0, 12));
  const T = t => t + 10800; // İstanbul saati göster

  async function yukle(sessiz = false) {
    if (!sessiz) { busy = true; msg = ''; }
    try {
      const t = TFS.find(x => x.k === tf) || TFS[1];
      const b = await bars(sym, t.k, t.n);
      if (!b.length) { if (!sessiz) msg = sym + ' için veri gelmedi.'; }
      else { B = b; son = b[b.length - 1]; }
    } catch (e) { if (!sessiz) msg = sym + ' için veri alınamadı (' + e.message + ').'; }
    busy = false;
    if (sessiz && chart) doldur(); else kur();
  }

  const OPT = () => ({
    autoSize: true, layout: { background: { color: 'transparent' }, textColor: '#a6d6cf', fontSize: 12, panes: { separatorColor: 'rgba(255,255,255,.12)' } },
    grid: { vertLines: { color: 'rgba(255,255,255,.05)' }, horzLines: { color: 'rgba(255,255,255,.05)' } },
    rightPriceScale: { borderColor: 'rgba(255,255,255,.12)' }, timeScale: { borderColor: 'rgba(255,255,255,.12)', timeVisible: tf !== 'D', secondsVisible: false, rightOffset: 4 },
    crosshair: { mode: 0 }, localization: { locale: 'tr-TR', priceFormatter: p => tr(p) }
  });

  // grafiği ve serileri baştan kurar (zaman dilimi, hisse ya da gösterge değişince)
  async function kur() {
    if (!el || !B.length) return;
    try {
      L = L || await import('lightweight-charts');
      try { chart && chart.remove(); } catch (e) {}
      chart = L.createChart(el, OPT()); ser = {};
      const line = (k, renk, pane = 0) => { ser[k] = chart.addSeries(L.LineSeries, { color: renk, lineWidth: 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }, pane); };
      ser.mum = chart.addSeries(L.CandlestickSeries, { upColor: '#3ee6b4', downColor: '#ff8a94', borderVisible: false, wickUpColor: '#3ee6b4', wickDownColor: '#ff8a94' });
      for (const g of GST.slice(0, 4)) if (on[g.k]) line(g.k, g.c);
      if (on.vwap && tf !== 'D') line('vwap', '#e8f6f4');
      let pane = 1;
      if (on.hacim) ser.hacim = chart.addSeries(L.HistogramSeries, { priceFormat: { type: 'volume' }, priceLineVisible: false, lastValueVisible: false }, pane++);
      if (on.rsi) {
        const p = pane++; line('rsi', '#ffd27a', p);
        ser.rsi.createPriceLine({ price: 70, color: 'rgba(255,138,148,.6)', lineWidth: 1, lineStyle: 2, axisLabelVisible: false });
        ser.rsi.createPriceLine({ price: 30, color: 'rgba(62,230,180,.6)', lineWidth: 1, lineStyle: 2, axisLabelVisible: false });
      }
      if (on.macd) { const p = pane++; ser.mh = chart.addSeries(L.HistogramSeries, { priceLineVisible: false, lastValueVisible: false }, p); line('mm', '#7cc4ff', p); line('ms', '#ffd27a', p); }
      if (sig && sig.sym === sym && sig.px > 0) {
        const pl = (p, renk, ad) => ser.mum.createPriceLine({ price: p, color: renk, lineWidth: 1, lineStyle: 2, axisLabelVisible: true, title: ad });
        pl(sig.px, '#e8f6f4', 'Giriş'); pl(sig.px * 1.03, '#3ee6b4', 'Hedef'); pl(sig.px * 0.99, '#ff8a94', 'Stop');
      }
      doldur();
      try { const ps = chart.panes(); for (let i = 1; i < ps.length; i++) ps[i].setHeight(90); } catch (e) {}
      chart.timeScale().scrollToRealTime();
    } catch (e) { msg = 'Grafik açılamadı: ' + e.message; try { chart && chart.remove(); } catch (x) {} chart = null; }
  }

  // verileri serilere yazar (canlı yenilemede yakınlaştırma bozulmaz)
  function doldur() {
    if (!chart || !B.length) return;
    const tt = r => T(r[0]), c = B.map(r => r[4]);
    const set = (k, arr) => ser[k] && ser[k].setData(B.map((r, i) => arr[i] == null ? { time: tt(r) } : { time: tt(r), value: arr[i] }));
    ser.mum.setData(B.map(r => ({ time: tt(r), open: r[1], high: r[2], low: r[3], close: r[4] })));
    for (const g of GST.slice(0, 4)) set(g.k, ema(c, +g.k.slice(1)));
    if (ser.vwap) set('vwap', vwap(B));
    if (ser.hacim) ser.hacim.setData(B.map(r => ({ time: tt(r), value: r[5] || 0, color: r[4] >= r[1] ? 'rgba(62,230,180,.5)' : 'rgba(255,138,148,.5)' })));
    if (ser.rsi) set('rsi', rsi(c, 14));
    if (ser.mh) {
      const m = macd(c);
      ser.mh.setData(B.map((r, i) => m.h[i] == null ? { time: tt(r) } : { time: tt(r), value: m.h[i], color: m.h[i] >= 0 ? 'rgba(62,230,180,.55)' : 'rgba(255,138,148,.55)' }));
      set('mm', m.m); set('ms', m.sig);
    }
    if (sig && sig.sym === sym && sig.t) {
      const st = Math.floor(sig.t / 1000); let i = -1;
      for (let k = 0; k < B.length; k++) { if (B[k][0] <= st) i = k; else break; }
      try { if (i >= 0) { if (ser.mk) ser.mk.setMarkers([]); ser.mk = L.createSeriesMarkers(ser.mum, [{ time: tt(B[i]), position: 'belowBar', color: '#9fd3ff', shape: 'arrowUp', text: srcName(sig.src) }]); } } catch (e) {}
    }
  }

  function sec(s) {
    s = String(s || '').trim().toUpperCase().replace(/^BIST:/, '');
    if (!/^[A-Z0-9]{2,12}$/.test(s)) { msg = 'Hisse kodu 2-12 harf ya da rakam olmalı.'; return; }
    if (sig && sig.sym !== s) sig = null;
    sym = s; giris = s; LS.set('grafikSym', s); B = []; yukle();
  }
  function tfSec(k) { tf = k; LS.set('grafikTf', k); B = []; yukle(); }
  function gstSec(k) { on[k] = on[k] ? 0 : 1; LS.set('grafikGst', { ...on }); kur(); }

  const fark = $derived(S.q[sym] ? S.q[sym].ch : (tf === 'D' && B.length > 1 ? (B[B.length - 1][4] / B[B.length - 2][4] - 1) * 100 : null));

  onMount(() => {
    S.chart = null; yukle();
    const id = setInterval(() => { if (!document.hidden && tf !== 'D') yukle(true); }, 20000);
    return () => { clearInterval(id); try { chart && chart.remove(); } catch (e) {} chart = null; };
  });
</script>

<header class="hd"><b>Grafik</b><span class="live">{#if busy}yükleniyor…{:else if inSession()}<i></i>canlı{:else}Seans kapalı{#if son && tf !== 'D'} · son mum {trClock(son[0] * 1000)}{/if}{/if}</span></header>
<div class="gr">
  <form class="ara" onsubmit={e => { e.preventDefault(); sec(giris); }}>
    <label class="vh" for="gsym">Hisse kodu</label>
    <input id="gsym" bind:value={giris} autocapitalize="characters" autocomplete="off" spellcheck="false" placeholder="Hisse kodu, ör. THYAO" />
    <button type="submit">Aç</button>
  </form>
  <div class="cips" role="list" aria-label="Hızlı seçim">
    {#each hizli as h}<button type="button" role="listitem" class={{on: h === sym}} onclick={() => sec(h)}>{h}</button>{/each}
  </div>
  <div class="bas">
    <b>{sym}</b>{#if son}<span class="fy">{tr(son[4])}</span>{#if fark != null}<span class={fark >= 0 ? 'up' : 'dn'}>{sgn(fark)} bugün</span>{/if}{/if}
    {#if sig && sig.sym === sym}<span class="sub">{srcName(sig.src)} sinyali · giriş {tr(sig.px)}</span>{/if}
  </div>
  <div class="cips tf" role="group" aria-label="Zaman dilimi">
    {#each TFS as t}<button type="button" class={{on: t.k === tf}} aria-pressed={t.k === tf} onclick={() => tfSec(t.k)}>{t.ad}</button>{/each}
  </div>
  {#if msg}<p class="warn">{msg}</p>{/if}
  <div class="cv" bind:this={el} aria-label="{sym} mum grafiği"></div>
  <div class="cips gst" role="group" aria-label="Göstergeler">
    {#each GST as g}<button type="button" class={{on: on[g.k]}} aria-pressed={!!on[g.k]} onclick={() => gstSec(g.k)}>{#if g.c}<i style:background={g.c}></i>{/if}{g.ad}</button>{/each}
  </div>
  {#if on.vwap && tf === 'D'}<p class="note">VWAP gün içi zaman dilimlerinde görünür.</p>{/if}
</div>

<style>
  .gr{flex:1;display:flex;flex-direction:column;min-height:0;padding:0 10px 8px;gap:6px}
  .ara{display:flex;gap:8px}
  .ara input{flex:1;min-height:42px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:rgba(0,0,0,.25);color:var(--ink);padding:0 12px;font:inherit;text-transform:uppercase}
  .ara button{min-height:42px;padding:0 16px;border-radius:12px;border:0;background:#3ee6b4;color:#04161a;font-weight:700}
  .cips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding-bottom:2px}
  .cips button{flex:none;min-height:36px;padding:0 12px;border-radius:999px;border:1px solid rgba(255,255,255,.16);background:transparent;font-size:14px;display:flex;align-items:center;gap:6px}
  .cips button.on{background:#e8f6f4;color:#04161a;border-color:#e8f6f4}
  .cips i{width:10px;height:3px;border-radius:2px;display:inline-block}
  .bas{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap;padding:2px 2px 0}
  .bas b{font-family:"Space Grotesk",sans-serif;font-size:22px}
  .bas .fy{font-size:18px;font-variant-numeric:tabular-nums}
  .cv{flex:1;min-height:300px;border-radius:16px;overflow:hidden;background:rgba(0,0,0,.18)}
</style>
