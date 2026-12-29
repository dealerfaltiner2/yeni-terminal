// Yeni Pusula duman testi (jsdom, sahte sunucu). Kullanım: node smoke.cjs <dist klasörü>
const { JSDOM } = require('jsdom');
const fs = require('fs'), path = require('path');
const dist = process.argv[2];
const LWC = fs.readFileSync(path.join(__dirname, '..', 'node_modules', 'lightweight-charts', 'dist', 'lightweight-charts.standalone.production.js'), 'utf8');
const js0 = fs.readFileSync(path.join(dist, 'assets', fs.readdirSync(path.join(dist, 'assets')).find(f => f.startsWith('index-') && f.endsWith('.js'))), 'utf8');
const js = js0.replace(/import\("\.\/lightweight-charts[^"]+"\)/g, 'Promise.resolve(window.LightweightCharts)').replace(/import\.meta\.url/g, 'location.href');
const now = Date.now();
const sig = (sym, src, mins, px, done = 0, o31 = null, rc = null) => ({ t: now - mins * 60e3, src, sym, dir: 'AL', px, done, o31, rc, og: null, m: {} });
function mkFetch(mode) {
  const calls = [];
  const f = async (url, opt = {}) => {
    calls.push(url);
    if (mode === 'fail') throw new Error('ağ yok');
    const u = new URL(url, 'https://dealerfaltiner2.github.io/yeni-terminal/yeni/'); const p = u.pathname.split('/').pop();
    const J = o => ({ ok: true, status: 200, json: async () => o });
    if (mode === 'yuk' && p === 'sigtoday') throw new TypeError('Load failed');
    if (p === 'index.html') return { ok: true, status: 200, text: async () => fs.readFileSync(path.join(dist, 'index.html'), 'utf8') };
    if (p === 'karne.json') return { ok: true, status: 200, json: async () => JSON.parse(fs.readFileSync(path.join(dist, 'karne.json'), 'utf8')) };
    if (p === 'hello') return J({ ok: true, wait: mode === 'wait', blocked: false });
    if (mode === 'wait') return { ok: false, status: 403, json: async () => ({ ok: false, error: 'bu cihaz ana cihazın onayını bekliyor', wait: true }) };
    if (p === 'sigtoday') {
      const d = u.searchParams.get('d');
      if (mode === 'empty' && !d) return J({ ok: true, list: [] });
      if (mode === 'empty' && d) return J({ ok: true, d, list: [sig('THYAO', 'algi', 2 * 1440 + 300, 300, 1, 1, null)] });
      return J({ ok: true, list: [sig('ASELS', 'kat3', 50, 160), sig('THYAO', 'algi', 30, 310), sig('THYAO', 'algi', 20, 311), sig('KCHOL', 'firsat-A', 90, 200, 1, 2, null)] });
    }
    if (p === 'scan' && JSON.parse(opt.body).columns.includes('description')) return J({ data: [['THYAO', 'TURK HAVA YOLLARI'], ['ASELS', 'ASELSAN ELEKTRONIK'], ['GARAN', 'T. GARANTI BANKASI'], ['EREGL', 'EREGLI DEMIR CELIK'], ['ASELSX', 'OTHER'], ...Array.from({ length: 120 }, (_, i) => ['ZZ' + String.fromCharCode(65 + i % 26) + String.fromCharCode(65 + Math.floor(i / 26)), 'DOLGU ' + i])].map(([s, d]) => ({ s: 'BIST:' + s, d: [s, d] })) });
    if (p === 'scan') { const b = JSON.parse(opt.body); return J({ data: b.symbols.tickers.map((t, i) => ({ s: t, d: [t.includes('XU') ? 10500 : 100 + i * 50 + 5, 0.8 - i * 0.3, 1000] })) }); }
    if (p === 'bars' && u.searchParams.get('s') === 'YOKKOD') return J({ ok: true, data: { 'BIST:YOKKOD': { bars: [], err: 'series_error: ["$prices","s1","resolve error","lon1-charts-pro"]' } } });
    if (p === 'bars' && u.searchParams.get('tf') === 'D') return J({ ok: true, data: { ['BIST:' + u.searchParams.get('s')]: { bars: Array.from({ length: 10 }, (_, i) => [Math.floor((now - (9 - i) * 864e5) / 1000), 1, 1, 1, 100 + i, 1]) } } });
    if (p === 'bars') { const n = Math.min(+u.searchParams.get('n') || 80, 1500); return J({ ok: true, data: { ['BIST:' + u.searchParams.get('s')]: { bars: Array.from({ length: n }, (_, i) => [Math.floor(now / 1000) - (n - i) * 300, 1, 1, 1, 160 + Math.sin(i / 6), 1]) } } }); }
    if (p === 'sigstats') return J({ ok: true, src: { algi: { n: 40, h: 8, s: 20, r0: 3.2 }, kat3: { n: 12, h: 4, s: 6, r0: 1 }, 'kap-geri': { n: 30, h: 5, s: 5, r0: 0 } } });
    if (p === 'owner-check') return J({ ok: true, claimed: true, owner: u.searchParams.get('own') === 'abcdef0123456789abcdef0123456789abcdef01' });
    if (p === 'devices') return J({ ok: true, now, list: [{ id: 'motor1', name: 'Ana sunucu', ver: '15.34', ok: 1, blocked: 0, last: now - 60e3 }, { id: 'bekleyen1', name: 'Yeni telefon', ok: 0, blocked: 0, last: now - 120e3, city: 'Istanbul', app: 1 }, { id: 'nihat1', name: 'Nihat iPhone', ok: 1, blocked: 0, last: now - 86400e3 }] });
    if (p === 'dev-ok' || p === 'dev-block') return J({ ok: true });
    if (p === 'dev-del') return J({ ok: true, silindi: 1 });
    if (p === 'cfg-restore') { f.restored = true; return J({ ok: true, telegram: true, geri: 1 }); }
    if (p === 'status') return J({ ok: true, telegram: !!(mode === 'ok' || f.restored), alarms: 2, watch: ['ASELS'], lastRun: now - 60e3, today: { alarm: 1, radar: 0, kap: 2 } });
    if (p === 'cron-test') return J({ ok: true, telegramTest: { ok: true } });
    if (p === 'sor') return J({ ok: true, txt: 'Bu örnek bir yanıttır, THYAO sinyali açık.' });
    return J({ ok: false });
  };
  f.calls = calls; return f;
}
async function run(name, mode, proxy, hash = '', devId = '', own = '', onceki = null) {
  const errs = [];
  const dom = new JSDOM('<!DOCTYPE html><body><div id="app"></div></body>', { url: 'https://dealerfaltiner2.github.io/yeni-terminal/yeni/' + hash, runScripts: 'outside-only', pretendToBeVisual: true });
  const w = dom.window;
  w.addEventListener('error', e => errs.push(e.message));
  w.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
  w.IntersectionObserver = class { constructor() {} observe() {} disconnect() {} };
  w.ResizeObserver = class { constructor() {} observe() {} disconnect() {} };
  const ctx2d = () => { const t = { createLinearGradient: () => ({ addColorStop() {} }), measureText: x => ({ width: String(x).length * 6, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }), getImageData: () => ({ data: new Uint8ClampedArray(4) }) };
    return new Proxy(t, { get: (o, k) => k in o ? o[k] : () => undefined, set: (o, k, v) => { o[k] = v; return true; } }); };
  w.HTMLCanvasElement.prototype.getContext = function () { return this.__c || (this.__c = ctx2d()); };
  try { w.eval(LWC); } catch (e) { errs.push('grafik kitaplığı: ' + e.message); }
  Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { configurable: true, get() { return 360; } });
  Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { configurable: true, get() { return 480; } });
  w.HTMLElement.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, x: 0, y: 0, width: 360, height: 480, right: 360, bottom: 480 }; };
  w.fetch = mkFetch(mode); w.confirm = () => { w.__onay = (w.__onay || 0) + 1; return true; };
  if (own) w.localStorage.setItem('ownTok', JSON.stringify(own));
  if (devId) w.localStorage.setItem('devId', JSON.stringify(devId));
  if (onceki) w.localStorage.setItem('sonFeed', JSON.stringify(onceki));
  if (proxy) w.localStorage.setItem('tvproxy', JSON.stringify('wss://bist-tv.example.workers.dev/ANAHTAR'));
  try { w.eval(js); } catch (e) { errs.push('çalıştırma: ' + e.message); }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  await wait(600);
  const d = w.document, txt = () => d.body.textContent;
  const res = { name, errs }; await wait(2200); res.metin = txt();
  if (hash) { res.tasindi = JSON.parse(w.localStorage.getItem('tvproxy') || '""').startsWith('wss://') && w.localStorage.getItem('devId') === JSON.stringify('abcdefabcdef12') && !w.location.hash && !w.location.search && d.querySelectorAll('.tabbar button').length === 5; }
  else if (!proxy) { res.kurulum = !!d.querySelector('.setup'); }
  else if (mode === 'wait') { res.onay = /Onay bekleniyor/.test(txt()); res.helloAdli = w.fetch.calls.some(u => /\/hello\?.*name=Yeni/.test(u)); res.helloAdsiz = w.fetch.calls.some(u => /\/hello\?name=&/.test(u)); }
  else {
    res.tabs = d.querySelectorAll('.tabbar button').length;
    res.blips = d.querySelectorAll('.blip').length;
    res.rows = d.querySelectorAll('.pos').length;
    res.karne = d.querySelectorAll('.bars div').length;
    res.fallbackNote = /son işlem gününün|sinyalleri gösteriliyor/.test(txt());
    res.anahtarUrlde = w.fetch.calls.filter(u => !/karne\.json$/.test(u)).every(u => u.startsWith('https://bist-tv.example.workers.dev/ANAHTAR/'));
    { const st = [...d.querySelectorAll('.tabbar button')].find(b => /Sinyaller/.test(b.textContent)); st && st.click(); await wait(300);
      const gb = t => [...d.querySelectorAll('.gunler button')].find(b => b.textContent === t); const n1 = w.fetch.calls.length;
      gb('Dün') && gb('Dün').click(); await wait(400); res.dunIstek = w.fetch.calls.slice(n1).some(u => /sigtoday\?src=feed&d=\d{4}-\d{2}-\d{2}/.test(u)) && /sinyalleri/.test(txt());
      res.tarihVar = !!d.querySelector('.gunler input[type=date]');
      const n2 = w.fetch.calls.length; gb('Bugün').click(); await wait(400); res.bugunIstek = w.fetch.calls.slice(n2).some(u => /sigtoday\?src=feed(&dev|$)/.test(u));
      const h = [...d.querySelectorAll('.tabbar button')].find(b => /Pusula/.test(b.textContent)); h && h.click(); await wait(300); }
    { const ps = d.querySelector('.pos .psym'); if (ps) { const k = ps.textContent.trim(); ps.click(); await wait(400); res.kodGrafik = (d.querySelector('.bas b') || {}).textContent === k; const h = [...d.querySelectorAll('.tabbar button')].find(b => /Pusula/.test(b.textContent)); h && h.click(); await wait(300); } }
    const first = d.querySelector('.pos .pkart'); if (first) { first.click(); await wait(400); res.eskiGunN = w.fetch.calls.some(u => /\/bars\?s=THYAO&tf=5&n=(\d+)/.test(u) && +u.match(/&n=(\d+)/)[1] > 300); res.kartlar = d.querySelectorAll('.card').length; await wait(300); const ct = (d.querySelector('.card') || {}).textContent || ''; res.onceDeger = /Sinyal gelmeden önce\s*[+−]%/.test(ct); res.sonraVar = /Sinyalden sonra/.test(ct) && !/Bugünkü değişim/.test(ct); }
    const yes = d.querySelector('.act .yes'); if (yes) { yes.click(); await wait(100); res.takip = JSON.parse(w.localStorage.getItem('yeniTakip') || '[]').length; }
    { const gb = d.querySelector('.card .gbtn'); res.kartGrafikBtn = !!gb; if (gb) { const cs = gb.closest('.card').querySelector('h2').textContent.trim(); const n0 = w.fetch.calls.length; gb.click(); await wait(700);
        const yeni = w.fetch.calls.slice(n0); res.grafikSinyal = !!d.querySelector('.cv') && (d.querySelector('.bas b') || {}).textContent === cs && /sinyali · giriş/.test(txt());
        res.grafikCizildi = !!d.querySelector('.cv table, .cv canvas') && !/Grafik açılamadı|veri gelmedi/.test(txt());
        const btn = re => [...d.querySelectorAll('.gr button')].find(b => re.test(b.textContent));
        btn(/^15 dk$/).click(); await wait(500); res.grafikTf = w.fetch.calls.some(u => new RegExp('/bars\\?s=' + cs + '&tf=15&n=400').test(u));
        btn(/^Göstergeler/).click(); await wait(100); for (const ad of ['RSI', 'MACD', 'Stokastik RSI', 'ATR', 'OBV', 'Bollinger', 'Supertrend', 'Ichimoku', 'EMA şeridi', 'Pivot seviyeleri', 'Hacim profili', 'EMA 200']) { const b = [...d.querySelectorAll('.panel button')].find(x => x.textContent.trim() === ad); if (b) { b.click(); await wait(60); } else res.eksikGst = ad; } await wait(300);
        res.grafikTumGst = !/Grafik açılamadı/.test(txt()) && !res.eksikGst; btn(/^Tamam$/).click(); await wait(100);
        const grup = ad => d.querySelector('.cubuk button[aria-label="' + ad + '"]'), arac = async (g, ad) => { grup(g).click(); await wait(30); const b = [...d.querySelectorAll('.acil button')].find(x => x.textContent === ad); b && b.click(); await wait(30); return !!b; };
        res.cizimArac = ['Çizgiler', 'Fibonacci', 'Şekiller', 'Pozisyon', 'Not', 'Ölç'].every(g => grup(g));
        res.cizimArac = res.cizimArac && await arac('Çizgiler', 'Trend çizgisi'); res.cizimIpucu = /Çizmek için başlangıçtan bitişe sürükle/.test(txt()); btn(/^Vazgeç$/).click(); await wait(30);
        res.tvLink = !!d.querySelector('a.tvb[href*="tradingview.com/chart/?symbol=BIST%3A"]');
        { const ev = (el, t, x, y) => { const e = new w.MouseEvent(t, { bubbles: true, cancelable: true, clientX: x, clientY: y }); Object.defineProperty(e, 'pointerId', { value: 1 }); el.dispatchEvent(e); };
          const ov = d.querySelector('.ov'), cz = () => (JSON.parse(w.localStorage.getItem('grafikCiz') || '{}')[d.querySelector('.bas b').textContent] || []);
          const n0 = cz().length;
          await arac('Çizgiler', 'Trend çizgisi'); ev(ov, 'pointerdown', 60, 150); ev(ov, 'pointermove', 160, 100); ev(ov, 'pointerup', 160, 100); await wait(100);
          const c1 = cz(); res.cizildi = c1.length === n0 + 1 && c1[c1.length - 1].k === 'trend';
          res.aracKapandi = !grup('Çizgiler').classList.contains('on') && !!d.querySelector('.smenu');
          [...d.querySelectorAll('.smenu button')].find(b => b.textContent === 'Kapat')?.click(); await wait(50);
          // gövdeye dokun → seçilir ve taşınır
          const a0 = JSON.stringify(c1[c1.length - 1]);
          ev(ov.parentElement.querySelector('.cv'), 'pointerdown', 110, 125); await wait(30); res.secildi = !!d.querySelector('.smenu');
          ev(w.document.body, 'pointermove', 140, 125); ev(w.document.body, 'pointerup', 140, 125); await wait(50);
          const c2 = cz(); res.tasindi = JSON.stringify(c2[c2.length - 1]) !== a0 && c2.length === c1.length;
          // uçtan uzat
          const d2 = c2[c2.length - 1]; ev(ov.parentElement.querySelector('.cv'), 'pointerdown', 190, 100); ev(w.document.body, 'pointermove', 220, 60); ev(w.document.body, 'pointerup', 220, 60); await wait(50);
          const c3 = cz(), d3 = c3[c3.length - 1]; res.uzatildi = JSON.stringify(d3.a) === JSON.stringify(d2.a) && JSON.stringify(d3.b) !== JSON.stringify(d2.b);
          // kilitle → taşınmaz; sil → gider
          [...d.querySelectorAll('.smenu button')].find(b => b.textContent === 'Kilitle')?.click(); await wait(30);
          const k0 = JSON.stringify(cz()[cz().length - 1]); ev(ov.parentElement.querySelector('.cv'), 'pointerdown', 140, 125); ev(w.document.body, 'pointermove', 100, 125); ev(w.document.body, 'pointerup', 100, 125); await wait(50);
          res.kilitli = JSON.stringify(cz()[cz().length - 1]) === k0 && cz()[cz().length - 1].kilit === 1;
          [...d.querySelectorAll('.smenu button')].find(b => b.textContent === 'Sil')?.click(); await wait(30); res.silindi = cz().length === n0 && !d.querySelector('.smenu');
          // diğer araçlar: hepsi çizilir, hata vermez
          w.prompt = () => 'Destek'; const tum = [['Çizgiler', 'Işın'], ['Çizgiler', 'Yatay ışın'], ['Çizgiler', 'Dikey çizgi'], ['Çizgiler', 'Paralel kanal'], ['Fibonacci', 'Fibonacci uzatma'], ['Fibonacci', 'Pitchfork'], ['Şekiller', 'Ok'], ['Pozisyon', 'Uzun pozisyon'], ['Pozisyon', 'Kısa pozisyon'], ['Not', 'Metin notu']];
          const m0 = cz().length; for (const [g, ad] of tum) { await arac(g, ad); ev(ov, 'pointerdown', 80, 300); ev(ov, 'pointermove', 180, 250); ev(ov, 'pointerup', 180, 250); await wait(30); const sm = [...d.querySelectorAll('.smenu button')].find(b => b.textContent === 'Kapat'); sm && sm.click(); }
          const son = cz(); res.tumAraclar = son.length === m0 + tum.length && son.some(x => x.k === 'uzun' && x.c) && son.some(x => x.k === 'tirmik' && x.c) && son.some(x => x.k === 'metin' && x.txt === 'Destek');
          const uz = son.find(x => x.k === 'uzun'); res.pozDogru = uz && uz.b[1] > uz.a[1] && uz.c[1] < uz.a[1]; const ks = son.find(x => x.k === 'kisa'); res.pozDogru = res.pozDogru && ks && ks.b[1] < ks.a[1] && ks.c[1] > ks.a[1];
          for (let k = 0; k < tum.length; k++) btn(/^Geri al$/).click(); await wait(30);
          // boşa dokununca seçim kalkar
          ev(ov.parentElement.querySelector('.cv'), 'pointerdown', 20, 400); res.bosDokunma = !d.querySelector('.smenu'); }
        res.grafikGst = (JSON.parse(w.localStorage.getItem('grafikGst') || '{}').rsi === 1) && !/Grafik açılamadı/.test(txt());
        res.grafikPane = d.querySelectorAll('.cv table tr').length;
        btn(/^Günlük$/).click(); await wait(500); res.grafikGun = w.fetch.calls.some(u => new RegExp('/bars\\?s=' + cs + '&tf=D&n=400').test(u)) && !/Grafik açılamadı/.test(txt());
        const ara = async q => { const inp = d.getElementById('gsym'); inp.value = q; inp.dispatchEvent(new w.Event('input', { bubbles: true })); const n1 = w.fetch.calls.length; d.querySelector('.ara').dispatchEvent(new w.Event('submit', { bubbles: true, cancelable: true })); await wait(500); return w.fetch.calls.slice(n1).filter(u => /\/bars\?/.test(u)); };
        const hs = 'THYAO'; let c1 = await ara('aselsan'); res.adlaArama = c1.some(u => /s=ASELS&/.test(u));
        c1 = await ara('THYAHO'); res.yazimOneri = !c1.length && /diye bir hisse kodu yok/.test(txt()) && [...d.querySelectorAll('.gr .cips button')].some(b => /^THYAO/.test(b.textContent.trim()));
        c1 = await ara('YOKKOD'); res.hamHataYok = !/series_error|resolve error/.test(txt());
        c1 = await ara('thy'); res.grafikHisse = (d.querySelector('.bas b') || {}).textContent === 'THYAO' && !/Grafik açılamadı/.test(txt());
        
        const sigTab = [...d.querySelectorAll('.tabbar button')].find(b => /Sinyaller/.test(b.textContent)); sigTab && sigTab.click(); await wait(200); } }
    const askTab = [...d.querySelectorAll('.tabbar button')].find(b => /Sor/.test(b.textContent)); askTab && askTab.click(); await wait(200);
    const inp = d.querySelector('#soru'); if (inp) { inp.value = 'ASELS ne durumda?'; inp.dispatchEvent(new w.Event('input')); d.querySelector('form.ask').dispatchEvent(new w.Event('submit', { cancelable: true })); await wait(1500); res.sorYanit = /örnek bir yanıttır/.test(txt()); res.sorKod = [...d.querySelectorAll('.slink')].some(b => b.textContent === 'THYAO'); }
    const menuTab = [...d.querySelectorAll('.tabbar button')].find(b => /Menü/.test(b.textContent)); menuTab && menuTab.click(); await wait(200); res.menuEskiLink = !!d.querySelector('a[href="../?eski=1"]'); const ayb = () => [...d.querySelectorAll('.menu button.row')].find(b => /^Ayarlar/.test(b.textContent)); res.ayar = !!ayb(); res.kodGir = !!d.querySelector('.kodbtn');
    if (res.kodGir && mode === 'ok') { d.querySelector('.kodbtn').click(); await wait(100); const ki = d.querySelector('#sahipkod'); ki.value = ' PUSULA|wss://x/y|AbCdef0123456789abcdef0123456789abcdef01 '; ki.dispatchEvent(new w.Event('input')); d.querySelector('form.kodf').dispatchEvent(new w.Event('submit', { cancelable: true })); await wait(300); res.kodKayit = w.localStorage.getItem('ownTok') === JSON.stringify('abcdef0123456789abcdef0123456789abcdef01') && !!ayb(); }
    if (res.ayar && own) { ayb().click(); await wait(400); res.cihazSatir = d.querySelectorAll('.ayar .dv').length; res.onayBtn = !![...d.querySelectorAll('.ayar .dva button')].find(b => b.textContent === 'Onayla'); res.motorYazi = /Çalışıyor|Ses vermiyor/.test(d.querySelector('.ayar').textContent) && /Telegram bağlı/.test(d.querySelector('.ayar').textContent); const tb = [...d.querySelectorAll('.ayar .dva button')].find(b => /test mesajı/.test(b.textContent)); if (tb) { tb.click(); await wait(300); res.tgTest = /Telegram'a gitti/.test(d.querySelector('.ayar').textContent); } const gb = [...d.querySelectorAll('.ayar .dva button')].find(b => /yedekten geri/.test(b.textContent)); res.geriBtn = !!gb; if (gb) { gb.click(); await wait(400); res.geri = /geri yüklendi/.test(d.querySelector('.ayar').textContent) && /Telegram bağlı/.test(d.querySelector('.ayar').textContent); } const ob = [...d.querySelectorAll('.ayar .dva button')].find(b => b.textContent === 'Onayla'); if (ob) { ob.click(); await wait(300); res.onayCagri = w.fetch.calls.some(u => /\/dev-ok\?id=bekleyen1&b=1/.test(u)); } const sb = [...d.querySelectorAll('.ayar .dv')].find(r => /Nihat iPhone/.test(r.textContent)); const sbb = sb && [...sb.querySelectorAll('button')].find(b => b.textContent === 'Sil'); res.silBtn = !!sbb; if (sbb) { const o0 = w.__onay || 0; sbb.click(); await wait(300); res.silCagri = w.fetch.calls.some(u => /\/dev-del\?id=nihat1&dev=/.test(u)); res.silIkiSoru = (w.__onay || 0) - o0 === 2; } res.motorSilYok = ![...d.querySelectorAll('.ayar .dv')].some(r => /Ana sunucu/.test(r.textContent) && /Sil/.test(r.textContent)); }
    const kb = [...d.querySelectorAll('.menu .row')].find(b => /^Karne/.test(b.textContent)); kb && kb.click(); await wait(400); res.karneSatir = d.querySelectorAll('.karne .kr').length; res.karneKalir = [...d.querySelectorAll('.karne .kk')].some(x => x.textContent === 'Kalır'); res.karneGrup = d.querySelectorAll('.karne .kl').length;;
  }
  console.log(JSON.stringify(res));
  w.close();
  return res;
}
(async () => {
  const kur = '#kur=' + Buffer.from(JSON.stringify({ p: 'wss://bist-tv.example.workers.dev/ANAHTAR', d: 'abcdefabcdef12', o: '', n: '' })).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const h = await run('ana ekran ayar taşıma', 'ok', false, kur), h2 = await run('ana ekran ayar taşıma (sorgu)', 'ok', false, kur.replace('#', '?'));
  const g = await run('onay bekliyor', 'wait', true), g2 = await run('eski Pusula cihazı', 'wait', true, '', 'b3ff40b19e284e6e96e4022d'), a = await run('normal', 'ok', true), a2 = await run('ana cihaz', 'ok', true, '', '', 'SAHIPKOD'), a4 = await run('Telegram silinmiş', 'tgyok', true, '', '', 'SAHIPKOD'), y1 = await run('sinyal isteği kesildi', 'yuk', true), y2 = await run('sinyal isteği kesildi, önceki liste var', 'yuk', true, '', '', '', { at: now - 600e3, day: new Date(now + 3 * 3600e3).toISOString().slice(0, 10), today: true, list: [sig('ASELS', 'kat3', 50, 160)] }), b = await run('bugün boş', 'empty', true), c = await run('sunucu yok', 'fail', true), e = await run('adres yok', 'ok', false);
  const ok = !/Load failed/.test(y1.metin) && /Sunucuya ulaşılamadı/.test(y1.metin) && /Tekrar dene/.test(y1.metin) && !y1.errs.length && y2.rows >= 1 && /yenilenemedi/.test(y2.metin) && !/Load failed/.test(y2.metin) && b.eskiGunN && h.tasindi && h2.tasindi && !h2.errs.length && !h.errs.length && !g.errs.length && g.onay && g.helloAdli && !g2.errs.length && g2.helloAdsiz && !g2.helloAdli && a.karneSatir >= 15 && a.karneKalir && a.karneGrup === 4 && !a.ayar && a.kodGir && a.kodKayit && a2.ayar && !a2.kodGir && !a2.errs.length && !a.errs.length && !b.errs.length && !c.errs.length && !e.errs.length && a.tabs === 5 && a.kartGrafikBtn && a.grafikSinyal && a.grafikCizildi && a.grafikTf && a.grafikGst && a.grafikGun && a.grafikHisse && a.grafikTumGst && a.cizimArac && a.cizimIpucu && a.tvLink && a.dunIstek && a.tarihVar && a.bugunIstek && a.kodGrafik && a.sorKod && a.cizildi && a.aracKapandi && a.secildi && a.tasindi && a.uzatildi && a.kilitli && a.silindi && a.bosDokunma && a.tumAraclar && a.pozDogru && a.adlaArama && a.yazimOneri && a.hamHataYok && a.blips >= 3 && a.rows === 3 && a.karne === 2 && a.kartlar === 3 && a.takip === 1 && a.sorYanit && a.menuEskiLink && a.anahtarUrlde && b.fallbackNote && e.kurulum;
  console.log(ok ? 'HEPSİ GEÇTİ' : 'HATA VAR'); process.exit(ok ? 0 : 1);
})();
