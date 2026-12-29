<script>
  import { onMount, tick } from 'svelte';
  import { S, live, key, toggleTakip, gunSec } from './store.svelte.js';
  import { trDay } from './api.js';
  import Card from './Card.svelte';

  let filt = $state('hepsi');
  // tarih seçici: Bugün, Dün (önceki iş günü), takvimden gün
  const bugun = trDay();
  const dun = (() => { let t = Date.now(); for (let k = 0; k < 7; k++) { t -= 864e5; const d = trDay(t), wd = new Date(d + 'T12:00:00Z').getUTCDay(); if (wd > 0 && wd < 6) return d; } return trDay(t); })();
  const enEski = trDay(Date.now() - 59 * 864e5);
  const gunAd = d => new Date(d + 'T12:00:00Z').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
  function sec(d) { filt = 'hepsi'; ai = 0; gunSec(d === bugun ? '' : d); }
  const items = $derived(S.list.filter(x => filt === 'hepsi' ? true : filt === 'acik' ? !live(x).closed : S.takip.includes(key(x))));
  let feedEl, ai = $state(0);
  const cur = $derived(items[ai]);

  let io;
  function observe() {
    io?.disconnect();
    io = new IntersectionObserver(es => { for (const e of es) if (e.intersectionRatio > 0.6) ai = +e.target.dataset.i; }, { root: feedEl, threshold: [0.6] });
    feedEl.querySelectorAll('.slot').forEach(s => io.observe(s));
  }
  async function goTo(i, smooth = true) {
    await tick(); const sl = feedEl?.querySelector(`.slot[data-i="${i}"]`);
    if (!sl) return; const top = sl.offsetTop - feedEl.offsetTop;
    if (feedEl.scrollTo) feedEl.scrollTo({ top, behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto' }); else feedEl.scrollTop = top;
  }
  $effect(() => { items.length; tick().then(observe); });
  $effect(() => {
    const f = S.focus; if (!f) return;
    filt = 'hepsi'; const i = S.list.findIndex(x => key(x) === f); S.focus = null;
    if (i >= 0) { ai = i; goTo(i, false); }
  });
  onMount(() => () => io?.disconnect());
  function next() { if (ai < items.length - 1) goTo(ai + 1); }
  function fling(d) { if (d > 0 && cur && !S.takip.includes(key(cur))) toggleTakip(cur); try { window.Telegram?.WebApp?.HapticFeedback?.impactOccurred('light'); } catch (e) {} next(); }
  function keys(e) { if (e.key === 'ArrowRight') { e.preventDefault(); fling(1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); fling(-1); } }
</script>

<header class="hd">
  <b>Sinyaller</b>
  <span class="live">{items.length ? `${ai + 1} / ${items.length}` : ''} · takipte {S.takip.length}</span>
</header>
<div class="chips" role="group" aria-label="Süzgeç">
  <button type="button" class={{on: filt === 'hepsi'}} onclick={() => { filt = 'hepsi'; ai = 0; }}>Tümü</button>
  <button type="button" class={{on: filt === 'acik'}} onclick={() => { filt = 'acik'; ai = 0; }}>Açık</button>
  <button type="button" class={{on: filt === 'takip'}} onclick={() => { filt = 'takip'; ai = 0; }}>Takipte</button>
</div>
<div class="chips gunler" role="group" aria-label="Gün">
  <button type="button" class={{on: !S.gun}} onclick={() => sec(bugun)}>Bugün</button>
  <button type="button" class={{on: S.gun === dun}} onclick={() => sec(dun)}>Dün</button>
  <label class={['tarih', { on: S.gun && S.gun !== dun }]}>{S.gun && S.gun !== dun ? gunAd(S.gun) : 'Tarih seç'}
    <input type="date" min={enEski} max={bugun} value={S.gun || bugun} onchange={e => e.target.value && sec(e.target.value)} />
  </label>
</div>
{#if S.gun}<p class="note">{gunAd(S.gun)} sinyalleri{S.gunYuk ? ' yükleniyor…' : ''}</p>
{:else if !S.today && S.list.length}<p class="note">Bugün henüz sinyal yok; son işlem gününün sinyalleri.</p>{/if}
{#if S.err}<p class="warn">Sinyaller şu an alınamadı ({S.err}).</p>{/if}
<div class="feed" bind:this={feedEl} tabindex="0" aria-label="Sinyal kartları; yukarı kaydır, sağ ok takibe al, sol ok geç" onkeydown={keys}>
  {#each items as x, i (key(x))}
    <div class="slot" data-i={i}><Card {x} active={Math.abs(i - ai) <= 1} onfling={fling} /></div>
  {:else}
    <div class="empty"><b>{filt === 'takip' ? 'Takipte sinyal yok' : 'Sinyal yok'}</b><span class="sub">{filt === 'takip' ? 'Kartı sağa çekerek takibe alabilirsin.' : S.gunYuk ? 'Yükleniyor…' : S.gun ? 'Bu günde sinyal yok.' : 'Yeni sinyal gelince burada belirir.'}</span></div>
  {/each}
</div>
{#if items.length}
  <div class="act">
    <button class="no" type="button" onclick={() => fling(-1)}>Geç</button>
    <button class="yes" type="button" onclick={() => fling(1)}>Takibe al</button>
  </div>
{/if}
