<script>
  import { tick } from 'svelte';
  import { S, toast } from './store.svelte.js';
  import { sor, LS } from './api.js';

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
    {:else if m.a}<div class="msg ai"><b>Pusula</b>{m.shown || m.a}</div>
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
