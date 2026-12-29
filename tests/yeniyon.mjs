// v16.4 ana adres yönlendirmesi: hangi açılış yeni Pusula'ya gider, hangisi eski arayüzde kalır
import fs from 'node:fs'; import vm from 'node:vm';
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const m = html.match(/<script id="yeniYon">([\s\S]*?)<\/script>/); if (!m) { console.error('yönlendirme betiği yok'); process.exit(1); }
function run(search, hash, ua = 'Mozilla/5.0 (iPhone) Safari', ss = {}, extra = {}, protocol = 'https:') {
  let to = null; const store = { ...ss }; const ls = {}; let rep = null;
  const ctx = { location: { protocol, search, hash, pathname: '/yeni-terminal/', replace: u => { to = u; } }, localStorage: { setItem: (k, v) => { ls[k] = v; } }, history: { replaceState: (a, b, u) => { rep = u; } }, navigator: { userAgent: ua }, sessionStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } }, window: {} };
  Object.assign(ctx.window, extra); vm.runInNewContext(m[1], ctx); return { to, store, ls, rep };
}
let fail = 0; const ok = (c, ad) => { console.log((c ? '✓ ' : '✗ ') + ad); if (!c) fail++; };
ok(run('', '').to === 'yeni/', 'düz açılış → yeni Pusula');
ok(run('?app=1', '').to === 'yeni/', 'ana ekran uygulaması (?app=1) → yeni Pusula');
ok(run('', '#kur=abc').to === 'yeni/#kur=abc', 'ayar taşıma çapası korunur');
ok(run('?bot=1', '').to === null, 'motor (?bot=1) eski arayüzde');
ok(run('', '#tgWebAppData=x&tgWebAppVersion=7').to === null, 'Telegram mini uygulaması eski arayüzde');
ok(run('?startapp=THYAO', '').to === null, 'Telegram derin bağlantısı eski arayüzde');
ok(run('', '', 'Mozilla/5.0 Telegram-Android/11').to === null, 'Telegram tarayıcısı eski arayüzde');
ok(run('', '', undefined, {}, { TelegramWebviewProxy: {} }).to === null, 'Telegram iOS görünümü eski arayüzde');
ok(run('', '', undefined, {}, { TelegramWebview: {} }).to === null, 'Telegram Android görünümü eski arayüzde');
const t = run('', '#tgWebAppData=x'); ok(t.store.eskiPusula === '1', 'Telegram içinde yeniden yükleme de eski arayüzde kalır');
const e = run('?eski=1', ''); ok(e.to === null && e.store.eskiPusula === '1', '?eski=1 eski arayüzü açar ve oturumda hatırlar');
ok(run('?eski=1&tab=set&ayar=1', '').to === null, 'ana cihaz kodu bağlantısı eski arayüzde açılır');
ok(run('?eski=1&tab=set', '').to === null, 'yeni Pusula Ayarlar bağlantısı eski arayüzde açılır');
ok(run('', '', undefined, { eskiPusula: '1' }).to === null, 'aynı oturumda yeniden yükleme eski arayüzde kalır');
ok(run('?app=1&x=1', '').to === null, 'başka sorgu eski arayüzde');
ok(run('', '', undefined, {}, {}, 'file:').to === null, 'dosyadan açılış (arayüz testleri) eski arayüzde');
{ const k = 'ab'.repeat(20); const r = run('?eski=1&tab=set', '#sahip=' + k); ok(r.to === null && r.ls.ownTok === JSON.stringify(k) && r.rep === '/yeni-terminal/?eski=1&tab=set', 'ana cihaz kodu çapadan alınır, çapa silinir, eski arayüz açılır'); }
{ const r = run('', '#sahip=xyz'); ok(!r.ls.ownTok && r.to === null, 'bozuk kod alınmaz'); }
ok(fs.existsSync(new URL('../yeni/index.html', import.meta.url)), 'yeni/index.html var');
if (fail) { console.error(fail + ' hata'); process.exit(1); } console.log('yönlendirme: HEPSİ GEÇTİ');
