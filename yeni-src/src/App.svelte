<script>
  import { onMount } from 'svelte';
  import { S, setTab, start } from './store.svelte.js';
  import { LS } from './api.js';
  import Pusula from './Pusula.svelte';
  import Sinyaller from './Sinyaller.svelte';
  import Sor from './Sor.svelte';
  import Grafik from './Grafik.svelte';
  import Menu from './Menu.svelte';
  import Karne from './Karne.svelte';
  import Ayarlar from './Ayarlar.svelte';
  import Kurulum from './Kurulum.svelte';
  import Onay from './Onay.svelte';

  onMount(() => {
    try { const tg = window.Telegram?.WebApp; if (tg) { tg.ready(); tg.expand(); tg.setHeaderColor?.('#04161a'); tg.setBackgroundColor?.('#04161a'); } } catch (e) {}
    start();
  });

  const tabs = [
    { k: 'home', ad: 'Pusula', ic: 'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18zM15.5 8.5l-2.2 5-4.8 2 2.2-5z' },
    { k: 'sig', ad: 'Sinyaller', ic: 'M13 3L5 13h6l-1 8 8-10h-6z' },
    { k: 'chart', ad: 'Grafik', ic: 'M7 4v3M7 17v3M5 7h4v10H5zM17 3v5M17 15v4M15 8h4v7h-4z' },
    { k: 'ask', ad: 'Sor', ic: 'M21 12a8 8 0 0 1-12 7l-5 1 1-4a8 8 0 1 1 16-4z' },
    { k: 'menu', ad: 'Menü', ic: 'M4 6h16M4 12h16M4 18h16' }
  ];
</script>

<div class="app">
  {#if S.toast}
    <div class="toast glass" role="status">
      <div><b>{S.toast.msg}</b>{#if S.toast.sub}<div class="sub">{S.toast.sub}</div>{/if}</div>
      {#if S.toast.act}<button type="button" onclick={() => { const a = S.toast.act; S.toast = null; a(); }}>Aç</button>{/if}
    </div>
  {/if}

  {#if !S.ready}
    <Kurulum />
  {:else if S.gate}
    <Onay />
  {:else}
    <main class="scr">
      {#if S.tab === 'home'}<Pusula />
      {:else if S.tab === 'sig'}<Sinyaller />
      {:else if S.tab === 'chart'}<Grafik />
      {:else if S.tab === 'ask'}<Sor />
      {:else if S.tab === 'karne'}<Karne />
      {:else if S.tab === 'ayarlar' && (S.sahip || LS.get('ownTok', ''))}<Ayarlar />
      {:else}<Menu />{/if}
    </main>
    <nav class="tabbar" aria-label="Sekmeler">
      {#each tabs as t}
        <button type="button" class={{on: S.tab === t.k}} aria-current={S.tab === t.k ? 'page' : undefined} onclick={() => setTab(t.k)}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={t.ic} /></svg>
          {t.ad}
        </button>
      {/each}
    </nav>
  {/if}
</div>
