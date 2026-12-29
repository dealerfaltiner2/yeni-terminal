<script>
  import { S, setTab } from './store.svelte.js';
  import { base, LS, kurLink, sahipKodGir } from './api.js';
  let sahip = $state(!!LS.get('ownTok', ''));   // ana cihaz: eski Pusula'daki sahip kodu bu cihazda kayıtlı
  let kodAcik = $state(false), kod = $state(''), kodHata = $state(''), kodBusy = $state(false);
  // eski Pusula iPhone'da ayrı depolu pencerede açılır: ana cihaz kodu çapayla (#, sunucuya gitmez) taşınır, orada hemen silinir
  const ayarHref = () => { const t = LS.get('ownTok', ''); return '../?eski=1&tab=set' + (/^[0-9a-f]{40}$/.test(t) ? '#sahip=' + t : ''); };
  async function kodKaydet(e) { e.preventDefault(); kodBusy = true; kodHata = await sahipKodGir(kod); kodBusy = false; if (!kodHata) { sahip = true; kod = ''; kodAcik = false; } }
  const host = (() => { try { return new URL(base()).host; } catch (e) { return ''; } })();
  let hazir = $state(false);
  const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  function hazirla() { history.replaceState(null, '', location.pathname + kurLink()); hazir = true; }
  function clearChat() { LS.set('yeniSorH', []); location.reload(); }
</script>

<header class="hd"><b>Menü</b><span class="sub">yeni Pusula</span></header>
<div class="scroll menu">
  {#if !standalone}
    <div class="row glass">Ana ekrana ekle
      {#if !hazir}
        <span class="sub">Yeni ikonla telefonun ana ekranına uygulama olarak ekler. Önce bu düğmeye bas, sonra Safari'de adımları izle; ayarların ve cihaz onayın taşınır.</span>
        <button class="askbtn" type="button" onclick={hazirla}>Ana ekran için hazırla</button>
      {:else}
        <span class="sub">Hazır. Şimdi Safari'nin alt çubuğundaki Paylaş düğmesine bas, "Ana Ekrana Ekle"yi seç ve "Ekle" de. Eski Pusula ikonunu istersen sonra silebilirsin.</span>
      {/if}
    </div>
  {/if}
  {#if sahip}
    <button class="row glass" type="button" onclick={() => setTab('ayarlar')}>Ayarlar<span class="sub">Yalnız ana cihazda görünür: ana sunucu, bağlı cihazlar ve onay, cihaz adı</span></button>
  {:else}
    <div class="row glass">
      <button class="kodbtn" type="button" onclick={() => kodAcik = !kodAcik}>Ana cihaz kodunu gir<span class="sub">Ana cihaz sahibi için: kodu girince Ayarlar burada açılır</span></button>
      {#if kodAcik}
        <form class="kodf" onsubmit={kodKaydet}>
          <input id="sahipkod" bind:value={kod} placeholder="Kodu buraya yapıştır" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Ana cihaz kodu">
          <button class="askbtn" type="submit" disabled={kodBusy}>{kodBusy ? 'Kontrol ediliyor…' : 'Kaydet'}</button>
        </form>
        {#if kodHata}<span class="sub dn">{kodHata}</span>{/if}
      {/if}
    </div>
  {/if}
  <button class="row glass" type="button" onclick={() => setTab('karne')}>Karne<span class="sub">Her sinyal kaynağının işlem başı sonucu: kalanlar ve çıkanlar</span></button>
  <a class="row glass" href="../?eski=1">Eski Pusula'yı aç<span class="sub">Grafik, Alarm, İşlemlerim, Haberler, Ayarlar ve tüm eski ekranlar orada</span></a>
  <div class="row glass">Sunucu<span class="sub">{host || 'ayarlı değil'} · eski Pusula ile aynı</span></div>
  <div class="row glass">Takipteki sinyaller<span class="sub">{S.takip.length} sinyal, bu cihazda saklı</span></div>
  <button class="row glass" type="button" onclick={clearChat}>Sohbet geçmişini temizle<span class="sub">yalnız bu cihazdaki Sor geçmişi silinir</span></button>
  <p class="note">Pusula'nın ana adresi artık bu yeni sürümü açar. Sinyaller, fiyatlar ve karne eski Pusula ile aynı sunucudan gelir. Telegram grubu ve sinyal motoru eski Pusula ile çalışmaya devam eder.</p>
</div>

<style>
  .kodbtn{all:unset;display:flex;flex-direction:column;gap:2px;cursor:pointer;font-weight:600}
  .kodf{display:flex;gap:8px;margin-top:10px}
  .kodf input{flex:1;min-width:0;min-height:44px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.25);color:var(--ink);padding:0 12px;font-size:16px}
</style>
