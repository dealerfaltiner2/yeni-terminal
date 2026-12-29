<script>
  import { S, setTab } from './store.svelte.js';
  import { devices, devOk, devBlock, devDel, srvStatus, tgTest, tgGeri, benimId, adKaydet, LS, base } from './api.js';
  let L = $state(null), now = $state(Date.now()), err = $state(''), st = $state(null), busy = $state('');
  let ad = $state(LS.get('devName', '')), adMsg = $state('');
  const me = benimId();
  const host = (() => { try { return new URL(base()).host; } catch (e) { return ''; } })();
  async function yukle() {
    err = '';
    try { const j = await devices(); L = j.list || []; now = j.now || Date.now(); } catch (e) { err = e.message; }
    try { st = await srvStatus(); } catch (e) {}
  }
  yukle();
  const once = t => { const m = Math.round((now - t) / 60000); return m < 1 ? 'şimdi' : m < 60 ? m + ' dk önce' : m < 1440 ? Math.round(m / 60) + ' sa önce' : Math.round(m / 1440) + ' gün önce'; };
  const saat = t => t ? new Date(t).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '–';
  const durum = x => x.blocked ? 'Engelli' : x.ok === 1 ? 'Onaylı' : x.ok === 2 ? 'Üye' : 'Onay bekliyor';
  const dcls = x => x.blocked ? 'dn' : x.ok === 1 ? 'up' : 'wt';
  const motor = $derived(L ? L.find(x => String(x.id).startsWith('motor')) : null);
  const bekleyen = $derived(L ? L.filter(x => !x.ok && !x.blocked).length : 0);
  const acik = $derived(L ? L.filter(x => now - x.last < 20 * 60000).length : 0);
  const liste = $derived(L ? L.filter(x => !String(x.id).startsWith('motor')).sort((a, b) => (!a.ok && !a.blocked ? 0 : 1) - (!b.ok && !b.blocked ? 0 : 1) || b.last - a.last) : []);
  async function islem(f, id, b, soru) {
    if (soru && !confirm(soru)) return;
    busy = id; try { await f(id, b); } catch (e) { err = e.message; } busy = ''; yukle();
  }
  function sil(x) {
    const ad = x.name || 'Bu cihaz', yeni = now - x.last < 7 * 864e5;
    if (!confirm(ad + ' listeden silinsin mi? Tekrar açılırsa yeni cihaz gibi onay bekler.')) return;
    if (yeni && !confirm('Dikkat: ' + ad + ' son 7 günde kullanılmış (' + once(x.last) + '). Yine de silinsin mi?')) return;
    islem(devDel, x.id);
  }
  let tgMsg = $state(''), tgBusy = $state(false);
  async function tgDene() { tgBusy = true; tgMsg = ''; try { const j = await tgTest(); tgMsg = j && j.telegramTest && j.telegramTest.ok ? 'Test mesajı Telegram\'a gitti.' : 'Gitmedi: ' + ((j && j.telegramTest && j.telegramTest.error) || (j && (j.why || j.err)) || 'bilinmeyen hata'); } catch (e) { tgMsg = 'Gitmedi: ' + e.message; } tgBusy = false; yukle(); }
  async function tgGeriYukle() { tgBusy = true; tgMsg = ''; try { const j = await tgGeri(); tgMsg = j && j.ok ? 'Telegram ayarı yedekten geri yüklendi.' : 'Geri yüklenemedi: ' + ((j && j.error) || 'bilinmeyen hata'); } catch (e) { tgMsg = 'Geri yüklenemedi: ' + e.message; } tgBusy = false; yukle(); }
  async function adSakla(e) { e.preventDefault(); try { await adKaydet(ad); adMsg = 'Kaydedildi.'; yukle(); } catch (x) { adMsg = x.message; } }
</script>

