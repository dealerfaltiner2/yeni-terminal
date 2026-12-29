// v16.7 SÜRÜM KONTROLÜ: ana ekran uygulamasında sayfa tarayıcı önbelleğinden (GitHub Pages ~10 dk) eski gelebilir.
// Açılışta ve uygulamaya her dönüşte index.html önbelleksiz okunur; içindeki betik adı bu sayfanınkinden farklıysa
// sayfa sorgulu adresle (önbelleği aşar) bir kez yeniden açılır. Oturumda en çok 2 deneme (döngü olmasın).
const ad = s => (String(s || '').match(/index-[\w-]+\.js/) || [''])[0];
export function guncelTemizle() {
  if (/[?&]v=\d+/.test(location.search) && !/[?&]kur=/.test(location.search)) { try { history.replaceState(null, '', location.pathname + location.hash); } catch (e) {} }
}
export async function guncelKontrol() {
  try {
    const bu = ad([...document.scripts].map(s => s.src).find(s => /index-[\w-]+\.js/.test(s)));
    if (!bu) return false;
    const r = await fetch('./index.html?t=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) return false;
    const yeni = ad(await r.text());
    if (!yeni || yeni === bu) return false;
    const n = +(sessionStorage.getItem('guncelN') || 0);
    if (n >= 2) return false;
    sessionStorage.setItem('guncelN', String(n + 1));
    location.replace(location.pathname + '?v=' + Date.now());
    return true;
  } catch (e) { return false; }
}
export function guncelBaslat() {
  setTimeout(guncelKontrol, 1500);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) guncelKontrol(); });
}
