<script>
  import { LS } from './api.js';
  import { start } from './store.svelte.js';
  let v = $state(''), err = $state('');
  function save(e) {
    e.preventDefault();
    const u = v.trim();
    if (!/^wss?:\/\/[^/\s]+\/\S+/.test(u)) { err = 'Adres wss:// ile başlamalı ve sonunda anahtar olmalı.'; return; }
    LS.set('tvproxy', u); start();
  }
</script>

<div class="setup">
  <h1>Yeni Pusula</h1>
  <p>Bu cihazda sunucu adresi bulunamadı. Eski Pusula'yı bu cihazda açtıysan adres otomatik gelir; açmadıysan eski Pusula'nın Ayarlar ekranındaki sunucu adresini buraya yapıştır.</p>
  <form onsubmit={save}>
    <label for="srv">Sunucu adresi</label>
    <input id="srv" bind:value={v} placeholder="wss://…workers.dev/…" autocomplete="off" autocapitalize="off" spellcheck="false">
    {#if err}<p class="warn">{err}</p>{/if}
    <button type="submit">Kaydet ve aç</button>
  </form>
  <a href="../">Eski Pusula'yı aç</a>
</div>
