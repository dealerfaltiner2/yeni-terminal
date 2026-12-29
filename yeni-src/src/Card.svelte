<script>
  import { onMount } from 'svelte';
  import { S, live, toggleTakip, key, openChart } from './store.svelte.js';
  import { bars, sor, srcName, sgn, tr, trClock, mumSayisi } from './api.js';

  let { x, active = false, onfling } = $props();
  const l = $derived(live(x));
  const q = $derived(S.q[x.sym]);
  const fav = $derived(S.takip.includes(key(x)));
  const tgt = $derived(x.px > 0 ? x.px * 1.03 : null);
  const stp = $derived(x.px > 0 ? x.px * 0.99 : null);

  // v16.21: küçük grafik sinyalin GÜNÜNÜ gösterir (geçmiş günlerin sinyallerinde de); sinyal anı noktayla işaretli
  let cv, pts = $state([]), loaded = false, sigI = $state(-1), bugunMu = true, gErr = $state('');
  const gunu = ms => new Date(ms + 3 * 3600e3).toISOString().slice(0, 10);
  async function loadBars() {
    if (loaded) return; loaded = true; gErr = '';
    try {
      const g = x.t ? gunu(x.t) : gunu(Date.now()); bugunMu = g === gunu(Date.now());
      const b = await bars(x.sym, '5', bugunMu ? 120 : mumSayisi(x.t, '5'));
      const gb = b.filter(r => gunu((r[0] > 1e12 ? r[0] : r[0] * 1000)) === g && r[4] > 0);
      const kul = gb.length >= 3 ? gb : b.slice(-80);
      pts = kul.map(r => r[4]);
      const st = x.t ? x.t / 1000 : 0; sigI = -1; kul.forEach((r, i) => { if ((r[0] > 1e12 ? r[0] / 1000 : r[0]) <= st) sigI = i; });
      if (!pts.length) { gErr = 'Grafik verisi gelmedi'; loaded = false; }
    } catch (e) { loaded = false; gErr = 'Grafik yüklenemedi'; }
  }
  // v16.15: sinyal gelmeden önce hisse gün içinde ne kadar değişmişti (önceki gün kapanışına göre)
  let once = $state(null), dLoaded = false;
  const trDay = ms => new Date(ms + 3 * 3600e3).toISOString().slice(0, 10);
  async function loadDay() {
    if (dLoaded || !(x.px > 0) || !x.t) return; dLoaded = true;
    try {
      const b = await bars(x.sym, 'D', 10), gun = trDay(x.t);
      const i = b.findIndex(r => trDay(r[0] > 1e12 ? r[0] : r[0] * 1000) === gun);
      const prev = i > 0 ? b[i - 1][4] : null;
      once = prev > 0 ? (x.px / prev - 1) * 100 : null;
    } catch (e) { dLoaded = false; }
  }
  $effect(() => { if (active) { loadBars(); loadDay(); } });
  $effect(() => {
    // canlı fiyatı grafiğin son noktasına ekle
    const p = q && q.px; if (!p || !pts.length || !bugunMu) return;
    if (pts[pts.length - 1] !== p) pts = [...pts.slice(-119), p];
  });
  function draw() {
    if (!cv) return; const w = cv.clientWidth, h = cv.clientHeight; if (!w || !pts.length) return;
    const dpr = Math.min(devicePixelRatio || 1, 2); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
    const c = cv.getContext('2d'); if (!c) return; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const all = x.px > 0 ? [...pts, x.px] : pts, mx = Math.max(...all), mn = Math.min(...all), Y = v => h - 6 - (v - mn) / (mx - mn || 1) * (h - 12);
    const up = pts[pts.length - 1] >= (x.px || pts[0]), col = up ? '62,230,180' : '255,138,148';
    if (x.px > 0) { c.setLineDash([4, 4]); c.strokeStyle = 'rgba(232,246,244,.35)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, Y(x.px)); c.lineTo(w, Y(x.px)); c.stroke(); c.setLineDash([]); }
    const path = () => { c.beginPath(); pts.forEach((v, k) => { const X = k / Math.max(1, pts.length - 1) * (w - 6); k ? c.lineTo(X, Y(v)) : c.moveTo(X, Y(v)); }); };
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, `rgba(${col},.3)`); g.addColorStop(1, `rgba(${col},0)`);
    path(); c.lineTo(w - 6, h); c.lineTo(0, h); c.fillStyle = g; c.fill();
    path(); c.strokeStyle = `rgb(${col})`; c.lineWidth = 2.5; c.lineJoin = 'round'; c.stroke();
    c.beginPath(); c.arc(w - 6, Y(pts[pts.length - 1]), 4, 0, 7); c.fillStyle = `rgb(${col})`; c.fill();
    if (sigI >= 0) { const sx = sigI / Math.max(1, pts.length - 1) * (w - 6); c.beginPath(); c.arc(sx, Y(pts[sigI]), 5, 0, 7); c.fillStyle = '#9fd3ff'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#04161a'; c.stroke(); }
  }
  $effect(() => { pts; active; draw(); });
  onMount(() => { const ro = new ResizeObserver(draw); ro.observe(cv); return () => ro.disconnect(); });

  // Pusula'ya sor: neden?
  let why = $state(''), shown = $state(''), busy = $state(false), werr = $state('');
  async function ask() {
    if (busy) return; busy = true; werr = ''; why = ''; shown = '';
    try {
      why = await sor(`${x.sym} için ${trClock(x.t)}'deki ${srcName(x.src)} sinyali neden geldi, şu an durumu ne? Kısa anlat.`, [], [x.sym]);
      const w = why.split(' '); let k = 0;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) shown = why;
      else { const t = setInterval(() => { k++; shown = w.slice(0, k).join(' '); if (k >= w.length) clearInterval(t); }, 60); }
    } catch (e) { werr = e.message; }
    busy = false;
  }

  // yaylı sürükleme: sağa takip, sola geç
  let el, px = $state(0), drag = false, lock = null, x0 = 0, y0 = 0, vx = 0, raf = 0;
  function down(e) { drag = true; lock = null; x0 = e.clientX; y0 = e.clientY; cancelAnimationFrame(raf); }
  function move(e) {
    if (!drag) return; const dx = e.clientX - x0, dy = e.clientY - y0;
    if (lock === null && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) { lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'; if (lock === 'x') try { el.setPointerCapture(e.pointerId); } catch (er) {} }
    if (lock === 'x') px = dx;
  }
  function spring() { vx = (vx + (0 - px) * 0.18) * 0.72; px += vx; if (Math.abs(px) < 0.5 && Math.abs(vx) < 0.5) { px = 0; return; } raf = requestAnimationFrame(spring); }
  function up() {
    if (!drag) return; drag = false; if (lock !== 'x') return;
    if (Math.abs(px) > 90) { const d = px > 0 ? 1 : -1; px = 0; onfling?.(d); } else { vx = 0; spring(); }
  }
</script>

<article class="card glass" bind:this={el} style:transform={px ? `translateX(${px}px) rotate(${px / 22}deg)` : null}
  onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
  <span class="stamp l" style:opacity={Math.min(1, Math.max(0, -px / 90))}>GEÇ</span>
  <span class="stamp r" style:opacity={Math.min(1, Math.max(0, px / 90))}>TAKİP</span>
  <div class="sym">
    <div><h2><button class="symb" type="button" aria-label="{x.sym} grafiğini aç" onclick={() => openChart(x)}>{x.sym}</button></h2><span class="sub">{srcName(x.src)} · {trClock(x.t)}{x.dir && x.dir !== 'AL' ? ' · ' + x.dir : ''}</span></div>
    <span class={["kind",{fav}]}>{fav ? 'Takipte' : l.lab}</span>
  </div>
  <div class="px">{q ? tr(q.px) : tr(x.px)}<small class={l.p == null ? '' : l.p >= 0 ? 'up' : 'dn'}>{l.p == null ? '' : sgn(l.p) + (l.closed ? ' sonuç' : ' girişten')}</small></div>
  <div class="chw"><canvas class="ch" bind:this={cv} aria-label="{x.sym} 5 dakikalık grafik"></canvas>{#if gErr && !pts.length}<span class="sub gerr">{gErr}</span>{/if}<button class="gbtn" type="button" onclick={() => openChart(x)}>Grafikte aç</button></div>
  <div class="lv">
    <div>Giriş<b>{tr(x.px)}</b></div>
    <div>Hedef +%3<b>{tr(tgt)}</b></div>
    <div>Stop −%1<b>{tr(stp)}</b></div>
  </div>
  <div class="why">
    <b>Neden şimdi?</b>
    {#if shown || why}<span>{shown}</span>{#if shown.length < why.length}<span class="cur" aria-hidden="true"></span>{/if}
    {:else if busy}<span class="sub">Pusula düşünüyor…</span>
    {:else}<button class="askbtn" type="button" onclick={ask}>Pusula'ya sor</button>{#if werr}<span class="sub"> {werr}</span>{/if}{/if}
  </div>
  <div class="stat">
    <div><small>Sinyal gelmeden önce</small><b class={once == null ? '' : once >= 0 ? 'up' : 'dn'}>{sgn(once)}</b></div>
    <div><small>Sinyalden sonra · {l.lab}</small><b class={l.p == null ? '' : l.p >= 0 ? 'up' : 'dn'}>{sgn(l.p)}</b></div>
    <button class="fbtn" type="button" onclick={() => toggleTakip(x)}>{fav ? 'Takipten çıkar' : 'Takibe al'}</button>
  </div>
</article>
