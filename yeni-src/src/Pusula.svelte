<script>
  import { onMount } from 'svelte';
  import { S, live, openSignal, openChart, loadFeed } from './store.svelte.js';
  import { sonar, SWEEP } from './sonar.js';
  import { karne, srcName, sgn, tr, trClock, trDay } from './api.js';
  import { setTab } from './store.svelte.js';

  const idx = $derived(S.q.XU100 ? S.q.XU100.ch : null);
  const x30 = $derived(S.q.XU030 ? S.q.XU030.ch : null);
  const rows = $derived(S.list.map(x => ({ x, l: live(x) })));
  const open = $derived(rows.filter(r => !r.l.closed && r.l.p != null));
  const avg = $derived(open.length ? open.reduce((a, r) => a + r.l.p, 0) / open.length : null);
  const closed = $derived(rows.filter(r => r.l.closed && r.l.p != null));
  const avgC = $derived(closed.length ? closed.reduce((a, r) => a + r.l.p, 0) / closed.length : null);
  const best = $derived([...rows].filter(r => r.l.p != null).sort((a, b) => b.l.p - a.l.p)[0]);
  const kr = $derived(karne(S.st));
  const krMax = $derived(Math.max(0.01, ...kr.map(k => Math.abs(k.avg))));

  // pusula noktaları: en çok kazanan merkeze yakın, açı hisseye göre sabit
  const hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360; return h; };
  const blips = $derived.by(() => {
    const top = [...rows].sort((a, b) => (b.l.p ?? -99) - (a.l.p ?? -99)).slice(0, 8);
    return top.map((r, i) => {
      const a = hash(r.x.sym + r.x.src), rad = 48 + i * 13, th = (a - 90) * Math.PI / 180;
      return { r, a, cx: 170 + rad * Math.cos(th), cy: 170 + rad * Math.sin(th), up: (r.l.p ?? 0) >= 0 };
    });
  });

  let cv, needle, halos = $state([]);
  const press = () => idx == null ? 0.5 : Math.max(0, Math.min(1, 0.5 + idx / 4));
  onMount(() => {
    const s = sonar(cv, press);
    let ang = 0, vel = 0, raf = 0;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const t0 = performance.now();
    const f = now => {
      raf = requestAnimationFrame(f);
      const target = (press() - 0.5) * 160;
      if (reduce.matches) ang = target; else { vel = (vel + (target - ang) * 0.04) * 0.86; ang += vel; }
      if (needle) needle.style.transform = `rotate(${ang.toFixed(2)}deg)`;
      if (!reduce.matches) {
        const sw = (90 + (now - t0) / 1000 * SWEEP * 180 / Math.PI) % 360;
        halos = blips.map(b => { const d = (sw - b.a + 360) % 360; return d < 60 ? 1 - d / 60 : 0; });
      }
    };
    raf = requestAnimationFrame(f);
    return () => { cancelAnimationFrame(raf); s.destroy(); };
  });

  let voice = $state('Sesli özet');
  function speak() {
    const parts = ['Piyasa özeti.'];
    if (idx != null) parts.push(`Bist yüz yüzde ${tr(Math.abs(idx))} ${idx >= 0 ? 'artıda' : 'ekside'}.`);
    parts.push(S.list.length ? `${S.today ? 'Bugün' : 'Son işlem gününde'} ${S.list.length} sinyal var.` : 'Bugün henüz sinyal yok.');
    if (best) parts.push(`En iyi giden ${best.x.sym}, yüzde ${tr(Math.abs(best.l.p))} ${best.l.p >= 0 ? 'artıda' : 'ekside'}.`);
    try {
      const ss = window.speechSynthesis; if (!ss) throw 0;
      ss.cancel(); const u = new SpeechSynthesisUtterance(parts.join(' ')); u.lang = 'tr-TR';
      u.onstart = () => voice = 'Okuyor'; u.onend = () => voice = 'Sesli özet'; u.onerror = () => voice = 'Ses kapalı';
      ss.speak(u);
    } catch (e) { voice = 'Ses kapalı'; }
  }
  const dayLab = $derived(S.today ? 'Bugün' : (S.day ? S.day.slice(8) + '.' + S.day.slice(5, 7) : ''));
</script>

<header class="hd">
  <b>Pusula</b>
  <span class="live"><i></i>{S.updated ? trClock(S.updated) : 'bağlanıyor'}</span>
