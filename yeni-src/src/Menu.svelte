<script>
  import { S } from './store.svelte.js';
  import { base, LS } from './api.js';
  const host = (() => { try { return new URL(base()).host; } catch (e) { return ''; } })();
  function clearChat() { LS.set('yeniSorH', []); location.reload(); }
</script>

<header class="hd"><b>Menü</b><span class="sub">yeni Pusula önizlemesi</span></header>
<div class="scroll menu">
  <a class="row glass" href="../">Eski Pusula'yı aç<span class="sub">Grafik, Alarm, İşlemlerim, Haberler, Ayarlar ve tüm eski ekranlar orada</span></a>
  <div class="row glass">Sunucu<span class="sub">{host || 'ayarlı değil'} · eski Pusula ile aynı</span></div>
  <div class="row glass">Takipteki sinyaller<span class="sub">{S.takip.length} sinyal, bu cihazda saklı</span></div>
  <button class="row glass" type="button" onclick={clearChat}>Sohbet geçmişini temizle<span class="sub">yalnız bu cihazdaki Sor geçmişi silinir</span></button>
  <p class="note">Bu, yeni Pusula'nın ilk sürümü. Sinyaller, fiyatlar ve karne eski Pusula ile aynı sunucudan gelir; sinyal kuralları değişmedi.</p>
</div>
