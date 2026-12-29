<script>
  import { tick } from 'svelte';
  import { S, toast, openChart } from './store.svelte.js';
  import { sor, LS, hisseListe } from './api.js';

  // cevaptaki hisse kodlarına dokununca grafik açılır
  let kodlar = $state(new Set());
  hisseListe().then(l => { kodlar = new Set(l.map(x => x[0])); }).catch(() => {});
  function parca(t) {
    const set = new Set([...kodlar, ...S.list.map(x => x.sym)]), out = []; let son = 0;
    for (const m of String(t).matchAll(/\b[A-Z][A-Z0-9]{2,5}\b/g)) { if (!set.has(m[0])) continue; if (m.index > son) out.push({ t: t.slice(son, m.index) }); out.push({ t: m[0], s: m[0] }); son = m.index + m[0].length; }
    if (son < t.length) out.push({ t: t.slice(son) });
    return out;
  }

  let H = $state(LS.get('yeniSorH', []));
  let q = $state(''), busy = $state(false), chat;
  const sugg = $derived([
    ...(S.list[0] ? [`${S.list[0].sym} sinyali ne durumda?`] : []),
    'Bugün karne nasıl?', 'Gece Kuşu sepeti hazır mı?', 'Piyasa şu an nasıl?'
  ]);
  const syms = t => { const set = new Set(S.list.map(x => x.sym)); return [...new Set((t.toUpperCase().match(/[A-ZÇĞİÖŞÜ0-9]{3,6}/g) || []).map(w => w.replace(/İ/g, 'I')))].filter(w => set.has(w)); };
  async function scrollEnd() { await tick(); if (chat) chat.scrollTop = chat.scrollHeight; }
  async function send(text) {
    const t = String(text || '').trim(); if (!t || busy) return;
    q = ''; busy = true;
    const item = { q: t, a: '', shown: '', err: '' }; H.push(item); const it = H[H.length - 1]; scrollEnd();
    try {
      const old = H.filter(o => o.a && o !== it).slice(-3).map(o => ({ q: o.q, a: o.a }));
      it.a = await sor(t, old, syms(t));
      const w = it.a.split(' '); let k = 0;
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) it.shown = it.a;
      else await new Promise(res => { const tm = setInterval(() => { k++; it.shown = w.slice(0, k).join(' '); scrollEnd(); if (k >= w.length) { clearInterval(tm); res(); } }, 55); });
    } catch (e) { it.err = e.message; }
    busy = false; scrollEnd();
    LS.set('yeniSorH', H.filter(o => o.a).slice(-20).map(o => ({ q: o.q, a: o.a })));
  }
  function mic() {
    const R = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!R) { toast('Bu cihazda sesle sorma yok', 'Yazarak sorabilirsin'); return; }
    try {
      const r = new R(); r.lang = 'tr-TR'; r.interimResults = false;
      r.onresult = e => { const t = e.results[0][0].transcript; send(t); };
      r.onerror = () => toast('Ses anlaşılamadı', 'Tekrar dene ya da yaz');
      r.start(); toast('Dinliyorum…', 'Sorunu söyle');
    } catch (e) { toast('Mikrofon açılamadı', ''); }
  }
  scrollEnd();
</script>

<header class="hd"><b>Pusula'ya sor</b><span class="sub">sinyal, karne ve KAP'a bakar</span></header>
<div class="chat" bind:this={chat} aria-live="polite">
  {#if !H.length}<div class="msg ai"><b>Pusula</b>Merhaba. Bir hisseyi, sinyali ya da karneyi sorabilirsin.</div>{/if}
  {#each H as m}
    <div class="msg me">{m.q}</div>
    {#if m.err}<div class="msg ai err"><b>Pusula</b>{m.err}</div>
    {:else if m.a}<div class="msg ai"><b>Pusula</b>{#each parca(m.shown || m.a) as pc}{#if pc.s}<button class="slink" type="button" aria-label="{pc.s} grafiğini aç" onclick={() => openChart(pc.s)}>{pc.t}</button>{:else}{pc.t}{/if}{/each}</div>
    {:else}<div class="msg ai"><b>Pusula</b><span class="sub">düşünüyor…</span></div>{/if}
  {/each}
</div>
<div class="sugg">{#each sugg as s}<button type="button" disabled={busy} onclick={() => send(s)}>{s}</button>{/each}</div>
<form class="ask" onsubmit={e => { e.preventDefault(); send(q); }}>
  <label for="soru" class="vh">Pusula'ya sor</label>
  <input id="soru" bind:value={q} placeholder="Bir şey sor" autocomplete="off" disabled={busy}>
  <button class="mic" type="button" aria-label="Sesle sor" onclick={mic}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg></button>
  <button class="send" type="submit" disabled={busy}>Sor</button>
</form>