<header class="hd"><b>Ayarlar</b><button class="kgeri" type="button" onclick={() => setTab('menu')}>Kapat</button></header>
<div class="scroll menu ayar">
  <div class="row glass">
    Ana sunucu
    {#if motor}
      <span class="sub"><b class={S.bot ? 'up' : 'dn'}>{S.bot ? 'Çalışıyor' : 'Ses vermiyor'}</b> · son haber {once(motor.last)} · sürüm {motor.ver || '–'}</span>
    {:else}<span class="sub">{L ? 'Sunucuya bağlı motor kaydı yok.' : 'Yükleniyor…'}</span>{/if}
    {#if st}<span class="sub">Telegram {st.telegram ? 'bağlı' : 'bağlı değil'} · fiyat alarmı {st.alarms} · sunucu son çalışma {saat(st.lastRun)}{#if st.err} · son hata: {st.err}{/if}</span>{/if}
    <span class="sub">Sunucu: {host}</span>
  </div>

  <div class="row glass">
    Telegram ve sunucu bildirimleri
    {#if st}
      <span class="sub"><b class={st.telegram ? 'up' : 'dn'}>{st.telegram ? 'Telegram bağlı' : 'Telegram ayarı yok'}</b> · fiyat alarmı {st.alarms} · izleme: {(st.watch || []).join(', ') || '–'}</span>
      {#if st.today}<span class="sub">Bugün giden: {st.today.alarm || 0} alarm · {st.today.radar || 0} radar · {st.today.kap || 0} KAP</span>{/if}
      {#if st.health}<span class="sub {st.health.ok ? 'up' : 'dn'}">Veri bağlantısı {st.health.ok ? 'gerçek zamanlı' : 'sorunlu: ' + (st.health.why || '')}</span>{/if}
      {#if !st.telegram}<span class="sub">Sunucudaki yedekte Telegram bilgisi varsa tek dokunuşla geri gelir; anahtar ekranda görünmez.</span>{/if}
      <div class="dva">{#if !st.telegram}<button class="pri" type="button" disabled={tgBusy} onclick={tgGeriYukle}>Telegram'ı yedekten geri yükle</button>{/if}<button type="button" disabled={tgBusy} onclick={tgDene}>{tgBusy ? 'Gönderiliyor…' : "Telegram'a test mesajı gönder"}</button></div>
      {#if tgMsg}<span class="sub">{tgMsg}</span>{/if}
    {:else}<span class="sub">Yükleniyor…</span>{/if}
  </div>

  <div class="row glass">
    Bağlı cihazlar
    {#if L}
      <span class="sub">Şu an açık {acik} · toplam {liste.length}{#if bekleyen} · <b class="wt">{bekleyen} cihaz onay bekliyor</b>{/if}</span>
      {#each liste as x (x.id)}
        <div class="dv">
          <div class="dvb">
            <b>{x.name || 'Adsız cihaz'}{#if x.id === me} <span class="ben">bu cihaz</span>{/if}</b>
            <span class="sub">{x.city || '–'} · {x.app ? 'ana ekran' : 'tarayıcı'} · {once(x.last)}{x.ver ? ' · v' + x.ver : ''}</span>
            <span class="sub {dcls(x)}">{durum(x)}</span>
          </div>
          {#if x.id !== me}
            <div class="dva">
              {#if x.blocked}
                <button type="button" disabled={busy === x.id} onclick={() => islem(devBlock, x.id, false)}>Engeli kaldır</button>
              {:else}
                {#if x.ok !== 1}<button class="pri" type="button" disabled={busy === x.id} onclick={() => islem(devOk, x.id, true)}>Onayla</button>
                {:else}<button type="button" disabled={busy === x.id} onclick={() => islem(devOk, x.id, false, (x.name || 'Bu cihaz') + ' için onay kaldırılsın mı? Cihaz tekrar onay bekler.')}>Onayı kaldır</button>{/if}
                <button class="dng" type="button" disabled={busy === x.id} onclick={() => islem(devBlock, x.id, true, (x.name || 'Bu cihaz') + ' engellensin mi? Canlı veri kesilir, istediğin zaman kaldırabilirsin.')}>Engelle</button>
              {/if}
              <button class="dng" type="button" disabled={busy === x.id} onclick={() => sil(x)}>Sil</button>
            </div>
          {/if}
        </div>
      {/each}
      <button class="more" type="button" onclick={yukle}>Yenile</button>
    {:else}<span class="sub">{err || 'Yükleniyor…'}</span>{/if}
    {#if err && L}<span class="sub dn">{err}</span>{/if}
  </div>

  <div class="row glass">
    Bu cihazın adı
    <form class="kodf" onsubmit={adSakla}>
      <input bind:value={ad} maxlength="24" placeholder="Örn. Fatih iPhone" aria-label="Cihaz adı">
      <button class="askbtn" type="submit">Kaydet</button>
    </form>
    {#if adMsg}<span class="sub">{adMsg}</span>{/if}
  </div>
  <p class="note">Ayarlar yalnız ana cihazda görünür. Telegram anahtarı, veri kaynağı ve yedek sinyal motorunun kendi ayarlarıdır; motor bilgisayarda bunlarla çalışır. Yanlışlıkla silinmesinler diye burada değiştirilmez, ekranda da gösterilmez.</p>
</div>

<style>
  .kgeri{border:1px solid rgba(255,255,255,.2);background:transparent;color:var(--ink);border-radius:12px;min-height:40px;padding:0 14px;font-weight:600}
  .wt{color:#ffd27a}
  .dv{display:flex;flex-direction:column;gap:8px;padding:12px 0 0;margin-top:10px;border-top:1px solid rgba(255,255,255,.08)}
  .dvb{display:flex;flex-direction:column;gap:2px}
  .ben{font-size:12px;font-weight:600;color:var(--up);background:rgba(62,230,180,.15);border-radius:999px;padding:1px 8px;margin-left:6px}
  .dva{display:flex;gap:8px;flex-wrap:wrap}
  .dva button{min-height:40px;padding:0 14px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:transparent;color:var(--ink);font-weight:600}
  .dva .pri{background:#3ee6b4;color:#04161a;border-color:#3ee6b4}
  .dva .dng{color:var(--dn);border-color:rgba(255,138,148,.5)}
  .kodf{display:flex;gap:8px;margin-top:10px}
  .kodf input{flex:1;min-width:0;min-height:44px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(0,0,0,.25);color:var(--ink);padding:0 12px;font-size:16px}
</style>
