<script>
  import { S } from './store.svelte.js';
  import { base, LS, kurLink } from './api.js';
  const host = (() => { try { return new URL(base()).host; } catch (e) { return ''; } })();
  let hazir = $state(false);
  const standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone;
  function hazirla() { history.replaceState(null, '', location.pathname + kurLink()); hazir = true; }
  function clearChat() { LS.set('yeniSorH', []); location.reload(); }
</script>

<header class="hd"><b>Menü</b><span class="sub">yeni Pusula önizlemesi</span></header>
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
  <a class="row glass" href="../">Eski Pusula'yı aç<span class="sub">Grafik, Alarm, İşlemlerim, Haberler, Ayarlar ve tüm eski ekranlar orada</span></a>
  <div class="row glass">Sunucu<span class="sub">{host || 'ayarlı değil'} · eski Pusula ile aynı</span></div>
  <div class="row glass">Takipteki sinyaller<span class="sub">{S.takip.length} sinyal, bu cihazda saklı</span></div>
  <button class="row glass" type="button" onclick={clearChat}>Sohbet geçmişini temizle<span class="sub">yalnız bu cihazdaki Sor geçmişi silinir</span></button>
  <p class="note">Bu, yeni Pusula'nın ilk sürümü. Sinyaller, fiyatlar ve karne eski Pusula ile aynı sunucudan gelir; sinyal kuralları değişmedi.</p>
</div>