</header>
<div class="scroll">
  <div class="hero">
    <canvas bind:this={cv} aria-hidden="true"></canvas>
    <svg viewBox="0 0 340 340" role="img" aria-label="Pusula: ibre BIST 100'ün yönünü, noktalar sinyalleri gösteriyor">
      <g fill="#a6e3da" font-size="13" font-family="Inter,sans-serif" text-anchor="middle"><text x="170" y="24">YÜKSELİŞ</text><text x="170" y="326">DÜŞÜŞ</text></g>
      <g bind:this={needle} style="transform-origin:170px 170px"><path d="M170 66 L181 170 L170 184 L159 170 Z" fill="#3ee6b4" /><path d="M170 274 L181 170 L170 156 L159 170 Z" fill="#2a5a61" /></g>
      <circle cx="170" cy="170" r="8" fill="#e8f6f4" />
      {#each blips as b, i (b.r.x.sym + b.r.x.src + b.r.x.t)}
        <g class="blip" tabindex="0" role="button" aria-label="{b.r.x.sym} sinyalini aç" onclick={() => openSignal(b.r.x)} onkeydown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), openSignal(b.r.x))}>
          <circle cx={b.cx} cy={b.cy} r="22" fill="transparent" />
          <circle cx={b.cx} cy={b.cy} r={9 + (halos[i] || 0) * 10} fill={b.up ? '#3ee6b4' : '#ff8a94'} opacity={(halos[i] || 0) * 0.7} />
          <circle class="b" cx={b.cx} cy={b.cy} r="8" fill={b.up ? '#3ee6b4' : '#ff8a94'} />
          <text x={b.cx} y={b.cy - 14} fill="#e8f6f4" font-size="13" text-anchor="middle" font-family="Inter,sans-serif" font-weight="600">{b.r.x.sym}</text>
        </g>
      {/each}
    </svg>
  </div>

  <div class="pulse">
    <div class="glass"><small>BIST 100</small><b class={idx == null ? '' : idx >= 0 ? 'up' : 'dn'}>{sgn(idx)}</b></div>
    <div class="glass"><small>BIST 30</small><b class={x30 == null ? '' : x30 >= 0 ? 'up' : 'dn'}>{sgn(x30)}</b></div>
    <div class="glass"><small>{dayLab} sinyal</small><b>{S.list.length}</b></div>
  </div>
  <div class="center"><button class="voice glass" type="button" onclick={speak}>
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 10v4M8 7v10M12 4v16M16 7v10M20 10v4" /></svg>{voice}
  </button></div>

  {#if S.err}<p class="warn">{S.list.length ? 'Sinyaller şu an yenilenemedi, ' + trClock(S.feedAt) + ' itibarıyla gösteriliyor.' : 'Sinyaller şu an alınamadı (' + S.err + ').'} <button class="yenile" type="button" onclick={() => loadFeed()}>Tekrar dene</button></p>{/if}
  {#if !S.today && S.list.length}<p class="note">Bugün henüz sinyal yok; {dayLab} sinyalleri gösteriliyor.</p>{/if}

  {#if S.list.length}
    <div class="tick" aria-hidden="true"><div>
      {#each S.list.slice(0, 14) as x}<span><b>{x.sym}</b> {S.q[x.sym] ? tr(S.q[x.sym].px) : ''} <span class={(S.q[x.sym]?.ch ?? 0) >= 0 ? 'up' : 'dn'}>{S.q[x.sym] ? sgn(S.q[x.sym].ch) : ''}</span></span>{/each}
    </div></div>
  {/if}

  <div class="grid">
    <div class="w glass">
      <span class="t">{open.length ? 'Açık sinyallerin ortalaması' : 'Kapanan sinyallerin ortalaması'}</span>
      {#if open.length}<span class="big {avg >= 0 ? 'up' : 'dn'}">{sgn(avg)}</span><span class="sub">{open.length} açık işlem, canlı</span>
      {:else if closed.length}<span class="big {avgC >= 0 ? 'up' : 'dn'}">{sgn(avgC)}</span><span class="sub">{closed.length} işlem, +%3/−%1 ölçüsüyle</span>
      {:else}<span class="big">–</span><span class="sub">sinyal bekleniyor</span>{/if}
    </div>
    <button class="w glass" type="button" disabled={!best} onclick={() => best && openSignal(best.x)}>
      <span class="t">{S.today ? 'Günün en iyisi' : 'O günün en iyisi'}</span>
      {#if best}<b class="bsym">{best.x.sym}</b><span class="sub">{srcName(best.x.src)} · <span class={best.l.p >= 0 ? 'up' : 'dn'}>{sgn(best.l.p)}</span></span>
      {:else}<b class="bsym">–</b><span class="sub">henüz yok</span>{/if}
    </button>

    <div class="w wide glass">
      <span class="t">Sinyaller · dokun, kartı aç</span>
      {#if rows.length}
        {#each rows.slice(0, 6) as r (r.x.sym + r.x.src + r.x.t)}
          <div class="pos">
            <button class="psym" type="button" aria-label="{r.x.sym} grafiğini aç" onclick={() => openChart(r.x)}>{r.x.sym}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4v3M7 17v3M5 7h4v10H5zM17 3v5M17 15v4M15 8h4v7h-4z" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
            <button class="pkart" type="button" onclick={() => openSignal(r.x)}>
              <span class="sub">{srcName(r.x.src)} · {trClock(r.x.t)}</span>
              <span class="r"><b class={r.l.p == null ? '' : r.l.p >= 0 ? 'up' : 'dn'}>{sgn(r.l.p)}</b><span class="sub">{r.l.lab}</span></span>
            </button>
          </div>
        {/each}
        {#if rows.length > 6}<button class="more" type="button" onclick={() => openSignal(rows[6].x)}>Tümü ({rows.length})</button>{/if}
      {:else}<p class="sub">{S.err ? 'Sinyaller alınamadı, birazdan kendiliğinden yeniden denenecek.' : 'Henüz sinyal yok.'}</p>{/if}
    </div>

    <div class="w wide glass">
      <span class="t">Karne · son 10 gün, işlem başı (+%3 hedef / −%1 stop)</span>
      {#if kr.length}
        <div class="bars">
          {#each kr as k}
            <div><span>{k.ad}</span><i style="width:{Math.abs(k.avg) / krMax * 50}%;background:{k.avg >= 0 ? '#3ee6b4' : '#ff8a94'}"></i><em class={k.avg >= 0 ? 'up' : 'dn'}>{sgn(k.avg)}</em></div>
          {/each}
        </div>
        <p class="sub">Masraf düşülmeden.</p>
      {:else}<p class="sub">Karne yükleniyor…</p>{/if}
      <button class="more" type="button" onclick={() => setTab('karne')}>Karnenin tamamı: kalan ve çıkan sinyaller</button>
    </div>
  </div>
</div>
