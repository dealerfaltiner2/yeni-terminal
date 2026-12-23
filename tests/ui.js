// Terminal arayüz testi (Playwright). Çıkış kodu 0 = hepsi geçti. Ekran görüntüleri tests/out/ içine.
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), glob = d => { try { return fs.readdirSync(d) } catch (e) { return [] } };
const { install } = require('./mock');
const FILE = 'file://' + path.resolve(__dirname, '..', 'index.html');
const OUT = path.join(__dirname, 'out'); fs.mkdirSync(OUT, { recursive: true });
const exe = (() => { const b = '/opt/pw-browsers'; const c = glob(b).filter(x => /^chromium-\d+$/.test(x)).sort().pop(); const p = c && path.join(b, c, 'chrome-linux', 'chrome'); return p && fs.existsSync(p) ? p : undefined; })();
const results = []; const ok = (name, cond, info) => { results.push({ name, ok: !!cond, info: info || '' }); console.log((cond ? '✓ ' : '✗ ') + name + (info ? ' — ' + info : '')); };
const TABS = ['now', 'op', 'algi', 'aisec', 'katman', 'chart', 'watch', 'kesif', 'brief', 'reg', 'mov', 'heat', 'haber', 'kap', 'cal', 'alarm', 'jr', 'perf', 'risk', 'port', 'set'];   // v15.0: live, lab, crypto, gece kaldırıldı
async function page(b, opt) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  const hits = await install(p, opt);
  if (opt.proxy) await p.addInitScript(() => localStorage.setItem('tvproxy', JSON.stringify('wss://x.test/k')));
  if (opt.owner) await p.addInitScript(() => { localStorage.setItem('ownTok', JSON.stringify('sahipkodu')); localStorage.setItem('ownClaimed', '1'); localStorage.setItem('tgTok', JSON.stringify('1:x')); localStorage.setItem('tgChat', JSON.stringify('1')); });
  await p.goto(FILE + (opt.qs || ''), { waitUntil: 'domcontentloaded', timeout: 20000 });
  const T = (f, arg) => Promise.race([p.evaluate(f, arg), new Promise(r => setTimeout(() => r('__DONMA__'), 6000))]);
  return { p, errs, hits, T };
}
(async () => {
  const b = await chromium.launch({ executablePath: exe });
  try {
    // 1) sunucu adresi yokken
    { const { p, errs, T } = await page(b, { proxy: false }); await p.waitForTimeout(2500);
      ok('açılış (sunucusuz) donmuyor', (await T(() => S.tab)) !== '__DONMA__');
      ok('ilk sekme Şimdi', (await T(() => S.tab)) === 'now');
      await T(() => showTab('algi')); await p.waitForTimeout(1500);
      ok('Sinyaller sunucusuz donmuyor', (await T(() => 1)) === 1);
      ok('sunucusuz sayfa hatası yok', !errs.length, errs.slice(0, 3).join(' | ')); await p.close(); }
    // 2) sunucu hata verirken
    { const { p, errs, T } = await page(b, { proxy: true, fail: true }); await p.waitForTimeout(2500);
      for (const t of ['now', 'algi', 'kap']) { await T(t => showTab(t), t); await p.waitForTimeout(800); }
      ok('sunucu hata verirken donmuyor', (await T(() => 1)) === 1);
      ok('sunucu hatasında sayfa hatası yok', !errs.length, errs.slice(0, 3).join(' | ')); await p.close(); }
    // 3) sahte veriyle tam gezinti
    { const { p, errs, hits, T } = await page(b, { proxy: true }); await p.waitForTimeout(4000);
      await T(async () => { try { await loadUniverse(); } catch (e) {} });
      ok('piyasa verisi yüklendi', (await T(() => (S.uni || []).length)) > 10);
      // v14.12: ana sayfada BIST 100 ve Tüm borsa ayrı satır
      { const r = await T(() => { const U = (S.uni || []).filter(o => o && o.name); const L = U.slice(0, Math.min(60, U.length)).map(o => o.name);
          ENDX.x100 = L; ENDX.s100 = new Set(L); if (L.length < 50) return 'az:' + L.length; showTab('now'); renderNow(); const tx = document.getElementById('nowbody').innerText;
          const Y = pusYon(); return { b: /BIST 100\s*\n?\s*\d+ yükselen/.test(tx), t: /Tüm borsa\s*\n?\s*\d+ yükselen/.test(tx), n: Y.b1n, u: Y.b1u + Y.b1d <= Y.b1n }; });
        ok('ana sayfa: BIST 100 ve Tüm borsa ayrı satır', r && (typeof r === 'string' || (r.b && r.t && r.n === 60 && r.u)), r); }
      // v14.12–14.13: gösterge çubuğu + şablon + Pusula yorumu (grafik)
      { const r = await T(async () => { selectSym('ASELS', 'bist'); showTab('chart'); await new Promise(z => setTimeout(z, 2500)); try { await cnLoad(); } catch (e) {}
          const ib = document.getElementById('indbar'); indTpl('scalp'); const sc = S.ind.ema9 === 1 && S.ind.ema21 === 1 && S.ind.ema200 === 0 && S.lower === 'stoch' && LS.get('indT', '') === 'scalp';
          indTog('st'); const st = S.ind.st === 1 && LS.get('indT', '') === ''; lowerSet('atr'); const lw = S.lower === 'atr' && LS.get('lower', '') === 'atr';
          const btn = !!(ib && ib.querySelector('[data-tpl="trend"]') && ib.querySelector('[data-lw="stoch"].on') === null && ib.querySelector('[data-lw="atr"].on'));
          const sr = stochRsi(Array.from({ length: 80 }, (_, i) => 100 + Math.sin(i / 5) * 5)), stv = superTrend(Array.from({ length: 60 }, (_, i) => ({ high: 101 + i, low: 99 + i, close: 100 + i })));
          const calcOk = sr.k.filter(v => v != null).length > 30 && sr.k.every(v => v == null || (v >= 0 && v <= 100)) && stv.dir[59] === 1;
          const f = aiFacts('ASELS'); AIY.ASELS = null; aiOpen(); await new Promise(z => setTimeout(z, 900)); const box = 'Grafiği yorumla';
          const box2 = (document.querySelector('#aisheet .psb') || {}).innerText || ''; goBack();
          return { sc, st, lw, btn, calcOk, f: !!(f && f.px > 0 && f.rsi != null && 'sup' in f), b1: /Grafiği yorumla/.test(box), b2: /ASELS yükseliş düzeninde/.test(box2) && /tavsiyesi değildir/.test(box2) }; });
        ok('gösterge çubuğu: şablon, tek gösterge, alt panel hatırlanır', r && r.sc && r.st && r.lw && r.btn, r);
        ok('yeni göstergeler (Stoch RSI 0–100, Supertrend yön) doğru hesaplanır', r && r.calcOk, r);
        ok('Pusula yorumu: sayılar toplanır, düğme görünür, yorum karta gelir', r && r.f && r.b1 && r.b2, r); }
      // v14.14: sade grafik ekranı + tam ekran + geri sistemi
      { await T(() => { document.querySelectorAll('.psh').forEach(m => m.classList.remove('on', 'open')); selectSym('ASELS', 'bist'); showTab('chart'); });
        await p.waitForTimeout(1500); await p.screenshot({ path: path.join(OUT, 'grafik-sade.png') });
        const g = await T(async () => { const W = ms => new Promise(z => setTimeout(z, ms)); const r = {};
          const cn = document.querySelector('#cnote .cnq'), ch = document.getElementById('chart').getBoundingClientRect();
          r.not = !!cn && cn.getBoundingClientRect().height <= 64; r.grafik = ch.height >= 380; r.tek = document.getElementById('tfbar').getBoundingClientRect().height <= 52;
          r.satirYok = !document.querySelector('#t-chart > #indbar') && !document.querySelector('#t-chart #panel.on');
          indOpen(); await W(400); r.gAcik = psIsOpen('indsheet') && !!document.querySelector('#indsheet #indbar [data-tpl="scalp"]') && !!document.querySelector('#indsheet #panel [data-ct]');
          goBack(); await W(350); r.gKapandi = !psIsOpen('indsheet') && S.tab === 'chart';
          aiOpen(); await W(600); r.yAcik = psIsOpen('aisheet'); document.querySelector('#aisheet .x').click(); await W(350); r.yKapandi = !psIsOpen('aisheet');
          fsToggle(true); await W(300); const ch2 = document.getElementById('chart').getBoundingClientRect();
          r.tam = document.documentElement.classList.contains('chfs') && getComputedStyle(document.getElementById('tabs')).display === 'none' && ch2.height > ch.height + 120;
          r.tamCik = !!document.getElementById('fsx') && getComputedStyle(document.getElementById('fsx')).display !== 'none'; goBack(); await W(200); r.tamKapandi = !document.documentElement.classList.contains('chfs') && S.tab === 'chart';
          showTab('kesif'); showTab('kap'); r.geriBtn = !!document.querySelector('#t-kap .bkb') && !!document.querySelector('#t-kesif .bkb') && !document.querySelector('#t-now .bkb');
          goBack(); r.g1 = S.tab === 'kesif'; goBack(); r.g2 = S.tab === 'chart';
          xrayOpen('ASELS'); await W(300); r.xGeri = !!document.querySelector('#xray .xh .bkb'); goBack(); r.xKapandi = !document.getElementById('xray').classList.contains('on') && S.tab === 'chart';
          showTab('now'); r.anaGeriYok = !canBack(); return r; });
        await T(() => showTab('chart')); await p.waitForTimeout(300); await T(() => fsToggle(true)); await p.waitForTimeout(500); await p.screenshot({ path: path.join(OUT, 'grafik-tamekran.png') }); await T(() => fsToggle(false));
        ok('Grafik sade: tek satır not, tek sıra araç, göstergeler/yorum pencerede, grafik büyük; tam ekran; her ekranda geri', g && Object.values(g).every(Boolean), JSON.stringify(g)); }
      // v14.16: Yapay zekâ seçtikleri sekmesi (alt menüde Karne yerine)
      { await T(() => { document.querySelector('#tabs [data-g="sinyal"]').click(); document.querySelector('#t-bugun .grpbar [data-gt="aisec"]').click(); }); await p.waitForTimeout(2500); await T(() => renderAisec()); await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, 'ai-sectikleri.png') });
        const a = await T(() => { const b = document.querySelector('#tabs [data-g="sinyal"] .lbl'), body = document.getElementById('aisecbody');
          const q = (S.uni = [{ name: 'ZZTST', close: 100, change: 4, voltl: 5e7, relative_volume_10d_calc: 2 }], aisecQ());
          return { tab: S.tab === 'aisec', kart: body.querySelectorAll('.aic').length === 2, cip: /Momentum/.test(body.innerText) && /Hacim/.test(body.innerText), ai: !!body.querySelector('.aic .ax em'),
            cikan: /listeden çıkanlar \(1\)/.test(body.innerText), uyari: /sinyal değildir/.test(body.innerText), baslik: !!document.querySelector('#t-aisec .sechd'), geri: !!document.querySelector('#t-aisec .bkb'),
            sigar: b && b.scrollWidth <= b.clientWidth + 2, e20: body.querySelectorAll('.aic .ae').length === 2, q: q.ZZTST && q.ZZTST[0] === 100 && q.ZZTST[3] === 5e7 }; });
        ok('AI Seçtikleri: alt menüden açılır, kartlar + etiketler + çıkanlar, yazı sığıyor, anlık veri paketi', a && Object.values(a).every(Boolean), JSON.stringify(a)); }
      // v15.1: Fırsat ekranı — bugün gelen A/B kartları (SAT yok), gün seçici, Tara düğmesi, gelişmiş kapalı
      { const fr = await T(async () => { const W = ms => new Promise(r => setTimeout(r, ms)); FRS.at = 0; FRS.list = null; showTab('op'); await W(1200); const el = document.getElementById('opsig'), t = el.innerText;
          const r = { kart: el.querySelectorAll('.sgc').length === 2 && /FRSAA/.test(t) && /FRSBB/.test(t) && !/FRSAT/.test(t), harf: !!el.querySelector('.sgg.a'), grup: /Gruba gitti/.test(t), ozet: /Bugün 2 sinyal/.test(t),
            tara: !!document.querySelector('#t-op #deepbtn') && document.getElementById('deepbtn').getBoundingClientRect().width > 100, gelismis: !!document.querySelector('#t-op details.opadv #filtsheet') && !document.querySelector('#t-op details.opadv').open };
          frsDay(alPrevDay(1)); await W(800); const t2 = document.getElementById('opsig').innerText; r.dun = /FRDUN/.test(t2) && /Stop oldu/.test(t2) && !/FRSAA/.test(t2); frsDay(''); showTab('now'); return r; });
        ok('Fırsat: bugünün A/B sinyalleri kart (SAT hariç), gün seçici, Tara düğmesi, gelişmiş kapalı', fr && Object.values(fr).every(Boolean), JSON.stringify(fr)); }
      // v15.0: sade düzen — 5 düğme, gruplar, kalkan bölümler, rozetler, başlıkta arama
      { const sd = await T(async () => { const W = ms => new Promise(r => setTimeout(r, ms)); const r = {};
          const lb = [...document.querySelectorAll('#tabs button')].filter(b => getComputedStyle(b).display !== 'none').map(b => b.querySelector('.lbl').textContent);
          r.bes = lb.join('|') === 'Ana Sayfa|Sinyaller|Piyasa|Haberler|Menü';
          r.menu = [...document.querySelectorAll('#more .mgrid [data-t]')].map(b => b.dataset.t).join() === 'duyuru,watch,chart,alarm,jr,arge,set';
          for (const t of ['lab', 'gece', 'live', 'crypto']) { showTab(t); if (S.tab !== 'now') r['kalkti_' + t] = false; }
          document.querySelector('#tabs [data-g="sinyal"]').click(); await W(200);
          r.sinyal = S.tab === 'bugun' && document.querySelector('#tabs [data-g="sinyal"]').classList.contains('on') && /Sinyaller/.test(document.querySelector('#t-bugun .sechd h1').textContent);
          r.cip = [...document.querySelectorAll('#t-bugun .grpbar button')].map(b => b.textContent).join('|') === 'Bugün|Algı|Fırsat|EMA Katman|Diğer ▾';
          document.querySelector('#t-bugun .grpbar [data-gt="op"]').click(); await W(200); r.firsat = S.tab === 'op' && !!document.querySelector('#t-op .grpbar button.on[data-gt="op"]');
          document.querySelector('#tabs [data-g="piyasa"]').click(); await W(200); r.piyasa = S.tab === 'kesif' && !!document.querySelector('#t-kesif .grpbar [data-gt="heat"]');
          document.querySelector('#tabs [data-g="haber"]').click(); await W(200); r.haber = S.tab === 'haber' && !!document.querySelector('#t-haber .grpbar [data-gt="cal"]');
          r.ara = !!document.querySelector('#t-haber .sechd .srchb');
          showTab('jr'); await W(100); r.islem = document.getElementById('morebtn').classList.contains('on') && !!document.querySelector('#t-jr .grpbar [data-gt="risk"]');
          // rozetler
          LS.set('sigSeen', Date.now() - 3600e3); LS.set('habSeen', Date.now() - 3600e3); showTab('now'); await W(50);
          SIGT.list = [{ src: 'algi', sym: 'ZZBDG', t: Date.now() - 60e3, px: 10, meta: {} }]; HAB.list = (HAB.list || []).concat([{ t: Date.now() - 60e3, onem: 3, title: 'deneme', src: 'kap' }]); bdgUpd();
          r.rozet = document.getElementById('bdg-sinyal').classList.contains('on') && +document.getElementById('bdg-sinyal').textContent >= 1 && document.getElementById('dot-haber').classList.contains('on');
          document.querySelector('#tabs [data-g="sinyal"]').click(); document.querySelector('#tabs [data-g="haber"]').click(); await W(50); showTab('now'); bdgUpd();
          r.sondu = !document.getElementById('bdg-sinyal').classList.contains('on') && !document.getElementById('dot-haber').classList.contains('on');
          renderNow(); const h = document.getElementById('nowbody').textContent; r.ana = !!document.getElementById('kpnw') && !/Önemli haberler/.test(h) && !/Kâğıt üzerinde bot/.test(h) && !/Gece Kuşu/.test(h);
          return r; });
        await p.screenshot({ path: path.join(OUT, 'sade-ana.png') });
        ok('Sade düzen: 5 düğme, gruplar ve çipler, Karne/Gece/Canlı/Kripto kalktı, rozetler, başlıkta arama', sd && Object.values(sd).every(Boolean), JSON.stringify(sd)); }
      // v14.29: EMA Katman sistemi (ayrı sekme, menüde kendi simgesi)
      { const kt = await T(async () => { const up = n => Array.from({ length: 120 }, (_, i) => 100 + i * 0.1), B = { k30: up(), k15: up(), k5: up(), k1: up().map((v, i) => i < 116 ? 120 - i * 0.1 : 108.5 + (i - 115) * 0.6) };
          const r1 = ktmCalc(B), r2 = ktmCalc({ k30: up(), k15: up(), k5: up(), k1: up() }), r3 = ktmCalc({ k30: up().reverse(), k15: up().reverse(), k5: up().reverse(), k1: up().reverse() });
          const n = await ktmScan(['THYAO']); KTM.at = Date.now(); KTM.set = 'x30'; window.ENDX.x30 = ['THYAO']; showTab('katman'); renderKatman(); const t = document.getElementById('t-katman').innerText;
          const r = { donus: r1 && r1.du === 'donus' && r1.L[3].ago <= 4, tam: r2 && r2.du === 'tam' && r2.pu === 4, asagi: r3 && r3.du === 'asagi' && r3.pu === -4, tara: n === 1 && !!KTM.m.THYAO,
            ekran: /THYAO/.test(t) && /30dk/.test(t) && /1dk/.test(t) && /Dönüş anı/.test(t), baslik: !!document.querySelector('#t-katman .sechd') };
          showTab('now'); return r; });
        ok('EMA Katman: hesap (dönüş/tam/aşağı), tarama, sekme, menüde simge', kt && Object.values(kt).every(Boolean), JSON.stringify(kt)); }
      // v14.31: EMA Katman 'gelenler' listesi (saat, giriş, sonuç, gün seçici)
      { const kg = await T(async () => { KTMS.list = null; KTMS.day = ''; KTMS.at = 0; showTab('katman'); await new Promise(r => setTimeout(r, 1200)); let t = document.getElementById('t-katman').innerText;
          const r = { bugun: /BUGÜN GELENLER/.test(t) && /KTBUG/.test(t) && /KTHDF/.test(t) && /\+%3/.test(t) && /isabet %100/.test(t) };
          ktmDay(alPrevDay(1)); await new Promise(r => setTimeout(r, 1000)); t = document.getElementById('t-katman').innerText; r.dun = /KTDUN/.test(t) && /stop/.test(t) && !/KTBUG/.test(t);
          ktmDay(''); showTab('now'); return r; });
        ok('EMA Katman: gün içi gelenler listesi ve gün seçici', kg && Object.values(kg).every(Boolean), JSON.stringify(kg)); }
      // v14.32: her sinyal kartında sinyal saati + fiyatı (sigStampHtml)
      { const st = await T(async () => { const t0 = Date.parse(new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10) + 'T00:00:00Z') - 3 * 3600e3, t = Math.max(t0 + 60e3, Date.now() - 600e3); SIGT.list = [{ t, src: 'firsat-A', sym: 'ZZSTA', dir: 'AL', px: 50 }, { t: t + 60e3, src: 'algi', sym: 'ZZSTA', dir: 'AL', px: 51 }];
          const h1 = sigStampHtml('ZZSTA', ['algi']), h2 = sigStampHtml('ZZSTA'), h3 = sigStampHtml('ZZYOK'), hm = new Date(t + 3 * 3600e3).toISOString().slice(11, 16);
          return { tercih: /Algı sinyali/.test(h1) && /51/.test(h1), ilk: /Fırsat A sinyali/.test(h2) && h2.includes(hm) && /50/.test(h2), yok: h3 === '' }; });
        ok('Sinyal saati + fiyatı kartta (kaynağa göre, ilk sinyal)', st && Object.values(st).every(Boolean), JSON.stringify(st)); }
      // v14.19: Haber Merkezi (menüden) + Algı için haber notu
      { await T(() => { HAB.list = null; HAB.at = 0; showTab('haber'); }); await p.waitForTimeout(1800); await T(() => renderHaber()); await p.screenshot({ path: path.join(OUT, 'haber-merkezi.png') });
        const hb = await T(() => { const body = document.getElementById('haberbody'), t = body.innerText;
          const n1 = haberNote('ZZHAB'), n2 = haberNote('ZZOLD'), n3 = haberNote('YOKYOK');
          document.querySelector('#haberseg [data-f="genel"]').click(); const genel = !/ZZHAB/.test(body.innerText) && /Faiz/.test(body.innerText);
          document.querySelector('#haberseg [data-f="hepsi"]').click();
          return { tab: S.tab === 'haber', kart: body.querySelectorAll('.habrow').length === 3, kaynak: /TCMB/.test(t) && /KAP/.test(t), kacis: body.innerHTML.includes('imzalandı &lt;b&gt;'),
            uyari: /Anadolu Ajansı/.test(t) && /ulaşılamayan/.test(t), genel, menu: !!document.querySelector('#tabs [data-g="haber"]'), baslik: !!document.querySelector('#t-haber .sechd'),
            not: /^📰 Haber \d\d:\d\d · KAP: Yeni İş/.test(n1) && n2 === '' && n3 === '' }; });
        ok('Haber Merkezi: menüden açılır, kaynaklar + filtre, çöken kaynak uyarısı, Algı için 16 saatlik haber notu', hb && Object.values(hb).every(Boolean), JSON.stringify(hb)); }
      // v14.18: Algı satırları blok dışından görülebiliyor (eskiden 'AL is not defined' sessizce yutuluyordu → motor radar listesini hiç yollamadı)
      ok('canlı liste ve sunucu radarı Algı satırlarını görüyor', await T(() => { const o = S.algi.rows; S.algi.rows = [{ s: 'ZZALG', sc: 80, stage: 'ates', f: {}, o: {} }];
        let k; try { k = tvKeep(); } finally { S.algi.rows = o; } return k.includes('ZZALG'); }));
      ok('Delta destek dönüşü (vdpCalc): güçlü alıcılı dibe değip dönen bulunur, zayıf/kırılan/dönmeyen bulunmaz', await T(() => {
        const L = [10.5, 10.4, 10.3, 10.0, 10.2, 10.4, 10.5, 10.3, 10.01], mk = (ls, d3, lastC) => ls.map((l, i) => ({ k: 121 + i, o: l + .1, h: l + .2, l, c: i === ls.length - 1 ? lastC : l + .1, d: i === 3 ? d3 : 1000 }));
        const a = vdpCalc(mk(L, 5e5, 10.1)), b = vdpCalc(mk(L, 5e5, 10.01)), c = vdpCalc(mk(L, 5e4, 10.1));
        const br = mk(L, 5e5, 10.1); br[7].c = 9.9; const d = vdpCalc(br);
        return a && a.lv === 10 && a.st === 1 && !b && !c && !d && typeof vdpScan === 'function'; }));
      // v14.12: canlı liste yenileme seçimi (saf fonksiyon)
      ok('canlı liste: yer yoksa korunmayan en düşük hacimliler çıkar, korunanlar kalır', await T(() => {
        const cur = ['A', 'B', 'C', 'D', 'E'], vol = x => ({ A: 50, B: 1, C: 5, D: 2, E: 9 })[x];
        const P = tvRotatePick(cur, ['B'], ['X', 'Y'], ['A', 'E'], 5, vol);
        const P2 = tvRotatePick(['A', 'B'], [], ['X'], ['A'], 5, vol);
        return P.rm.join() === 'D,C' && P.miss.join() === 'X,Y' && P2.rm.length === 0 && P2.miss.join() === 'X' && typeof tvRotate === 'function' && tvKeep().includes('XU100'); }));
      for (const t of TABS) {
        const e0 = errs.length; const r = await T(t => { showTab(t); return 1; }, t); await p.waitForTimeout(600);
        const on = await T(t => { if (t === 'set' && guestHideSet()) return S.tab === 'now'; const e = document.getElementById('t-' + t); return !!(e && e.classList.contains('on')); }, t);
        ok('sekme ' + t, r === 1 && on === true && errs.length === e0, errs.slice(e0).join(' | '));
        await p.screenshot({ path: path.join(OUT, 'sekme_' + t + '.png') });
      }
      await T(() => { NOWK.t = 0; window.nowSess = () => ({ open: true, pre: false, m: 840, wd: 3, wk: true }); nowKapLoad(); });
      await p.waitForTimeout(1500); await T(() => { HAB.list = []; HAB.at = Date.now(); showTab('now'); renderNow(); });
      ok('KAP metnindeki HTML çalıştırılmadı (Şimdi)', await T(() => !window.__XSS && !document.querySelector('#nowbody img') && /<img/.test(document.getElementById('nowbody').innerText)));
      await T(() => showTab('kap')); await p.waitForTimeout(1200);
      ok('KAP metnindeki HTML çalıştırılmadı (KAP Haber)', await T(() => !window.__XSS && !document.querySelector('#kapbody img')));
      const bad = await T(() => { const b = []; for (const k of Object.keys(IC)) { try { infoOpen(k); if (document.getElementById('infobody').innerText.length < 60) b.push(k); } catch (e) { b.push(k + ':' + e.message); } } infoClose(); return b; });
      ok('bilgi kartlarının hepsi açılıyor', Array.isArray(bad) && !bad.length, String(bad));
      await T(() => sigToast({ src: 'algi', sym: 'ASELS', dir: 'AL', label: 'TEST', why: ['a'], entry: 10, stop: 9.9, tgt: 10.2 }));
      await p.waitForTimeout(600);
      ok('bildirim kartı görünüyor', await T(() => document.getElementById('sigtoast').classList.contains('on')));
      await T(() => document.querySelector('#sigtoast .stb button:last-child').click()); await p.waitForTimeout(500);
      ok('bildirimdeki "Aldım" lot penceresini açıyor', await T(() => document.getElementById('aldim').classList.contains('on')));
      await T(() => document.querySelector('#aldim .g.pri').click()); await p.waitForTimeout(700);
      ok('Aldım → günlüğe eklendi', await T(() => S.jr.some(j => j.s === 'ASELS' && j.k === 'algi' && j.posId)));
      // hata defteri + ekran koruması
      await T(() => { const o = window.renderReg; let once = 0; window.renderReg = renderReg = function () { if (!once++) throw new Error('test-ekran-hatasi'); return o.apply(this, arguments); }; });
      await T(() => { setTimeout(() => { throw new Error('test-sayfa-hatasi'); }, 0); showTab('reg'); });
      await p.waitForTimeout(5000);
      const ms = hits.errlog.map(x => x.k + ':' + x.m);
      ok('hata deftere gönderildi', ms.some(m => /test-sayfa-hatasi/.test(m)), ms.join(' | '));
      ok('hatalı ekran yeniden çizildi', ms.some(m => /toparlama:ekran yeniden çizildi/.test(m)), ms.join(' | '));
      const real = errs.filter(e => !/test-/.test(e));
      ok('gezintide sayfa hatası yok', !real.length, real.slice(0, 3).join(' | '));
      await p.close(); }
    // 4) iş bilgisayarı motoru (sunucu modu)
    { const { p, errs, hits, T } = await page(b, { proxy: true, owner: true, qs: '?bot=1' }); await p.waitForTimeout(6000);
      ok('motor modu açıldı', await T(() => window.BOTMODE === true && S.autoOn === 1));
      ok('motor nabız veriyor (sunucuya bot=1 + sahip kodu)', hits.urls.some(u => /\/hello\?.*bot=1.*own=sahipkodu|\/hello\?.*own=sahipkodu.*bot=1/.test(u)), hits.urls.filter(u => u.includes('hello')).slice(0, 2).join(' | '));
      const b1 = await T(() => BOT.beat); await p.waitForTimeout(5500); const b2 = await T(() => BOT.beat);
      ok('motor kalp atışı güncelleniyor (Windows bekçisi için)', b2 > b1);
      ok('motor modunda Algı açık', await T(() => !!(S.algi && S.algi.cfg && S.algi.cfg.on)));
      ok('motor modunda sayfa hatası yok', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }
    // 4b) şirket ağı kütüphane adreslerini engellerse motor yine çalışmalı
    { const { p, errs, T } = await page(b, { proxy: true, owner: true, qs: '?bot=1', nolib: true }); await p.waitForTimeout(6000);
      ok('kütüphaneler engelliyken motor açılıyor', await T(() => window.BOTMODE === true && window.LC_STUB === 1 && typeof BOT === 'object'));
      const b1 = await T(() => BOT.beat); await p.waitForTimeout(5500);
      ok('kütüphaneler engelliyken kalp atışı sürüyor', (await T(() => BOT.beat)) > b1);
      for (const t of ['now', 'op', 'algi', 'chart']) await T(t => showTab(t), t);
      await p.waitForTimeout(800);
      ok('kütüphaneler engelliyken sayfa hatası yok', !errs.length, errs.slice(0, 3).join(' | ')); await p.close(); }
    // 5) telefon: motor canlıyken Telegram'a göndermez, otomatik taramayı motora bırakır
    { const { p, errs, T } = await page(b, { proxy: true, owner: true, bot: true }); await p.waitForTimeout(4000);
      await T(() => devHello()); await p.waitForTimeout(800);
      ok('telefon motorun çalıştığını biliyor', await T(() => S.botAlive === true));
      const n = await T(async () => { let c = 0; const o = window.loadUniverse; window.loadUniverse = loadUniverse = async () => { c++; }; S.autoOn = 1; await autoRun(false); window.loadUniverse = loadUniverse = o; return c; });
      ok('motor canlıyken telefon otomatik tarama yapmıyor', n === 0, 'tarama=' + n);
      await T(() => { showTab('now'); renderNow(); });
      ok('Şimdi ekranında motor durumu görünüyor', /Ana sunucu çalışıyor/.test(await T(() => document.getElementById('nowbody').innerText)));
      const ec = await T(() => { const n = Date.now(); ECAL.list = [{ t: n + 20 * 60e3, c: 'US', ti: 'Non Farm Payrolls', im: 1, f: 120, p: 142, u: 'K' }, { t: n + 3 * 3600e3, c: 'TR', ti: 'Interest Rate Decision', im: 1, f: 39.5, p: 40.5, u: '%' }]; ECAL.t = n;
        const k = Object.keys(S.umap)[0]; S.umap[k].earnings_release_next_date = Math.floor(n / 1000) + 86400; renderNow(); const tx = document.getElementById('nowbody').innerText;
        return { cal: /Sıradaki önemli veri/.test(tx) && /Tarım dışı istihdam/.test(tx), warn: !!document.querySelector('#nowbody .nwarn'), notes: sigNotes(k).join('|'), msg: /⚠️/.test(sigNoteTxt(k)) }; });
      ok('sıradaki önemli veri Türkçe görünüyor', ec.cal);
      const su = await T(() => { let got = null; const o = window.cloudLoad; window.cloudLoad = cloudLoad = a => { got = a; }; const old = LS.get('ownTok', ''); setupFromText('PUSULA|wss://x.test/k|kod123'); const r = { got, own: LS.get('ownTok', '') }; LS.set('ownTok', old); window.cloudLoad = cloudLoad = o; return r; });
      const al = await T(() => { S.cap = 100000; S.rskp = 1; aldimOpen({ sym: 'THYAO', src: 'algi', entry: 100, stop: 98, tgt: 102 }); document.getElementById('ad_e').value = '100'; document.getElementById('ad_sp').value = '98'; document.getElementById('ad_lot').value = ''; aldimCalc(); const r = { lot: document.getElementById('ad_lot').value, txt: document.getElementById('ad_info').innerText }; aldimClose(); return r; });
      ok('Aldım: 100.000 ₺ sermaye, %1 risk, 2 ₺ stop mesafesi → 500 lot', al.lot === '500', JSON.stringify(al));
      const ja = await T(() => { const o = S.jr; S.jr = [1, -1, 2, -0.5, 1.5, 0.8].map((p, i) => ({ s: 'H' + i, k: i % 2 ? 'algi' : 'momentum', e: 10, l: 9.8, r: p, pct: p, dt: '2026-10-05 0' + (7 + (i % 3)) + ':30', closeD: '2026-10-05' })); const h = jrAnalysis(); S.jr = o; return h; });
      ok('İşlem analizim: kazanma oranı ve saat/kaynak tablosu çıkıyor', /%67/.test(ja) && /Kaynak/.test(ja) && /Saat/.test(ja));
      const tb = await T(() => { TEDB.map = { ZZZ: [{ k: 'brut', ad: 'Brüt takas', t: Date.now() - 864e5 }] }; const n = sigNotes('ZZZ'), f = sigFund('ZZZ'), f2 = sigFund(S.uni[0].name); TEDB.map = {}; return { n: n.join(' | '), f, f2 }; });
      ok('Borsa tedbiri: sinyal uyarısı ve karne notu (tb), göreli hacim notu (rv)', /Borsa tedbiri: Brüt takas \(\d\d\.\d\d\)/.test(tb.n) && tb.f && tb.f.tb === 'brut' && tb.f2 && !tb.f2.tb, JSON.stringify(tb));
      const dvx = await T(() => { const k = S.uni[0].name, o = S.umap[k], old = o.ex_dividend_date_upcoming; o.ex_dividend_date_upcoming = Math.floor(Date.now() / 1000) + 86400; const n = sigNotes(k).join(' | '), f = sigFund(k); o.ex_dividend_date_upcoming = old; return { n, dv: f && f.dv }; });
      ok('Temettü: yarın hak kullanımı uyarısı ve karne notu (dv)', /Yarın temettü hak kullanımı/.test(dvx.n) && dvx.dv === 1, JSON.stringify(dvx));
      const tm = await T(() => { const a = document.documentElement.classList.contains('cam'); temaSet('klasik'); const b = document.documentElement.classList.contains('cam'), on = (document.querySelector('#temaseg button.on') || {}).dataset; temaSet('cam'); return { a, b, on: on && on.v, c: document.documentElement.classList.contains('cam') }; });
      ok('Cam görünüm: varsayılan açık, Klasik ile kapanır, geri açılır', tm.a && !tm.b && tm.on === 'klasik' && tm.c, JSON.stringify(tm));
      const dfx = await T(() => { delete S.deep.ZZQ; return { al: deepFlags('ZZQ', 'AL', { pull: { bars: 2 }, kvw: { side: 'AL' }, ref: {}, pocD: 0.3, valD: 2, vahD: 2 }), sat: deepFlags('ZZQ', 'SAT', { pull: { bars: 2 }, kvw: { side: 'AL' } }) }; });
      ok('Otomatik taramada derin kurulumlar (geri çekilme, Keskin VWAP, POC) karneye yazılır', dfx.al.join() === 'pull,kvw,poc' && dfx.sat.length === 0, JSON.stringify(dfx));
      const tgx = await T(() => ({ c: tgCard({ ic: '🟢', dir: 'AL', sym: 'THYAO', src: 'Fırsat · A notu', name: 'Türk <Hava>', px: 312.5, ch: 1.41, tp: 312.5 * 1.03, sl: 312.5 * 0.99, why: ['VWAP dönüşü'], more: 'Hacim profili' }), k: tgKb('THYAO', 123), p: tgPlain('<b>A</b>\n<blockquote>x &amp; y</blockquote>z') }));
      ok('Telegram kart düzeni: fiyat kutusu, kopyalanır rakam, katlanır ayrıntı, düğmeler, düz metin yedeği', /<blockquote>Giriş   <code>312,50<\/code>/.test(tgx.c) && /Hedef   <code>321,88<\/code>   \+%3\n/.test(tgx.c) && /−%1<\/blockquote>/.test(tgx.c) && /Türk &lt;Hava&gt;/.test(tgx.c) && /<blockquote expandable>/.test(tgx.c) && tgx.k.inline_keyboard[1].length === 2 && /BIST%3ATHYAO/.test(tgx.k.inline_keyboard[1][1].url) && /t\.me\/BistPusulaBot\?startapp=THYAO$/.test(tgx.k.inline_keyboard[0][0].url) && tgx.p === 'A\nx & y\nz', JSON.stringify(tgx));
      const pus = await T(() => { renderNow(); return { d: nDial(), now: document.getElementById('nowbody').innerHTML.slice(0, 30000), tab: !!document.querySelector('#tabs button[data-g="sinyal"]') && !document.querySelector('#tabs button[data-t="lab"]') && !document.querySelector('#more [data-t="gece"]'), chart: !!document.querySelector('#more [data-t="chart"]') }; });
      ok('Pusula ana sayfa: kadran; alt menüde Sinyaller, Karne ve Gece yok, Grafik menüde', /class="pcomp"/.test(pus.d) && /class="brf kp"/.test(pus.now) && /class="brft"/.test(pus.now) && pus.tab && pus.chart, JSON.stringify({ tab: pus.tab, chart: pus.chart }));
      const xr = await T(() => new Promise(res => { const o = S.uni.slice().sort((a, b) => b.voltl - a.voltl)[0]; const cs = []; let px = o.close * 0.95; const t0 = Math.floor(Date.now() / 1000) - 200 * 900;
        for (let i = 0; i < 200; i++) { const op = px; px = px * (1.0015 + Math.sin(i / 5) * 0.002); cs.push({ time: t0 + i * 900, open: op, high: Math.max(op, px) * 1.002, low: Math.min(op, px) * 0.998, close: px, volume: 1e5 }); }
        S.ccache['b:' + o.name + ':15min'] = { t: Date.now(), d: cs }; xrayOpen(o.name);
        setTimeout(() => { const t = document.getElementById('xr_body').textContent; xrayGo('YOKBOYLE1'); setTimeout(() => { const t2 = document.getElementById('xr_body').innerText; xrayClose(); res({ t, t2 }); }, 200); }, 1500); }));
      ok('Hisse röntgeni: not, ön şartlar, puan, seviyeler, karne görünüyor', /Ön şartlar/i.test(xr.t) && /Puan: 6'da/i.test(xr.t) && /Seviyeler/i.test(xr.t) && /karnesi/i.test(xr.t) && /tavsiyesi değildir/.test(xr.t), xr.t.slice(0, 160));
      ok('Hisse röntgeni: olmayan hisse için uyarı', /bulamadım/.test(xr.t2));
      ok('Hisse röntgeni: büyük kapat düğmesi ve ana ekrana dön çalışıyor', await T(() => { xrayOpen(); const b = document.querySelector('#xray .xcl').getBoundingClientRect(); document.querySelector('#xray .xback').click(); return b.width >= 40 && b.height >= 40 && !document.getElementById('xray').classList.contains('on'); }));
      ok('Fırsat kartında ölçerler Detay\'a basmadan görünüyor', await T(() => { showTab('op'); const c = document.querySelector('#oplist .card.v6'); return !!c && !!c.querySelector(':scope > .mts') && !!c.querySelector(':scope > .mtf'); }));
      { const T0 = Date.UTC(2026, 8, 1, 7, 0) / 1000, bars = []; let px = 10, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        for (let day = 0; day < 30; day++) { const d0 = T0 + day * 86400; if ([0, 6].includes(new Date(d0 * 1000).getUTCDay())) continue;
          for (let k = 0; k < (day === 29 ? 2 : 33); k++) { const o = px; px = px * (1 + (rnd() - 0.45) * 0.01); bars.push([d0 + k * 900, o, Math.max(o, px) * 1.003, Math.min(o, px) * 0.997, px, Math.round(1e4 * (0.5 + rnd()))]); } }
        const { riseRows } = await import(require('path').resolve(__dirname, '..', 'worker', 'src', 'rise.js'));
        const R = riseRows(bars, []).pop();
        const c = await T(b => { const cs = b.map(x => ({ time: x[0], open: x[1], high: x[2], low: x[3], close: x[4], volume: x[5] })); const today = Math.floor((b[b.length - 1][0] + 10800) / 86400); return sesCalc(cs, today); }, bars);
        const eq = (a, b) => Math.abs(a - b) < 0.02;
        ok('Sessiz trend: canlı hesap araştırmayla birebir (20g, zirve, hacim, aralık, oynaklık)', c && R && eq(c.d20, R[8]) && eq(c.dist, R[9]) && eq(c.vr30, R[5]) && eq(c.rr, R[21] / R[22]) && eq(c.adr, R[22]), JSON.stringify({ c, R: R && [R[8], R[9], R[5], R[21], R[22]] })); }
      const yr = await T(() => new Promise(res => { yorumLoad(true); NOWF.f_yrm = 1; setTimeout(() => { renderNow(); const e = document.querySelector('#nowbody .yrm'); res({ hd: document.getElementById('nowbody').textContent.includes('Pusula\'nın piyasa yorumu'), txt: e ? e.textContent : '', xss: !!window.__XSS || !!document.querySelector('#nowbody .yrm img'), b: !!(e && e.querySelector('.yrm-b b')) }); }, 1200); }));
      ok('Claude yorumu Şimdi ekranında (kalın yazı, maddeler, önceki yorumlar)', /Açılış sonrası/.test(yr.txt) && /Bankalar güçlü/.test(yr.txt) && /Önceki yorumlar/.test(yr.txt) && yr.b && yr.hd, yr.txt.slice(0, 120));
      ok('Claude yorumundaki HTML çalıştırılmadı', !yr.xss);
      { const g = await T(() => { const D = []; let c = 100; for (let i = 0; i < 25; i++) { const h = c * 1.04, l = c * 0.97; D.push({ open: c, high: h, low: l, close: c, volume: 1e6 }); } D[24] = { open: 100, high: 104, low: 96, close: 103, volume: 1e6 };
          return { a: dgCalc(D, 103.5), b: dgCalc(D, 105), c: dgCalc(D.map((x, i) => i === 24 ? { ...x, close: 97 } : x), 97.2) }; });
        ok('Dün güçlü kapanış: kural hesabı (kapanış yeri, oynaklık, 10:30 yatay)', g.a && g.a.ok && Math.abs(g.a.yc - 0.875) < 1e-6 && Math.abs(g.a.adr - 7.05) < 0.01 && g.b && !g.b.ok && g.c && !g.c.ok, JSON.stringify(g)); }
      { const f = await T(() => { const t = Date.UTC(2026, 9, 12, 8, 30); FLOW.st = {}; FLOW.cur = {};   // Pazartesi 11:30 İstanbul
          flowTick('ZZT', { lp: 10, volume: 1000, bid: 9.99, ask: 10.01 }, t);   // ilk mesaj: sayılmaz
          flowTick('ZZT', { lp: 10.01, volume: 1500 }, t);                       // satış fiyatından → alıcılı 500
          flowTick('ZZT', { lp: 9.99, volume: 1800 }, t);                        // alış fiyatından → satıcılı 300
          flowTick('ZZT', { bid: 9.98, ask: 10 }, t);                            // yalnız kademe değişti
          flowTick('ZZT', { lp: 9.99, volume: 1900 }, t);                        // arada, fiyat aynı → önceki yön (satıcılı) 100
          flowTick('ZZT', { lp: 10, volume: 2000 }, t);                          // satış fiyatında → alıcılı 100
          flowTick('ZZT', { lp: 10, volume: 2100 }, Date.UTC(2026, 9, 10, 8, 30));   // Cumartesi → sayılmaz
          const r = FLOW.cur['2026-10-12|690'] && FLOW.cur['2026-10-12|690'].ZZT; FLOW.cur = {}; FLOW.st = {}; return r; });
        ok('emir akışı: alıcılı/satıcılı ayrımı (motor kaydı)', f && f[0] === 690 && f[1] === 600 && f[2] === 400 && f[3] === 0 && f[4] === 4 && f[5] === 10 && f[6] === 9.98 && f[7] === 10, JSON.stringify(f)); }
      { const og = await T(() => { const U = [{ name: 'AA', close: 103, open: 100, change: 4, market_cap_basic: 9e9 }, { name: 'BB', close: 101, open: 100, change: 1, market_cap_basic: 8e9 },
          { name: 'CC', close: 110, open: 100, change: 8, market_cap_basic: 7e9 }, { name: 'DD', close: 105, open: 100, change: 5, market_cap_basic: 6e9 }];
          return { a: ogPick(U, 1.0).map(x => x.s).join(), b: ogPick(U, 0.5).length }; });
        ok('Öğle trend günü: endeks ≥+0,8 iken açılıştan ≥+%2, tavana yakın olmayan, en güçlü önce', og.a === 'DD,AA' && og.b === 0, JSON.stringify(og)); }
      { const fu = await T(() => { S.umap = S.umap || {}; S.umap.ZZF = { price_earnings_ttm: 12.345, price_book_fundamental: 1.234, market_cap_basic: 45.6e9 }; S.umap.ZZG = { price_earnings_ttm: null };
          const r = [sigFund('ZZF'), sigFund('ZZG'), sigFund('YOKYOK')]; delete S.umap.ZZF; delete S.umap.ZZG; return r; });
        ok('sinyale temel oran notu (F/K, PD/DD, piyasa değeri)', fu[0] && fu[0].pe === 12.3 && fu[0].pb === 1.23 && fu[0].mc === 45.6 && fu[1] === null && fu[2] === null, JSON.stringify(fu)); }
      ok('Deneme laboratuvarı listeleniyor', await T(() => /Deneme laboratuvarı/.test(labHtml()) && /Momentum/.test(labHtml())));
      ok('yeni ikon kurulumu: yapıştırılan bilgi adres + kodu yerine koyuyor', su.got === 'wss://x.test/k' && su.own === 'kod123', JSON.stringify(su));
      const mm = await T(() => { const D = []; let c = 100; for (let i = 0; i < 25; i++) { c = i === 24 ? c * 1.04 : i >= 20 ? c * 1.01 : c; D.push({ open: c, high: c * 1.035, low: c * 0.965, close: c, volume: 2e6 }); }
        const r = momCalc(D, D[24].close * 1.005), r2 = momCalc(D, D[24].close * 1.02); return { ok: r.ok, d1: r.d1, d5: r.d5, adr: r.adr, late: r2.ok }; });
      ok('momentum kuralı: dün +%3, 5 gün +%5, oynak, sabah koşmamış → aday; koşmuşsa değil', mm.ok && !mm.late, JSON.stringify(mm));
      { const mr = await T(() => [momRepPick({ ok: true, src: [{ src: 'momentum', son: '2026-10-14' }] }, '2026-10-16'), momRepPick({ ok: true, src: [{ src: 'momentum', son: '2026-10-05' }] }, '2026-10-16'), momRepPick({ ok: true, src: [{ src: 'algi', son: '2026-10-15' }] }, '2026-10-16'), momRepPick(null, '2026-10-16')]);
        ok('momentum tekrar uyarısı: son 6 gün içindeyse tarih, değilse boş', mr[0] === '2026-10-14' && mr[1] === '' && mr[2] === '' && mr[3] === '', JSON.stringify(mr)); }
      ok('yaklaşan veri için uyarı çıkıyor', ec.warn);
      ok('sinyal notu: bilanço yarın + veri saati', /Bilanço yarın/.test(ec.notes) && /ABD verisi/.test(ec.notes) && ec.msg, ec.notes);
      await T(() => { const d = document.createElement('div'); d.id = 'pairbox'; document.body.appendChild(d); });
      await T(() => pairStart()); await p.waitForTimeout(800);
      ok('eşleştirme kodu ve kurulum komutu gösteriliyor', /ABCDE-FGH23/.test(await T(() => document.getElementById('pairbox').innerText)) && /kur\.ps1/.test(await T(() => document.getElementById('pairbox').innerText)));
      ok('telefon modunda sayfa hatası yok', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }
    // v11.7 Telegram mini uygulaması: ilk açılışta Telegram kimliğiyle giriş, sonra startapp hissesinin röntgeni + geri tuşu
    { const tgMock = () => { window.Telegram = { WebApp: { initData: 'user=%7B%22id%22%3A1%7D&auth_date=1&hash=x', initDataUnsafe: { start_param: 'THYAO' }, ready() {}, expand() {}, disableVerticalSwipes() {}, setHeaderColor() {}, setBackgroundColor() {},
        BackButton: { onClick(f) { window.__bb = f; }, show() { window.__bbs = 1; }, hide() { window.__bbs = 0; } } } }; };
      const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await install(p, { proxy: true }); let auth = 0;
      await p.route('https://api.altinerpano.com/tgauth', r => { auth++; r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: true, owner: true, setup: 'PUSULA|wss://x.test/k|sahipkodu' }) }); });
      await p.addInitScript(tgMock);
      await p.goto(FILE, { waitUntil: 'domcontentloaded', timeout: 20000 }); await p.waitForTimeout(5000);
      const T = f => p.evaluate(f);
      const st = await T(() => ({ px: LS.get('tvproxy', ''), own: LS.get('ownTok', ''), tga: document.documentElement.classList.contains('tga'), x: !!(document.getElementById('xray') && document.getElementById('xray').classList.contains('on')), bbs: window.__bbs }));
      ok('Telegram mini uygulaması: Telegram kimliğiyle giriş (sunucu adresi + sahip kodu), sonra hisse röntgeni açıldı', auth === 1 && st.px === 'wss://x.test/k' && st.own === 'sahipkodu' && st.tga && st.x && st.bbs === 1, JSON.stringify({ auth, st }));
      await T(() => window.__bb()); await p.waitForTimeout(300);
      ok('Telegram geri tuşu röntgeni kapatıyor', await T(() => !document.getElementById('xray').classList.contains('on')));
      ok('Telegram mini uygulamasında sayfa hatası yok', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }
    // v12.8 araştırma veri paketi: yalnız sahipte görünür; güncel mumlar toplanıp tek JSON dosyası olur
    { const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await install(p, { proxy: true }); await p.addInitScript(() => { localStorage.setItem('tvproxy', JSON.stringify('wss://x.test/k')); localStorage.setItem('ownClaimed', '1'); localStorage.setItem('ownTok', JSON.stringify('sahipkodu')); });
      await p.goto(FILE, { waitUntil: 'domcontentloaded', timeout: 20000 }); await p.waitForTimeout(2500);
      const vp = await p.evaluate(async () => {
        const asked = []; const of = window.fetch;
        window.fetch = async (u, o) => { u = String(u); if (/\/bars\?/.test(u)) { asked.push(u); const s = decodeURIComponent(/s=([^&]+)/.exec(u)[1]).split(','); const data = {};
            s.forEach(x => { data['BIST:' + x] = x === 'YOKK' ? { bars: [], err: 'yok' } : { bars: [[1790000000, 1, 2, 0.5, 1.5, 100], [1790003600, 1.5, 2, 1, 1.8, 120]] }; });
            return new Response(JSON.stringify({ ok: true, data })); } return of(u, o); };
        let blob = null; URL.createObjectURL = b2 => { blob = b2; return 'blob:x'; };
        showTab('set'); const card = S.tab === 'set' ? !!document.querySelector('#vpbox .vpk') : /vpk/.test(vpHtml());
        VP.grp = 'el'; VP.el = 'THYAO asels, YOKK'; VP.tf = '60'; VP.n = 1000; await vpRun();
        const j = blob ? JSON.parse(await blob.text()) : null;
        return { card, n: asked.length, keys: j && Object.keys(j.hisseler), bad: j && j.gelmeyen, tf: j && j.tf, msg: VP.msg.slice(0, 80) };
      });
      ok('Araştırma veri paketi: sahipte (Ayarlar) görünüyor, endeksler + seçilen hisseler tek dosyada, gelmeyen ayrıca yazılı', vp.card && vp.keys && vp.keys.join() === 'XU100,XU030,XBANK,XUSIN,THYAO,ASELS' && vp.bad.join() === 'YOKK' && vp.tf === '60' && /Hazır/.test(vp.msg), JSON.stringify(vp));
      const vpU = await p.evaluate(() => { S.uye = true; return vpHtml() === ''; });
      ok('Araştırma veri paketi üyede görünmüyor', vpU);
      ok('veri paketi sayfasında hata yok', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }
    // v12.0 üye sürümü: sunucu 'uye' derse oturumsuz akış, hata yazısı yok, ana sayfada 'Üye sürümü', sinyal kartı yok
    { const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await install(p, { proxy: true }); await p.addInitScript(() => { localStorage.setItem('tvproxy', JSON.stringify('wss://x.test/k')); localStorage.setItem('ownClaimed', '1'); });
      await p.route('**/tv-token**', r => r.fulfill({ contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ ok: false, token: '', uye: 1, err: 'üye sürümü' }) }));
      await p.goto(FILE, { waitUntil: 'domcontentloaded', timeout: 20000 }); await p.waitForTimeout(3000);
      const u = await p.evaluate(async () => { TVL.tok = null; TVL.tokAt = 0; const t = await tvToken(); renderNow(); sigToast({ sym: 'THYAO', src: 'algi' });
        return { t, uye: TVL.uye, err: TVL.err, home: /Üye sürümü/.test(document.getElementById('nowbody').innerText), toast: document.getElementById('sigtoast').classList.contains('on') }; });
      ok('Üye sürümü: gecikmeli akış, hata yok, ana sayfada not, anlık sinyal kartı yok', u.t === '' && u.uye === 1 && !u.err && u.home && !u.toast, JSON.stringify(u));
      const v = await p.evaluate(() => { showTab('op'); const a = S.tab; showTab('algi'); const b2 = S.tab; showTab('lab'); const c = S.tab; showTab('aisec'); const d2 = S.tab;
        const vis = q => { const e = document.querySelector('#tabs [data-' + q + ']'); return !!e && getComputedStyle(e).display !== 'none'; };
        return { a, b2, c, cls: document.documentElement.classList.contains('uye'), sinyal: vis('g="sinyal"'), piyasa: vis('g="piyasa"'), lab: !document.querySelector('#more [data-t="lab"]'), d2 }; });
      const ix = await p.evaluate(async () => { const asked = []; window.tvScan = async (m, b) => { asked.push(m);
          if (m === 'global') return { data: [{ d: ['USDTRY', 41.9, 0.1] }] };
          if (m === 'turkey') return { data: b.symbols.tickers.map(t => ({ d: [t.split(':')[1], t.endsWith('XU100') ? 10850 : 100, -1.2] })) };
          return { data: [] }; };
        document.hidden || await refreshTick(); return { asked, c: S.mkt.XU100 && S.mkt.XU100.c, usd: S.mkt.USD && S.mkt.USD.c }; });
      const inv = await p.evaluate(() => { window.Telegram = { WebApp: { initDataUnsafe: { user: { id: 99887766 } }, openTelegramLink: u => { window.__inv = u; } } };
        const R = () => { renderNow(); const b = document.querySelector('#nowbody .pinv button'); if (b) b.click(); return { card: !!b, link: decodeURIComponent(window.__inv || '') }; };
        const kapali = R(); PUBLIC_OPEN = true; window.__inv = ''; const acik = R(); PUBLIC_OPEN = false; renderNow(); return { kapali, acik }; });
      ok('Davet kartı: herkese açık sürüm kapalıyken yok; açıkken kişiye özel bağlantıyla paylaşım', !inv.kapali.card && inv.acik.card && /t\.me\/share\/url\?url=https:\/\/t\.me\/BistPusulaBot\?startapp=r_99887766/.test(inv.acik.link), JSON.stringify(inv));
      ok('BIST 100 genel taramada yoksa Türkiye taramasından alınıyor', ix.c === 10850 && ix.usd === 41.9 && ix.asked.includes('turkey'), JSON.stringify(ix));
      ok('Üye görünümü (B): Sinyaller düğmesi gizli, Fırsat/Algı/AI açılmıyor, Piyasa açık, Karne yok', v.cls && v.a === 'now' && v.b2 === 'now' && v.c === 'now' && !v.sinyal && v.piyasa && v.lab && v.d2 === 'now', JSON.stringify(v));
      ok('üye sayfasında hata yok', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }
    // v13.0 fiyat aralığı + dönem getirisi + fiyat vurgusu + Keşfet
    { const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await install(p, { proxy: true }); await p.addInitScript(() => { localStorage.setItem('tvproxy', JSON.stringify('wss://x.test/k')); localStorage.setItem('ownClaimed', '1'); localStorage.setItem('ownTok', JSON.stringify('sahipkodu')); });
      await p.goto(FILE, { waitUntil: 'domcontentloaded', timeout: 20000 }); await p.waitForTimeout(3000);
      const fl = await p.evaluate(() => [pxFl('t:A', 10), pxFl('t:A', 10), pxFl('t:A', 11), pxFl('t:A', 9)].join('|'));
      ok('Fiyat vurgusu: yalnız değişince, yükselişte yeşil düşüşte kırmızı', fl === '|| pfu| pfd', fl);
      const rc = await p.evaluate(() => { const d = Date.now(), cs = Array.from({ length: 400 }, (_, i) => { const c = 100 + i; return { time: istD(d - (399 - i) * 864e5), open: c, high: c + 2, low: c - 2, close: c, volume: 10 }; });
        const R = rngCalc(cs, 499, { lo: 495, hi: 505 }); return { day: R.day, yrlo: R.yr.lo, monlo: R.mon.lo, r7: Math.round(R.ret[0][1] * 100) / 100, r52: Math.round(R.ret[4][1] * 100) / 100 }; });
      ok('Aralık/getiri hesabı: gün, ay, yıl düşükleri ve 7 gün / 52 hafta getirisi doğru', rc.day.lo === 495 && rc.monlo === 468 && rc.yrlo === 133 && rc.r7 === 1.42 && rc.r52 === 269.63, JSON.stringify(rc));
      await p.evaluate(() => xrayOpen('THYAO')); await p.waitForTimeout(2500);
      const xr = await p.evaluate(() => { const b2 = document.getElementById('xr_body'); return { rows: b2.querySelectorAll('.rgc .rgr').length, tiles: b2.querySelectorAll('.rtg div').length, txt: b2.textContent }; });
      ok('Röntgen: fiyat aralığı (günlük/aylık/yıllık) ve 6 dönem getirisi görünüyor', xr.rows === 3 && xr.tiles === 6 && /Dönem getirisi/.test(xr.txt) && /son bir yılın en düşüğünden/.test(xr.txt), JSON.stringify({ rows: xr.rows, tiles: xr.tiles }));
      await p.evaluate(() => { xrayClose(); S.mkt = S.mkt || {}; S.mkt.XU100 = { c: 10800, ch: 0.5 }; showTab('now'); renderNow(); }); await p.waitForTimeout(1500);
      const bh = await p.evaluate(() => { renderNow(); const n1 = document.getElementById('kpn'); S.mkt.XU100 = { c: 10900, ch: 1.9 }; renderNow(); const b = document.querySelector('#nowbody .brf'); const t = b ? b.textContent : '';
        return { baslik: !!document.querySelector('#nowbody .brft') && document.querySelector('#nowbody .brft').textContent.length > 8, one: document.querySelectorAll('#nowbody .brfp').length >= 2, piyasa: /Dolar\/TL/.test(t) && /Ons altın/.test(t), haber: !!document.getElementById('kpnw') && !/Önemli haberler/.test(t), uyari: /yatırım tavsiyesi değildir/.test(t),
          kokpit: !!n1 && n1 === document.getElementById('kpn') && /rotate\(/.test(n1.style.transform) && document.querySelectorAll('#nowbody .kprg .ar').length === 4 && /SAT/.test(document.querySelector('#nowbody .kpgs').textContent) && /Yön puanı/.test(t),
          tek: document.querySelectorAll('#nowbody #kpst').length === 1 && !/Açılışa/.test(document.getElementById('kpclk').textContent), gizli: document.documentElement.classList.contains('onnow') && getComputedStyle(document.getElementById('tick')).display === 'none' }; });
      ok('Ana sayfa Kokpit: yön göstergesi yerinde güncelleniyor (ibre aynı öğe), 4 halka, seans durumu tek yerde, üst şerit gizli, öne çıkanlar, piyasa, haberler', bh && Object.values(bh).every(Boolean), JSON.stringify(bh));
      const k12 = await p.evaluate(() => { const r = {}; const wl = W(); r.izleme = document.querySelectorAll('#nowbody .kpwl').length === Math.min(6, wl.length);
        const s0 = wl[0], q = S.quotes[s0] || S.umap[s0]; if (q && q.close) { S.alarms.push({ s: s0, l: q.close * 1.004, dir: 'up', t: 1 }); KOK.l = ''; renderNow(); r.alarm = /alarmına/.test(document.querySelector('#nowbody .kpal') ? document.querySelector('#nowbody .kpal').textContent : ''); S.alarms.pop(); } else r.alarm = true;
        r.secfn = typeof kokSecRow() === 'string'; kokYhGet().p = [[600, 10], [605, 20]]; r.yh = /Yön puanı: 10:00/.test(kokYhLeg()) && /stroke-dasharray="3 3"/.test(kokYhSvg(300, 48, 97)); KYH = { d: '', p: [] }; return r; });
      ok('Kokpit ekleri (v15.12): izleme listesi canlı satırlar, %1 içindeki alarm satırı, sektör şeridi, yön puanı seyri', Object.values(k12).every(Boolean), JSON.stringify(k12));
      const k13 = await p.evaluate(async () => { const r = {}; HAB.list = [{ t: Date.now() - 6e5, syms: 'THYAO', title: 'Deneme haberi', onem: 3 }]; kokNw(); r.kayan = /Deneme haberi/.test((document.getElementById('kpnw') || {}).textContent || '');
        const d = document.querySelector('#nowbody .kpq>div[data-kd="USD"]'); r.dokun = !!d; if (d) d.click(); await new Promise(z => setTimeout(z, 400)); r.detay = ovOpen('kdsheet') && /Dolar\/TL/.test(document.querySelector('#kdsheet .psbar b').textContent) && !!document.querySelector('#kdsheet .kdr');
        goBack(); await new Promise(z => setTimeout(z, 400)); r.geri = !ovOpen('kdsheet'); document.querySelector('#nowbody .kpgw').click(); await new Promise(z => setTimeout(z, 400)); r.yon = ovOpen('ydsheet') && document.querySelectorAll('#ydsheet .ydp').length >= 2; goBack(); await new Promise(z => setTimeout(z, 400)); return r; });
      ok('Kokpit dokun-aç (v15.13): kayan haberler, Dolar kutusu canlı detay penceresi, geri kapatır, göstergeye dokununca yön puanı', Object.values(k13).every(Boolean), JSON.stringify(k13));
      const so = await p.evaluate(async () => { const W = z => new Promise(r => setTimeout(r, z)), r = {}; showTab('now'); const o0 = LS.get('ownTok', ''); LS.set('ownTok', ''); renderNow(); r.misafirde_var = !!document.querySelector('#nowbody .sorb'); S.uye = 1; renderNow(); r.uyede_yok = !document.querySelector('#nowbody .sorb'); S.uye = 0; LS.set('ownTok', o0 || 'sahipkodu'); renderNow();
        const b = document.querySelector('#nowbody .sorb'); r.dugme = !!b; if (b) b.click(); await W(350); r.pencere = ovOpen('sorsheet') && document.querySelectorAll('#sorl .sorc button').length === 5;
        r.kod = sorSyms("thyao'da durum ne, SASA nasil").join() === 'THYAO,SASA' && sorSyms('sasa bugün nasıl').length === 0;
        const i = document.getElementById('sorin'); i.value = 'THYAO nasıl görünüyor?'; document.querySelector('#sorsheet form').requestSubmit(); for (let k = 0; k < 40 && SOR.busy; k++) await W(150);
        r.cevap = /1<\/b> sinyal var patron/.test((document.querySelector('#sorl .sora') || {}).textContent || '') && !document.querySelector('#sorl .sora b'); r.kayit = LS.get('sorh', []).length === 1; r.kutu = document.getElementById('sorin').getBoundingClientRect().bottom <= innerHeight; return r; });
      so.istek = !!globalThis.__SOR && globalThis.__SOR.s[0] === 'THYAO' && globalThis.__SOR.m.length > 2 && !/lot|poz|sermaye/i.test(JSON.stringify(globalThis.__SOR));
      ok("Pusula'ya Sor (v15.31): herkeste (üyede yok), hisse kodunu tanır, cevap güvenli yazılır, pozisyon/para gönderilmez", Object.values(so).every(Boolean), JSON.stringify(so));
      await p.screenshot({ path: 'out/pusulaya-sor.png' }); const sg = await p.evaluate(async () => { goBack(); await new Promise(z => setTimeout(z, 400)); const k = !ovOpen('sorsheet'); sorTemiz(); return k; }); ok("Pusula'ya Sor: geri kapatır", sg);
      await p.evaluate(async () => { showTab('now'); renderNow(); await new Promise(z => setTimeout(z, 500)); document.querySelector('.sork1').scrollIntoView({ block: 'center' }); }); await p.waitForTimeout(900); await p.screenshot({ path: 'out/sor-kart.png' });
      const kz = await p.evaluate(async () => { const W = z => new Promise(r => setTimeout(r, z)), k = document.querySelector('.sork1'), r = {}; r.sig = k.scrollWidth <= innerWidth && k.getBoundingClientRect().right <= innerWidth; await W(5500); r.titremez = document.querySelector('.sork1') === k; document.querySelector('.sorbox').click(); await W(400); r.odak = document.activeElement && document.activeElement.id === 'sorin'; return r; });
      ok("Pusula'ya Sor kartı (v15.33): ekrana sığar, yenilemede yeniden çizilmez, kutuya dokununca yazı alanı açılır", Object.values(kz).every(Boolean), JSON.stringify(kz)); await p.screenshot({ path: 'out/sor-bos.png' }); await p.evaluate(async () => { document.activeElement.blur(); goBack(); await new Promise(z => setTimeout(z, 400)); });
      const sk = await p.evaluate(async () => { const W = z => new Promise(r => setTimeout(r, z)), r = {}; showTab('kat7'); await W(700); renderKat7(); const b = document.querySelector('#k7body .k7c .sorn'); r.dugme = !!b; r.gecmisYok = !/sorn/.test(sgCard({ sym: 'A', st: { k: 'g', t: '' }, r: 'Gün sonu %1' })) && /data-sk="Algı"/.test(sgCard({ sym: 'A', tag: 'Algı', st: { k: 'g', t: '' }, r: 'Şimdi 5' }));
        if (b) b.click(); await W(200); for (let k = 0; k < 40 && SOR.busy; k++) await W(150); r.pencere = ovOpen('sorsheet') && !ovOpen('xray'); r.kisa = /THYAO EMA Katman sinyali: Pusula ne diyor/.test(document.getElementById('sorl').textContent);
        await sorKeys(); const f = document.querySelector('#sorl form[data-k="gemini"]'); r.kutu = !!f && f.querySelector('input').type === 'password'; f.querySelector('input').value = 'deneme-anahtar-1234567890'; f.requestSubmit(); await W(500); r.kayit = /kaydedildi/.test(document.getElementById('sorl').textContent) && !document.getElementById('sorl').innerHTML.includes('deneme-anahtar') && !JSON.stringify(localStorage).includes('deneme-anahtar'); return r; });
      sk.istek = /olumsuz yanı/.test(globalThis.__SOR.q) && globalThis.__SOR.s[0] === 'THYAO'; sk.sahip = /own=/.test(globalThis.__SORK.u) && !globalThis.__SORK.u.includes('deneme-anahtar');
      ok("Pusula ne diyor? düğmesi + anahtar kutusu (v15.32): röntgen açılmaz, geçmiş günde yok, anahtar telefonda saklanmaz", Object.values(sk).every(Boolean), JSON.stringify(sk));
      await p.screenshot({ path: 'out/sor-anahtar.png' }); await p.evaluate(async () => { goBack(); await new Promise(z => setTimeout(z, 400)); sorTemiz(); showTab('kat7'); await new Promise(z => setTimeout(z, 600)); }); await p.screenshot({ path: 'out/ne-diyor.png' });
      const tk = await p.evaluate(() => { showTab('kesif'); const vis = getComputedStyle(document.getElementById('tick')).display !== 'none'; document.getElementById('tick').click(); const b = document.querySelector('#tksheet .tkl'); const r = { vis, sheet: !!b && /Dolar\/TL/.test(b.textContent) && /S&P 500 vadeli/.test(b.textContent) }; psClose('tksheet'); return r; });
      ok('Üst şerit başka sekmelerde görünüyor, dokununca etiketli tüm piyasa listesi açılıyor', tk.vis && tk.sheet, JSON.stringify(tk));
      { const dk = await p.evaluate(() => { showTab('derin'); return { tab: S.tab, cip: !document.querySelector('#t-bugun .grpbar button[data-t="derin"]') && ![...document.querySelectorAll('#t-bugun .grpbar button')].some(b => b.textContent.includes('Derinlik')) }; });   // v15.30 Derinlik kaldırıldı
        ok('Derinlik sekmesi kaldırıldı (eski bağlantı Bugün\'e gider)', dk.tab === 'bugun' && dk.cip, JSON.stringify(dk)); }
      { const bg = await p.evaluate(async () => { const W = ms => new Promise(r => setTimeout(r, ms)); grpOpen('sinyal'); await W(1200); renderBugun(); await W(150);   // v15.27 Bugün akışı
          const el = document.getElementById('t-bugun'), t = el.textContent, ilk = S.tab === 'bugun';
          const kart = el.querySelectorAll('.sgc').length; const cip = [...el.querySelectorAll('.bgf button')].map(b => b.textContent.trim());
          bgSetF('algi'); await W(100); const kd = el.querySelectorAll('.sgc').length; bgSetF('hepsi');
          showTab('aisec'); await W(150); const ikinci = [...document.querySelectorAll('#t-aisec .grpbar2 button')].map(b => b.textContent).join('|');
          return { ilk, kart: kart >= 4, kaynak: t.includes('Derinlik · sn') && t.includes('Algı') && t.includes('Fırsat A'), cip: !cip.some(c => c.startsWith('Derinlik')), suz: kd >= 1 && kd < kart, tekSatir: /EMA Katman · günün 2\. sinyali/.test(t), ozet: /Bugün\s*\d+ sinyal/.test(t), diger: ikinci === 'AI Seçtikleri|Özet' }; });
        await p.evaluate(() => { grpOpen('sinyal'); renderBugun(); document.getElementById('t-bugun').scrollTop = 0; }); await p.waitForTimeout(300); await p.screenshot({ path: path.join(OUT, 'sinyal-bugun.png') });
        ok('Sinyaller → Bugün: tüm kaynaklar tek listede, kaynak çipleri süzüyor, Diğer ikinci satır', Object.values(bg).every(Boolean), JSON.stringify(bg)); }
      { const k7 = await p.evaluate(async () => { const W = ms => new Promise(r => setTimeout(r, ms)); showTab('kat7'); await W(700); renderKat7(); const el = document.getElementById('k7body'), t = el.textContent;   // v15.22 Katmanlı EMA
          return { chip: !!document.querySelector('#t-kat7 .grpbar [data-gt="kat7"]'), card: el.querySelectorAll('.k7c').length === 2, tek: el.querySelector('.k7c .sgs').textContent === 'THYAO' && /2\/3 sistem/.test(el.querySelector('.k7c').textContent), kutu: el.querySelector('.k7c').querySelectorAll('.k7g>div').length === 3, hit: /1 hedef alındı, devam ediyor/.test(t), kilit: /kilitli/.test(t), done: /BUGÜN KAPANANLAR/.test(t) && el.querySelectorAll('.k7dl>div').length === 1, eski: !document.querySelector('#t-kat7 [data-gt="katman"]') }; });
        await p.evaluate(() => { window.__sg = sgNow; window.sgNow = s => ({ THYAO: 302.1, GARAN: 101.2 })[s] || null; renderKat7(); }); await p.waitForTimeout(150);
        await p.screenshot({ path: path.join(OUT, 'sinyal-katman.png') });
        await p.evaluate(() => { window.sgNow = window.__sg; });
        ok('EMA Katman: hisse başına tek kart, onaylayan sistemler, stop/giriş/hedef, kapananlar kısa liste', Object.values(k7).every(Boolean), JSON.stringify(k7)); }
      { const mk = await p.evaluate(async () => {   // v15.28 motor yolu: mum yükle → üç sistem → tek kart → karneye tek satır
          const f0 = k7Fetch, s0 = sigPost, kayit = [], r = {}; const srv = K7.srv; Object.assign(K7, { st: {}, B: {}, R: {}, kart: {}, done: [], err: '' });
          try {
            window.sigPost = x => kayit.push(x);
            window.k7Fetch = async (syms, tf, n) => { const sec = k7Sec(tf), son = Math.floor(Date.now() / 1000 / sec) * sec, out = {}; syms.forEach(s => { out[s] = { cs: Array.from({ length: n }, (_, i) => { const t = son - (n - 1 - i) * sec, q = 100 + Math.sin(t / 5000) * 2 + Math.sin(t / 700); return { time: t, open: q - .05, high: q + .2, low: q - .2, close: q + .05, volume: 1000 + i % 7 * 300 }; }) }; }); return out; };
            await k7Load(['GARAN', 'THYAO']); k7Run('GARAN', ['kt1', 'kt5', 'kts']); k7Run('THYAO', ['kt5', 'kts']);
            r.isledi = ['kt1|GARAN', 'kt5|GARAN', 'kts|GARAN', 'kts|THYAO'].every(k => K7.st[k] && Date.now() - K7.st[k].lt < 200e3) && !K7.err; r.eskiYok = !Object.keys(K7.B).some(k => /S$/.test(k));
            r.yeniden = (() => { const a = K7.R['GARAN|1']; k7Run('GARAN', ['kt1']); return K7.R['GARAN|1'] === a; })();
            K7.kart = {}; kayit.length = 0; const T = Date.now(), e = { k: 'giris', t: T, px: 100, stop: 99, j: 2, tgt: 103, risk: 1, pu: 19 }, st = K7.st['kt1|GARAN'];
            Object.assign(st, { inPos: true, entryPx: 100, stopPx: 99, stop0: 99, tgtJ: 2, et: T, layer: 1, hits: [] });
            k7Ev('kt1', 'GARAN', st, e, true); k7Ev('kt5', 'GARAN', K7.st['kt5|GARAN'], { ...e, px: 101 }, true); k7Ev('kt5', 'THYAO', K7.st['kt5|THYAO'], e, false);
            const C = k7KartOf(K7.kart.GARAN); r.tekKayit = kayit.length === 1 && kayit[0].src === 'kat3' && kayit[0].meta.sis === 'kt1'; r.gecYok = !K7.kart.THYAO; r.kart = C.sis.length === 2 && C.px === 100 && C.lay.length === 6;
            k7Ev('kt1', 'GARAN', st, { k: 'cikis', t: T + 6e4, px: 100, et: T, xpx: 102, pnl: 2, why: 'hedef', j: 2, n: 1, hits: [] }, true); r.kapandi = !K7.kart.GARAN && K7.done.length === 1 && K7.done[0].pnl === 2;
            const g0 = tgPost, tk = S.tgTok, tc = S.tgChat, g = []; window.tgPost = (a, b, x) => { g.push(x); return Promise.resolve({ ok: true }); }; S.tgTok = 'x'; S.tgChat = 'y'; K7.done = []; K7.kart = {}; kayit.length = 0;   // v15.29 grup
            const cik = { k: 'cikis', t: T + 6e4, px: 100, et: T, xpx: 98.5, pnl: -1.5, why: 'stop', j: -1, n: 0, hits: [] };
            try { k7Ev('kt1', 'GARAN', st, e, true); k7Ev('kt5', 'GARAN', st, e, true); k7Ev('kt1', 'GARAN', st, cik, true); k7Ev('kt1', 'GARAN', st, e, true); k7Ev('kt1', 'GARAN', st, cik, true); } finally { window.tgPost = g0; S.tgTok = tk; S.tgChat = tc; }
            r.grup = g.length === 2 && /AL/.test(g[0]) && /GARAN/.test(g[0]) && /ÇIKIŞ/.test(g[1]) && !/%/.test(g[1]) && kayit.map(x => x.meta.tg).join() === '1,0'; r.metin = g.join(' || ');
          } catch (x) { r.hata = false; r.msg = String(x && x.stack || x); } finally { window.k7Fetch = f0; window.sigPost = s0; Object.assign(K7, { st: {}, B: {}, R: {}, kart: {}, done: [], srv }); }
          return r; });
        ok('EMA Katman motoru: mumları işler, üç sistemden tek kart ve karneye tek satır, geç giriş kart açmaz', Object.values(mk).every(Boolean), JSON.stringify(mk)); }
      { const dy = await p.evaluate(async () => { const W = ms => new Promise(r => setTimeout(r, ms)); const r = {};   // v15.20 Duyurular
          LS.set('duySeen', 0); DUY.at = 0; DUY.neu = null; duyLoad(true); await W(600); showTab('now'); await W(50); duyBadge();
          r.dot = document.getElementById('dot-menu').classList.contains('on') && document.getElementById('dot-duy').classList.contains('on');
          r.home = /Yeni duyuru|yeni duyuru/.test(duyHome());
          showTab('duyuru'); await W(300); const el = document.getElementById('duybody');
          r.cards = el.querySelectorAll('.duyc').length >= 2; r.first = /Derinlik motoru|Deneme/.test(el.querySelector('.duyc.first h3').textContent);
          r.esc = /Deneme &lt;x&gt; duyurusu/.test(el.innerHTML) && !/<x>/.test(el.innerHTML.replace(/&lt;x&gt;/g, ''));
          r.tl = !!el.querySelector('.duytl .st.bitti') && !!el.querySelector('.duytl .st.simdi');
          r.nw = el.querySelectorAll('.duyh .nw').length >= 1; r.head = !!document.querySelector('#t-duyuru .sechd');
          r.seen = duyUnread().length === 0; showTab('now'); await W(50); r.dotOff = !document.getElementById('dot-menu').classList.contains('on') && duyHome() === '';
          return r; });
        ok('Duyurular: menüde nokta + ana sayfa satırı, kartlar, takvim, kaçış, açınca okundu', Object.values(dy).every(Boolean), JSON.stringify(dy)); }
      const lb = await p.evaluate(async () => { const tile = !!document.querySelector('#more [data-t="arge"]'); showTab('arge'); await new Promise(r => setTimeout(r, 900)); const el = document.getElementById('argebody');
        const m = { tile, ring: !!el.querySelector('svg.labring'), rows: el.querySelectorAll('.labmx tr').length, az: el.querySelectorAll('.labmx td.lz').length, esc: !/<x>/.test(el.innerHTML.replace(/&lt;x&gt;/g, '')) && /Fırsat B &lt;x&gt;/.test(el.innerHTML), okuma: el.querySelectorAll('.labpt').length, red: !!el.querySelector('.labmx td[style*="240,122,106"]'), head: !!document.querySelector('#t-arge .sechd') };
        ARG.view = 'rapor'; renderArge(); m.rapor = /başabaş altında/.test(el.textContent) && el.querySelectorAll('.labbt button').length === 3 && el.querySelectorAll('.labas span.ok').length === 1 && el.querySelectorAll('.labdf').length === 1;
        labKarar('bekle'); await new Promise(r => setTimeout(r, 500)); m.karar = /Bekletiliyor/.test(el.textContent); ARG.view = 'lab'; return m; });
      ok('Araştırma laboratuvarı: menüde, döngü halkası, sağlamlık tablosu (az/kırmızı, kaçışlı), okuma, haftalık rapor + karar düğmeleri + defter', lb.tile && lb.ring && lb.rows === 3 && lb.az >= 3 && lb.esc && lb.okuma === 1 && lb.red && lb.head && lb.rapor && lb.karar, JSON.stringify(lb));
      const kh = await p.evaluate(async () => { showTab('kesif'); await new Promise(r => setTimeout(r, 800)); renderKesif(); const el = document.getElementById('kesifbody');
        return { items: el.querySelectorAll('.kesi').length, quick: el.querySelectorAll('.kesq button').length, menu: !!document.querySelector('#t-kesif .grpbar [data-gt="kesif"]'), bar: getComputedStyle(document.querySelector('#tabs [data-g="piyasa"]')).display }; });
      ok('Keşfet: 3 hızlı liste + 16 hazır liste, Piyasa çip şeridinde ve alt çubukta var', kh.items === 16 && kh.quick === 3 && kh.menu && kh.bar !== 'none', JSON.stringify(kh));
      const ku = await p.evaluate(() => { kesOpen('up'); const el = document.getElementById('kesifbody'), r = [...el.querySelectorAll('.krow')].map(x => parseFloat(x.querySelector('.ksv i').innerText.replace(/[^0-9,−-]/g, '').replace(',', '.').replace('−', '-')));
        return { n: r.length, sorted: r.every((v, i) => !i || r[i - 1] >= v) }; });
      ok('Keşfet: Yükselenler listesi dolu ve büyükten küçüğe', ku.n > 5 && ku.sorted, JSON.stringify(ku));
      const ki = await p.evaluate(() => { S.mkt.USD = { c: 42, ch: 0 }; S.umap.ASELS.market_cap_basic = 100e9; kesOpen('is'); const el = document.getElementById('kesifbody'); return { txt: el.innerText, html: el.innerHTML, first: (el.querySelector('.krow .ksm b') || {}).innerText }; });
      ok('Keşfet: yeni iş listesi tutarı TL\'ye çevirip piyasa değerine oranlıyor, metin kaçışlı', ki.first === 'ASELS' && /5,30 milyar TL/.test(ki.txt) && /%5,3/.test(ki.txt) && /Tutar açıklanmamış/.test(ki.txt) && !/<b>x<\/b>/.test(ki.html), ki.txt.replace(/\s+/g, ' ').slice(0, 400));
      const kg = await p.evaluate(async () => { kesOpen('gc'); for (let i = 0; i < 40 && KCR.busy; i++) await new Promise(r => setTimeout(r, 250)); renderKesif(); const g = [...document.querySelectorAll('#kesifbody .krow .ksm b')].map(x => x.innerText); kesOpen('dc'); const d = [...document.querySelectorAll('#kesifbody .krow .ksm b')].map(x => x.innerText); return { g, d, done: KCR.d === todayStr() }; });
      ok('Keşfet: Golden Cross / Death Cross günlük mumlardan bulunuyor', kg.done && kg.g.join() === 'THYAO' && kg.d.join() === 'ASELS', JSON.stringify(kg));
      const kt = await p.evaluate(() => { kesOpen('tavan'); const a = document.getElementById('kesifbody').innerText; kesOpen('geri'); const g = document.getElementById('kesifbody').innerText; kesBack(); return { a: /PGSUS/.test(a), g: /KONTR/.test(g) && /3 bildirim/.test(g), back: !!document.querySelector('#kesifbody .kesq') }; });
      ok('Keşfet: dün tavan, geri alım listeleri ve geri dönüş', kt.a && kt.g && kt.back, JSON.stringify(kt));
      const kx = await p.evaluate(() => { kesOpen('up'); const r = document.querySelector('#kesifbody .krow'); r.click(); return document.getElementById('xray').classList.contains('on'); });
      ok('Keşfet: hisseye dokununca röntgen açılıyor', kx);
      const km = await p.evaluate(() => { document.documentElement.classList.add('uye'); return getComputedStyle(document.querySelector('#tabs [data-g="piyasa"]')).display; });
      ok('Keşfet: üyede alt çubukta görünüyor', km !== 'none', km);
      const th = await p.evaluate(() => { const h = document.documentElement, a = h.className, bg = getComputedStyle(document.body).backgroundColor; temaSet('cam'); const b = h.classList.contains('mx'); temaSet('matrix'); return { a, bg, b, c: h.classList.contains('mx') && h.classList.contains('cam'), inf: (xrayOpen('THYAO'), true) }; });
      await p.waitForTimeout(1500);
      const xi = await p.evaluate(() => { const t = document.getElementById('xr_body').textContent; xrayClose(); return /Piyasa ve işlem bilgileri/.test(t) && /Önceki gün kapanış/.test(t) && /İşlem hacmi/.test(t); });
      ok('Matrix görünümü varsayılan (siyah zemin), Cam/Matrix arası geçiş çalışıyor', /mx/.test(th.a) && th.bg === 'rgb(0, 0, 0)' && !th.b && th.c, JSON.stringify(th));
      ok('Röntgen: piyasa ve işlem bilgileri tablosu', xi);
      const v2 = await p.evaluate(() => { const D = (o, h, l, c, i) => ({ time: istD(Date.now() - (10 - i) * 864e5), open: o, high: h, low: l, close: c, volume: 1 });
        // düşüş trendi + yutan boğa
        const cs1 = [D(110, 111, 108, 109, 0), D(109, 110, 106, 107, 1), D(107, 108, 104, 105, 2), D(105, 106, 102, 103, 3), D(103, 104, 100, 101, 4), D(101, 102, 98, 99, 5), D(99, 100, 96, 97, 6), D(97.5, 98, 95, 95.5, 7), D(95, 99, 94.5, 98.5, 8)];
        const p1 = patOf(cs1, 1)[0];
        // yükseliş trendi + kayan yıldız
        const cs2 = [100, 102, 104, 106, 108, 110, 112, 114].map((c, i) => D(c - 1, c + 0.5, c - 1.5, c, i)); cs2.push(D(115, 119, 114.6, 115.4, 8));
        const p2 = patOf(cs2, 1)[0];
        const pv = pivotOf([{ time: '2026-01-01', open: 5, high: 6, low: 4, close: 5, volume: 1 }, { time: '2026-01-02', open: 10, high: 12, low: 9, close: 11, volume: 1 }]);
        KT.c = [['change', '>=', 0], ['vol', '>=', 5]]; KT.run = true; const items = tarItems(); const okT = items.length > 0 && items.every(r => { const o = S.umap[r.s]; return o.change >= 0 && o.voltl >= 5e6; });
        kesOpen('tar'); const tarUI = document.querySelectorAll('#kesifbody .ktr').length === 2 && /hisse bulundu/.test(document.getElementById('kesifbody').textContent);
        kesOpen('sa'); const sa = /EREGL/.test(document.getElementById('kesifbody').textContent) && /Bedelsiz/.test(document.getElementById('kesifbody').textContent);
        const o = S.umap.ASELS; o.earnings_release_next_date = Math.floor((Date.now() + 5 * 864e5) / 1000); kesOpen('earn'); const earn = document.querySelectorAll('#kesifbody .kgh').length >= 1;
        kesBack();
        return { p1: p1 && p1.ad, p2: p2 && p2.ad, pv: pv && [pv.P, pv.R1, pv.S1].map(x => Math.round(x * 100) / 100).join(), okT, tarUI, sa, earn }; });
      ok('Mum formasyonu: düşüşte yutan boğa, yükselişte kayan yıldız bulunuyor', v2.p1 === 'Yutan boğa' && v2.p2 === 'Kayan yıldız', JSON.stringify(v2));
      ok('Pivot hesabı doğru (P, Direnç 1, Destek 1)', v2.pv === '10.67,12.33,9.33', v2.pv);
      ok('Kendi tarayıcın: koşullara uyanları buluyor, ekranda koşul satırları var', v2.okT && v2.tarUI, JSON.stringify(v2));
      ok('Keşfet: sermaye artırımı listesi ve gün gün bilanço takvimi', v2.sa && v2.earn, JSON.stringify(v2));
      await p.evaluate(() => xrayOpen('THYAO')); await p.waitForTimeout(1800);
      const xt = await p.evaluate(() => { const t = document.getElementById('xr_body').textContent; xrayClose(); return { pv: /Destek ve direnç/.test(t) && /Direnç 1/.test(t) && /Fiyat şimdi/.test(t), pat: /Mum formasyonları/.test(t) }; });
      ok('Röntgen: pivot destek/direnç ve mum formasyonları bölümü', xt.pv && xt.pat, JSON.stringify(xt));
      const mk = await p.evaluate(() => { const real = Date.now, at = iso => { Date.now = () => Date.parse(iso); const r = mktSt(); Date.now = real; return r; };
        return { open: at('2026-10-20T12:00:00+03:00').k, eve: at('2026-10-20T18:35:00+03:00'), fri: at('2026-10-23T19:00:00+03:00').sub, pre: at('2026-10-21T09:30:00+03:00'), kap: at('2026-10-20T18:05:00+03:00').k,
          top: (renderPx(), document.getElementById('px').innerHTML) }; });
      ok('Piyasa durumu: seansta açık, akşam kapalı + açılışa kalan süre, Cuma akşamı Pazartesi, sabah seans öncesi, 18:00–18:10 kapanış seansı',
        mk.open === 'open' && mk.eve.k === 'cl' && mk.eve.sub === 'Açılışa 15 sa 25 dk' && mk.fri === "Pazartesi 10:00'da açılır" && mk.pre.k === 'pre' && mk.pre.sub === 'Açılışa 30 dk' && mk.kap === 'kap', JSON.stringify(mk).slice(0, 300));
      const vp = await p.evaluate(() => { const real = Date.now, keep = { v: S.viop, m: S.mkt }; S.viop = { c: 14803, ch: 2.72, dl: true }; S.mkt = Object.assign({}, S.mkt || {}, { XU030: { c: 14676.53, ch: 3.2 } });
        const at = iso => { Date.now = () => Date.parse(iso); const r = viopInfo(); Date.now = real; return r; };
        const a = at('2026-10-21T09:37:00+03:00'), o = at('2026-10-21T11:00:00+03:00'), w = at('2026-10-25T12:00:00+03:00');
        Date.now = () => Date.parse('2026-10-21T09:37:00+03:00'); let yonOld = null; try { const t = document.createElement('div'); t.innerHTML = nDial(); yonOld = /dünkü veri/.test(t.textContent); } catch (e) { yonOld = 'hata ' + e.message; } Date.now = real;
        S.viop = keep.v; S.mkt = keep.m; return { aOld: a.old, oOld: o.old, pr: o.pr != null ? +o.pr.toFixed(2) : null, w: w.wkend, yonOld }; });
      ok('VİOP: 09:45 öncesi dünkü veri sayılır, seansta değil, BIST 30\'a göre fark hesaplanır, ana sayfada "dünkü veri" yazar',
        vp.aOld === true && vp.oOld === false && vp.pr === 0.86 && vp.w === true && vp.yonOld === true, JSON.stringify(vp));
      const gt = await p.evaluate(() => { tgaGate({ url: 'https://t.me/bistpusulatr', title: 'BIST Pusula' }); const b = document.getElementById('tgabox'); const r = { t: b.textContent, n: b.querySelectorAll('button').length };
        tgaGate({ url: 'javascript:alert(1)', title: '<i>x</i>' }); r.bad = b.querySelectorAll('button').length; r.esc = !b.querySelector('i'); b.remove(); return r; });
      ok('Kanal kapısı: "Kanala katıl" ve "Katıldım, aç" düğmeleri; bozuk bağlantıda katıl düğmesi yok, başlık kaçışlı', /Kanala katıl, Pusula açılsın/.test(gt.t) && gt.n === 2 && gt.bad === 1 && gt.esc, JSON.stringify(gt).slice(0, 200));
      const al = await p.evaluate(async () => { S.botAlive = true; ALS.at = 0; ALS.seen = null; alSrvLoad(); await new Promise(r => setTimeout(r, 1200)); showTab('algi'); await new Promise(r => setTimeout(r, 300));
        const t = document.getElementById('t-algi').textContent; return { n: (ALS.list || []).length, jants: /JANTS/.test(t), sahol: /SAHOL/.test(t), tg: /📨/.test(t), srv: !!document.querySelector('#t-algi .sgc'), toast: (typeof stCur !== 'undefined' && stCur && stCur.sym) || (STQ[0] && STQ[0].sym) || '',
          dots: (() => { const tr = [...document.querySelectorAll('#t-algi .sgc')]; const j = tr.find(x => /JANTS/.test(x.textContent)), s2 = tr.find(x => /SAHOL/.test(x.textContent)); return !!(j && j.querySelector('.ald.ok') && s2 && s2.querySelector('.ald.gr')); })(),
          e20: alE20At(Array.from({ length: 40 }, (_, i) => ({ time: 1e6 + i * 900, close: 100 })), (1e6 + 40 * 900) * 1000, 97) > 2 }; });
      ok('Algı tek kaynak: ana sunucunun ateşlemeleri listede (Telegram işaretiyle), yeni olan üstten kart olarak çıkıyor', al.n === 2 && al.jants && al.sahol && al.tg && al.srv && al.toast === 'JANTS', JSON.stringify(al));
      ok('Algı listesinde iyi/kötü grup noktası (yeşil geri çekilme, gri kovalayan) ve EMA 20 uzaklığı', al.dots && al.e20, JSON.stringify({ dots: al.dots, e20: al.e20 }));
      await p.evaluate(() => { S.botAlive = false; });
      const wo = await p.evaluate(async () => { LS.set('wmode', 'oto'); showTab('watch'); wotoLoad(true); await new Promise(r => setTimeout(r, 1200)); renderWatch();
        const t = document.getElementById('woto').textContent; const r = { jants: /JANTS/.test(t), asels: /ASELS/.test(t), stop: /Stop oldu/.test(t), fa: /Fırsat A/.test(t), hid: document.getElementById('watch').style.display === 'none' };
        document.querySelector('#woto .wst[data-ws=JANTS]').click(); r.add = W().includes('JANTS'); r.toast = /listene eklendi/.test((document.getElementById('wtoast') || {}).textContent || '');
        document.querySelector('#wtoast button').click(); r.undo = !W().includes('JANTS');
        document.querySelector('#woto .wx').click(); r.hide = !/JANTS/.test(document.querySelector('#woto table').textContent) && /bugün gizli/.test(document.getElementById('woto').textContent); wotoShow();
        document.querySelector('#wseg [data-w=ben]').click(); r.ben = document.getElementById('watch').style.display === '' && document.getElementById('woto').style.display === 'none';
        const inp = document.getElementById('wadd'); inp.value = 'ase'; inp.dispatchEvent(new Event('input')); const sg = document.querySelector('#waddsug .wsug'); r.sug = !!sg && sg.dataset.s === 'ASELS';
        const had = W().includes('ASELS'); if (had) wRm('ASELS', true); inp.value = 'ase'; inp.dispatchEvent(new Event('input')); document.querySelector('#waddsug .wsug').click(); r.sugAdd = W().includes('ASELS');
        renderWatch(); const x = [...document.querySelectorAll('#watch .wx')].find(b => /ASELS/.test(b.closest('tr').textContent)); x.click(); r.rmX = !W().includes('ASELS'); if (had) wAdd('ASELS', true);
        const kr = document.createElement('div'); kr.innerHTML = kesRow({ s: 'SASA', sub: '' }); document.body.appendChild(kr); kr.querySelector('.wst').click(); r.kesStar = W().includes('SASA'); wRm('SASA', true); kr.remove(); return r; });
      await p.evaluate(async () => { LS.set('wmode', 'oto'); wotoLoad(true); await new Promise(r => setTimeout(r, 800)); renderWatch(); });
      await p.screenshot({ path: require('path').join(OUT, 'izleme-oto.png') });
      await p.evaluate(() => { LS.set('wmode', 'ben'); renderWatch(); const i = document.getElementById('wadd'); i.value = 'ak'; i.dispatchEvent(new Event('input')); wToast('⭐ AKBNK listene eklendi', () => {}); });
      await p.screenshot({ path: require('path').join(OUT, 'izleme-ben.png') });
      await p.evaluate(() => { document.getElementById('wadd').value = ''; waddSug(); });
      ok('İzleme: Otomatik liste (⭐ ekle, Geri al, 👁 gizle) + Benim listem (yazarak ekle, ✕ çıkar) + Keşfet ☆', Object.values(wo).every(Boolean), JSON.stringify(wo));
      const ar = await p.evaluate(async () => { const old = S.botAlive; S.botAlive = true; ALR.at = 0; ALR.v = null; alRowsLoad(); await new Promise(r => setTimeout(r, 800));
        showTab('algi'); renderAlgi(); const srv = !!alRowsSrv(), t = document.getElementById('t-algi').textContent;
        const chips = () => [...document.querySelectorAll('#t-algi .sgrad button')].map(c => c.textContent).join('|');
        const L1 = chips(); const res = { srv, src: /Ana sunucudan/.test(t), cards: /SRVAL/.test(L1) && /SRVHZ/.test(L1), srvAl: !/AL sinyali/.test(L1) };
        const oldRows = S.algi.rows; ALR.v = null; S.algi.rows = [{ s: 'LOCAL', sc: 80, stage: 'ates', g: 0, f: { fa: 3, rv: 2, fc: 0.8 }, o: { voltl: 5e7 } }]; renderAlgi();
        const L2 = chips(); res.local = /LOCAL/.test(L2) && !/AL sinyali/.test(L2) && !/Ana sunucudan/.test(document.getElementById('t-algi').textContent);
        S.algi.rows = oldRows; S.botAlive = old; renderAlgi(); const mv = document.getElementById('mvertxt'); res.menu = !!mv && /v\d/.test(mv.textContent) && !!document.querySelector('#more .mver button'); return res; });
      const dy = await p.evaluate(async () => { const old = S.botAlive; S.botAlive = true; showTab('algi'); const pd = alPrevDay(); alDay(pd); await new Promise(r => setTimeout(r, 900)); renderAlgi();
        const t = document.getElementById('t-algi').textContent; const r = { list: /DUNAL/.test(t) && /DUNST/.test(t), gs: /Gün sonu/.test(t), cnt: /1 hedef/.test(t) && /1 stop/.test(t), btn: !!document.querySelector('#t-algi .sgdays button.on') };
        await new Promise(r2 => setTimeout(r2, 50)); window.__shot = 1;
        alDay(''); renderAlgi(); r.back = /Bugün (\d+ sinyal|henüz)/.test(document.getElementById('t-algi').textContent) && !/O GÜN GELEN/.test(document.getElementById('t-algi').textContent); S.botAlive = old; return r; });
      await p.evaluate(async () => { const old = S.botAlive; S.botAlive = true; showTab('algi'); alDay(alPrevDay()); await new Promise(r => setTimeout(r, 600)); renderAlgi(); document.querySelectorAll('.sigtoast,#sigtoast,#wtoast').forEach(e => e.remove()); window.__uyeOld = document.documentElement.className; document.documentElement.classList.remove('uye'); document.querySelectorAll('.tab').forEach(e => e.classList.toggle('on', e.id === 't-algi')); const a = document.querySelector('#t-algi .sgdays'); if (a) a.scrollIntoView(); });
      await p.screenshot({ path: require('path').join(OUT, 'algi-gun.png') });
      await p.evaluate(() => { document.documentElement.className = window.__uyeOld; alDay(''); });
      ok('Algı gün seçici: önceki günün ateşlemeleri sunucudan, gün sonu ve sayılarla; Bugün\'e dönüş', Object.values(dy).every(Boolean), JSON.stringify(dy));
      const ys = await p.evaluate(async () => { const old = S.botAlive; S.botAlive = true; showTab('algi'); alDay(''); ALS.at = 0; alSrvLoad(); await new Promise(r => setTimeout(r, 900)); renderAlgi();
        const c = [...document.querySelectorAll('#t-algi .ysc')].map(x => x.textContent); const t = document.getElementById('t-algi').textContent;
        const r = { head: /YILDIZLI SİNYALLER/.test(t), n: c.length === 2, jants: c.some(x => /JANTS/.test(x) && /17\/21/.test(x)), late: c.some(x => /TUPRS/.test(x) && /171,9/.test(x) && /172,4/.test(x)), my: !!document.getElementById('my_band') };
        document.querySelectorAll('.sigtoast,#sigtoast,#wtoast').forEach(e => e.remove()); window.__ycls = document.documentElement.className; document.documentElement.classList.remove('uye'); showTab('algi'); renderAlgi(); const box = document.querySelector('#t-algi .ysh'); if (box) box.scrollIntoView(); S.botAlive = old; return r; });
      await p.screenshot({ path: require('path').join(OUT, 'algi-yildiz.png') });
      await p.evaluate(() => { document.documentElement.className = window.__ycls; });
      ok('Algı ⭐ yıldızlı sinyaller ayrı kartlarda (Algı saati/fiyatı + giriş saati/fiyatı + şart; sonradan gelen giriş de) + kişisel ayar', Object.values(ys).every(Boolean), JSON.stringify(ys));
      { const ks = await p.evaluate(async () => { showTab('algi'); renderAlgi(); await new Promise(r => setTimeout(r, 400)); const d = document.querySelector('#t-algi details[data-k="mystar"]'); if (!d) return { panel: false };
          d.open = true; const inp = document.getElementById('my_band'); inp.value = '0,9'; renderAlgi(); const d2 = document.querySelector('#t-algi details[data-k="mystar"]');
          const r = { panel: true, acik: !!(d2 && d2.open), deger: (document.getElementById('my_band') || {}).value === '0,9' };
          const i2 = document.getElementById('my_band'); i2.blur(); d2.open = false; showTab('now'); return r; });
        ok('Algı: yıldız ayar kutusu yenilemede kapanmıyor, yazarken ekran yenilenmiyor', ks && Object.values(ks).every(Boolean), JSON.stringify(ks)); }
      ok('Algı radarı tek kaynak: sunucu listesi herkeste aynı; telefonun kendi hesabı AL sinyali demez; Menü\'de sürüm + güncelleme düğmesi', Object.values(ar).every(Boolean), JSON.stringify(ar));
      await p.evaluate(() => selectSym('THYAO', 'bist')); await p.waitForTimeout(2500);
      const cn = await p.evaluate(() => { const el = document.getElementById('cnote'), t = el ? el.textContent : ''; const w = S.wsig.THYAO;
        return { card: !!el.querySelector('.cnc'), grade: (el.querySelector('.cng') || {}).textContent, wg: w && !w.err ? (w.side === 'AL' ? w.grade : 'C') : 'err', txt: /Destek/.test(t) && /Direnç/.test(t) && !!el.querySelector('.cnq'),
          leg: /Açılış/.test(document.getElementById('legend').textContent) && !/\bNot\b/.test(document.getElementById('legend').textContent), t: t.slice(0, 160) }; });
      await p.screenshot({ path: require('path').join(OUT, 'grafik-not.png') });
      const asc = await p.evaluate(async () => { chart.priceScale('right').applyOptions({ autoScale: false }); selectSym('ASELS', 'bist'); await new Promise(r => setTimeout(r, 2000)); return chart.priceScale('right').options().autoScale; });
      ok('Grafik: hisse değişince fiyat ölçeği yeniden otomatik', asc === true, String(asc));
      ok('Grafik not kartı: açılan hissenin notu Fırsat hesabıyla aynı, düz Türkçe özet + Destek/Direnç, grafik satırı Türkçe',
        cn.card && cn.txt && cn.grade === cn.wg && cn.leg, JSON.stringify(cn));
      await p.evaluate(() => showTab('kesif'));
      await p.screenshot({ path: require('path').join(OUT, 'kesif.png') });
      ok('Keşfet/aralık sayfasında hata yok', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }
    // v11.9 misafirde Ayarlar gizli
    { const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = []; p.on('pageerror', e => errs.push(e.message));
      await install(p, { proxy: true }); await p.addInitScript(() => { localStorage.setItem('tvproxy', JSON.stringify('wss://x.test/k')); localStorage.setItem('ownClaimed', '1'); });
      await p.goto(FILE, { waitUntil: 'domcontentloaded', timeout: 20000 }); await p.waitForTimeout(3000);
      const g = await p.evaluate(() => { showTab('set'); const mt = document.querySelector('#more [data-t="set"]'); return { tab: S.tab, cls: document.documentElement.classList.contains('noset'), menu: mt ? getComputedStyle(mt).display : 'yok' }; });
      ok('Misafirde Ayarlar gizli ve açılmıyor', g.tab === 'now' && g.cls && g.menu === 'none', JSON.stringify(g));
      ok('misafir sayfasında hata yok', !errs.length, errs.slice(0, 2).join(' | ')); await p.close(); }
  } catch (e) { ok('test çalıştırma', false, e.message); }
  await b.close();
  const f = results.filter(r => !r.ok);
  fs.writeFileSync(path.join(OUT, 'ui_sonuc.json'), JSON.stringify(results, null, 1));
  console.log('\nUI: ' + (results.length - f.length) + '/' + results.length + ' geçti');
  process.exit(f.length ? 1 : 0);
})();
