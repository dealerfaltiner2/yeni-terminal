<script>
  import { LS } from './api.js';
  import { start } from './store.svelte.js';
  let v = $state(''), err = $state('');
  const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  function save(e) {
    e.preventDefault();
    const u = v.trim();
    if (!/^wss?:\/\/[^/\s]+\/\S+/.test(u)) { err = 'Adres wss:// ile başlamalı ve sonunda anahtar olmalı.'; return; }
    LS.set('tvproxy', u); start();
  }
</script>

<div class="setup">
  <h1>Yeni Pusula</h1>
  {#if standalone}
    <p>Bu ana ekran uygulaması ayarları Safari'den alamadı. Safari'de Pusula'yı aç, Menü'de "Ana ekran için hazırla"ya bas, bu ikonu silip Paylaş > Ana Ekrana Ekle ile yeniden ekle. Ayarların ve cihaz onayın birlikte gelir.</p>
    <p>Ya da sunucu adresini buraya yapıştır.</p>
  {:else}
    <p>Bu cihazda sunucu adresi bulunamadı. Eski Pusula'nın Ayarlar ekranındaki sunucu adresini buraya yapıştır.</p>
  {/if}
  <form onsubmit={save}>
    <label for="srv">Sunucu adresi</label>
    <input id="srv" bind:value={v} placeholder="wss://…workers.dev/…" autocomplete="off" autocapitalize="off" spellcheck="false">
    {#if err}<p class="warn">{err}</p>{/if}
    <button type="submit">Kaydet ve aç</button>
  </form>
  <a href="../?eski=1">Eski Pusula'yı aç</a>
</div>
