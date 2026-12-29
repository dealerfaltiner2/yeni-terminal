<script>
  import { setTab } from './store.svelte.js';
  import { sgn } from './api.js';
  let K = $state(null), err = $state('');
  fetch('./karne.json', { cache: 'no-cache' }).then(r => r.json()).then(j => { K = j; }).catch(() => { err = 'Karne yüklenemedi.'; });
  const gun = d => { try { return new Date(d + 'T12:00:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }); } catch (e) { return d; } };
  const cls = v => v == null ? '' : v >= 0 ? 'up' : 'dn';
  const kc = k => k === 'Kalır' ? 'kal' : k === 'Çıkar' ? 'cik' : 'izl';
</script>

<header class="hd"><b>Karne</b><button class="kgeri" type="button" onclick={() => setTab('home')}>Kapat</button></header>
<div class="scroll menu karne">
  {#if K}
    <p class="note">{K.olcu} {gun(K.at)} itibarıyla.</p>

    <div class="row glass">
      Gruba giden sinyaller, {K.grupDonem}
      <span class="sub">Telegram grubuna gidenlerin hepsi işlem başına ekside.</span>
      {#each K.grup as g}
        <div class="kl"><span>{g.ad}{#if g.not} <span class="sub">({g.not})</span>{/if}</span><span class="sub">{g.n} işlem</span><b class={cls(g.ort)}>{sgn(g.ort)}</b></div>
      {/each}
    </div>

    <div class="row glass">
      Tüm kaynaklar
      <span class="sub">Sol: {K.donem[0]} · Sağ: {K.donem[1]}. Kalır = iki dönemde de artıda, Çıkar = son dönemde ya da her dönemde ekside, İzlenir = kanıt yetersiz.</span>
      {#each K.kaynak as r (r.k)}
        <div class="kr">
          <span class="kad"><b>{r.ad}</b><span class="sub">{r.neden}</span></span>
          <span class="kv"><em class={cls(r.p1?.ort)}>{r.p1 ? sgn(r.p1.ort) : '–'}</em><small>{r.p1 ? r.p1.n + ' işlem' : ''}</small></span>
          <span class="kv"><em class={cls(r.p2?.ort)}>{r.p2 ? sgn(r.p2.ort) : '–'}</em><small>{r.p2 ? r.p2.n + ' işlem' : ''}</small></span>
          <span class="kk {kc(r.karar)}">{r.karar}</span>
        </div>
      {/each}
    </div>
    <p class="note">Bu bir önizleme: canlı sinyaller ve Telegram'a gidenler henüz değişmedi.</p>
  {:else}<p class="note">{err || 'Karne yükleniyor…'}</p>{/if}
</div>

<style>
  .kgeri{border:1px solid rgba(255,255,255,.2);background:transparent;color:var(--ink);border-radius:12px;min-height:40px;padding:0 14px;font-weight:600}
  .kl{display:grid;grid-template-columns:1fr auto auto;gap:10px;align-items:baseline;padding:8px 0 0;font-weight:500}
  .kr{display:grid;grid-template-columns:minmax(0,1fr) 62px 62px 62px;gap:6px;align-items:center;padding:10px 0 0;border-top:1px solid rgba(255,255,255,.08);margin-top:8px;font-weight:500}
  .kad{display:flex;flex-direction:column;min-width:0}
  .kv{display:flex;flex-direction:column;align-items:flex-end;font-variant-numeric:tabular-nums}
  .kv em{font-style:normal;font-weight:700}
  .kv small{font-size:12px;color:var(--mut)}
  .kk{justify-self:end;font-size:13px;font-weight:700;border-radius:999px;padding:3px 9px}
  .kal{background:rgba(62,230,180,.18);color:var(--up)}
  .cik{background:rgba(255,138,148,.16);color:var(--dn)}
  .izl{background:rgba(255,255,255,.1);color:var(--ink)}
</style>
