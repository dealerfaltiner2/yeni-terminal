<script>
  import { S, start } from './store.svelte.js';
  let busy = $state(false);
  async function again() { busy = true; await start(); busy = false; }
</script>

<div class="setup">
  {#if S.gate === 'check'}
    <h1>Pusula</h1>
    <p>Sunucuya bağlanıyor…</p>
  {:else if S.gate === 'blocked'}
    <h1>Bu cihaz engelli</h1>
    <p>Ana cihazda eski Pusula'yı aç, Ayarlar ekranındaki "Ana cihaz · Bağlı cihazlar" listesinde "Yeni Pusula" satırının engelini kaldır.</p>
    <button type="button" disabled={busy} onclick={again}>{busy ? 'Bakılıyor…' : 'Tekrar dene'}</button>
  {:else}
    <h1>Onay bekleniyor</h1>
    <p>Yeni Pusula bu telefonda yeni bir cihaz olarak göründü. Ana cihazda eski Pusula'yı aç, Ayarlar ekranında "Ana cihaz · Bağlı cihazlar" listesinde "Yeni Pusula" satırına "Onayla" de. Sonra buradan tekrar dene.</p>
    <button type="button" disabled={busy} onclick={again}>{busy ? 'Bakılıyor…' : 'Onayladım, tekrar dene'}</button>
  {/if}
  <a href="../">Eski Pusula'yı aç</a>
</div>
