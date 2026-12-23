// Sahte piyasa/sunucu verisi: TradingView tarayıcı yanıtı, /kap, /sigstats, /errlog, /hello
const SY = ['THYAO','ASELS','KONTR','SASA','EREGL','TUPRS','BIMAS','KCHOL','GARAN','PGSUS','AKBNK','YKBNK','SISE','FROTO','TOASO','HEKTS','ALARK','ENKAI','PETKM','TCELL','ASTOR','MGROS','ULKER','DOAS','OYAKC','CIMSA','EKGYO','ISCTR','KOZAL','SAHOL','VESTL','ARCLK','TAVHL','GUBRF','ODAS','SMRTG','CANTE','KRDMD','TTKOM','AEFES'];
const SEC = ['Ulaştırma','Elektronik Teknoloji','Enerji','Kimya','Metal','Finans','Perakende','Holding'];
let seed = 7; const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
function val(c, sym, i) {
  const L = c.toLowerCase(); const px = 20 + ((i * 37) % 300);
  if (L === 'name') return sym; if (L === 'description') return sym + ' A.Ş.'; if (L === 'type') return 'stock'; if (L === 'subtype') return 'common';
  if (L.includes('sector')) return SEC[i % SEC.length]; if (L.includes('industry')) return 'Sanayi'; if (L === 'logoid') return null; if (L.includes('currency')) return 'TRY'; if (L === 'exchange') return 'BIST';
  if (L.startsWith('close') || L.startsWith('open') || L.startsWith('vwap') || L.startsWith('ema') || L.startsWith('sma') || L.startsWith('bb.') || L.startsWith('high') || L.startsWith('low') || L.startsWith('price_52') || L.includes('pivot') || L === 'ask' || L === 'bid' || L.includes('limit')) {
    let m = 1; if (L.startsWith('high')) m = 1.02; if (L.startsWith('low')) m = .98; if (L.includes('upper')) m = L.includes('upperlimit') ? 1.1 : 1.015; if (L.includes('lower')) m = L.includes('lowerlimit') ? .9 : .985;
    if (L.includes('ema200')) m = .9; if (L.includes('ema50')) m = .96; if (L.includes('ema20')) m = .985; if (L.includes('high_52')) m = 1.05; if (L.includes('low_52')) m = .6; if (L === 'ask') m = 1.001; if (L === 'bid') m = .999;
    return +(px * m * (1 + (rnd() - .5) * .01)).toFixed(2);
  }
  if (L.startsWith('change')) return +((rnd() - .4) * 7).toFixed(2); if (L.startsWith('volume')) return Math.round(1e6 + rnd() * 6e7); if (L.includes('relative_volume')) return +(0.5 + rnd() * 3).toFixed(2);
  if (L.startsWith('rsi')) return 35 + rnd() * 40; if (L.startsWith('adx')) return 12 + rnd() * 30; if (L.startsWith('atr')) return px * (.01 + rnd() * .03); if (L.startsWith('macd')) return (rnd() - .4) * 2; if (L.startsWith('stoch')) return rnd() * 100; if (L.startsWith('perf')) return (rnd() - .4) * 12;
  if (L.includes('market_cap')) return Math.round((50 - i) * 5e9); if (L.includes('earnings')) return null; return +(rnd() * 10).toFixed(2);
}
const now = Date.now();
const KAP = { ok: true, list: [
  { idx: 1670001, t: now - 36e5, syms: 'ASELS', title: 'ASELSAN', subj: 'Yeni İş İlişkisi', summ: 'Yurt dışı müşteri ile sözleşme', tip: 'is', ad: 'Yeni iş/sözleşme', yon: 1, onem: 3, olcum: { pre: .4, r15: 1.2, r60: 2.1, rc: 2.8, mfe: 3.4, o10: 1 } },
  { idx: 1670002, t: now - 72e5, syms: 'SASA', title: 'SASA', subj: 'Pay Geri Alım', summ: 'Geri alım', tip: 'geri', ad: 'Geri alım', yon: 1, onem: 2, olcum: null },
  { idx: 1670003, t: now - 6e5, syms: 'KONTR', title: 'KONTR', subj: 'Test <img src=x onerror="window.__XSS=1">', summ: '<b>kalın</b>', tip: 'is', ad: 'Yeni iş', yon: 1, onem: 3, olcum: null }] };
const day = k => new Date(now - k * 864e5).toISOString().slice(0, 10);
const SIG = { ok: true, at: now, gun: 3, bekleyen: 0, last: day(0),
  src: { 'firsat-A': { n: 5, h: 2, s: 3 }, 'firsat-B': { n: 8, h: 5, s: 2 }, algi: { n: 4, h: 3, s: 1 }, radar: { n: 9, h: 4, s: 5 }, 'kap-geri': { n: 20, h: 9, s: 8 } },
  days: [0, 1, 2].map(k => ({ d: day(k), src: { 'firsat-B': { n: 3, h: 2, s: 1 }, radar: { n: 3, h: 1, s: 2 } } })),
  list: [{ t: now - 3e6, src: 'algi', sym: 'KCHOL', o10: 1, mfe: 1.4, rc: .8 }] };
function install(page, opt = {}) {
  const hits = { errlog: [], all: 0, urls: [] };
  return page.route(/^https?:\/\//, async r => {
    const u = r.request().url(); hits.all++; hits.urls.push(u);
    if (opt.nolib && /unpkg|cdnjs|jsdelivr/.test(u)) return r.abort();
    if (/unpkg\.com\/lightweight-charts/.test(u)) return r.fulfill({ path: require('path').join(__dirname,'node_modules','lightweight-charts','dist','lightweight-charts.standalone.production.js'), contentType: 'application/javascript' });
    if (/cdnjs\.cloudflare\.com\/ajax\/libs\/d3/.test(u)) return r.fulfill({ path: require('path').join(__dirname,'node_modules','d3','dist','d3.min.js'), contentType: 'application/javascript' });
    if (!/x\.test|scanner\.tradingview\.com/.test(u)) return r.abort();
    if (opt.fail) return r.fulfill({ status: 500, body: 'err' });
    if (u.includes('/errlog')) { try { hits.errlog.push(...(JSON.parse(r.request().postData() || '{}').items || [])); } catch (e) {} return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' }); }
    if (u.includes('/owner-check')) { const own = /[?&]own=sahipkodu/.test(u); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, claimed: true, owner: own }) }); }
    if (u.includes('/hello')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, blocked: false, wait: false, bot: !!opt.bot }) });
    if (u.includes('/pair-create')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, code: 'ABCDE-FGH23', exp: Date.now() + 9e5 }) });
    if (/\/sor-key(\?|$)/.test(u)) { const m = r.request().method(); if (m === 'POST') globalThis.__SORK = { u, b: JSON.parse(r.request().postData() || '{}') }; return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, gemini: !!globalThis.__SORK, groq: false }) }); }
    if (/\/sor(\?|$)/.test(u)) { let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {} globalThis.__SOR = b;
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, ad: 'Gemini', cut: 0, at: Date.now(), txt: 'THYAO için bugün <b>1</b> sinyal var patron.\n- 10:42 Algı sinyali hâlâ açık.\n- Haber yok.' }) }); }
    if (u.includes('/aiyorum')) { let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {} globalThis.__AI_REQ = b;
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify(b.f && b.f.px > 0 ? { ok: true, txt: b.s + ' yükseliş düzeninde, fiyat günün ortalamasının üstünde. Direnç aşılırsa hareket hızlanabilir.', at: Date.now() } : { ok: false, err: 'yorum için yeterli veri yok' }) }); }
    if (u.includes('/lab-karar')) { let b = {}; try { b = JSON.parse(r.request().postData() || '{}'); } catch (e) {} globalThis.__LAB_KARAR = b; return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, karar: b.karar }) }); }
    if (/\/kat7(\?|$)/.test(u.split('#')[0])) { const now = Date.now(); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: now - 5000, d: new Date(now + 3 * 3600e3).toISOString().slice(0, 10), scan: { n1: 30, n5: 480, c5: 6 },
      kart: [{ src: 'kt5', sym: 'THYAO', t: now - 600e3, px: 300, stop: 297.6, stop0: 297.6, tgt: 306.9, tgtTf: '30 dk', j: 4, layer: 1, hit: 0, hits: [], lp: 301.2, d: new Date(now + 3 * 3600e3).toISOString().slice(0, 10), pu: 20, rec: 'kat3', sis: ['kt5', 'kts'], lay: [1, 1, 1, -1, -1, -1] },
        { src: 'kt1', sym: 'GARAN', t: now - 1800e3, px: 100, stop: 100.4, stop0: 99, tgt: 103.9, tgtTf: '20 dk', j: 3, layer: 2, hit: 1, hits: [{ t: now - 600e3, px: 101.5, tf: '15 dk' }], lp: 101.2, d: new Date(now + 3 * 3600e3).toISOString().slice(0, 10), pu: 19, rec: 'kat3', sis: ['kt1'], lay: [1, 1, 1, 1, -1, 0] }],
      pos: [{ src: 'kt1', sym: 'GARAN', t: now - 1800e3, px: 100, stop: 100.4, stop0: 99, tgt: 103.9, tgtTf: '20 dk', j: 3, layer: 2, hit: 1, hits: [{ t: now - 600e3, px: 101.5, tf: '15 dk' }], lp: 101.2, tg: 1 }],
      done: [{ src: 'kt5', sym: 'ASELS', t: now - 7200e3, px: 50, xt: now - 3600e3, xpx: 49.6, pnl: -0.8, why: 'stop', hit: 0, tgtTf: '15 dk', tg: 0 }] }) }); }
    if (/\/derin-karne(\?|$)/.test(u.split('#')[0])) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: Date.now(), bas: '2026-12-01', n: 12, dp: 7, gr: { alici: { n: 4, h: 2, s: 1, g: 1, b: 0, k: 4, isa: 50, ort: 1.4 }, denge: { n: 2, h: 0, s: 2, g: 0, b: 0, k: 2, isa: 0, ort: -1 }, satici: { n: 1, h: 0, s: 0, g: 0, b: 1, k: 0, isa: null, ort: null }, yok: { n: 5, h: 1, s: 3, g: 1, b: 0, k: 5, isa: 20, ort: 0.1 } }, duvar: { duvar: { n: 3, h: 0, s: 2, g: 1, b: 0, k: 3, isa: 0, ort: -0.5 }, duvarsiz: { n: 4, h: 2, s: 1, g: 0, b: 1, k: 3, isa: 67, ort: 1.67 } }, gun: [] }) });   // v15.24
    if (/\/duyuru(\?|$)/.test(u.split('#')[0])) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, list: [{ id: 'test-1', t: Date.UTC(2026, 10, 20), tag: 'Bilgi', ic: '📣', baslik: 'Deneme <x> duyurusu', ozet: 'Kısa **özet**', bloklar: [{ p: 'Gövde' }] }] }) });   // v15.20
    if (/\/lab(\?|$)/.test(u.split('#')[0])) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: Date.now(), weeks: ['2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09'],   // v15.4
      rows: [{ k: 'algi', ad: 'Algı', w: [{ n: 371, r: -0.16 }, { n: 504, r: 0.11 }, null, { n: 517, r: 0.19 }, { n: 4, r: 1 }], up: { n: 900, r: 0.04 }, dn: { n: 800, r: -0.08 } },
        { k: 'firsat-B', ad: 'Fırsat B <x>', w: [{ n: 88, r: -0.55 }, { n: 50, r: -0.24 }, { n: 27, r: -0.18 }, { n: 76, r: -0.06 }, { n: 156, r: -0.06 }], up: null, dn: { n: 161, r: -0.3 } }],
      okuma: ['**Fırsat B** ölçülen 5 haftanın hepsinde eksi.'],
      rapor: { at: Date.now() - 864e5, hafta: '9 Kasım haftası', baslik: 'Telegram\'a giden Algı başabaş altında', maddeler: ['Algı işlem başı −%0,09', 'En iyi **Geri alım** +%0,29'], elenen: 7,
        oneri: { id: 'o46', baslik: 'AI Seçtikleri\'ni borsa yönüne göre ayrı ölç', txt: 'Kural değişmez.', asama: 1 } },
      defter: [{ v: 'v14.47', t: '10 Kas', ne: 'Fırsat B Telegram\'dan kalktı', sonra: 'Karnede hâlâ eksi (−%0,06)' }] }) });
    if (u.includes('/aisec-set')) { globalThis.__AISEC_SET = (globalThis.__AISEC_SET || 0) + 1; return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, n: 2, yeni: 0, ai: 0 }) }); }
    if (u.includes('/gece')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, g: { d: '2026-10-30', st: 'alindi', list: [{ s: 'ZZGEC', c: 10, ch: 1, p0: 10.1 }, { s: 'ZZGE2', c: 20, ch: 0.5, p0: 19.9 }], hist: [{ d: '2026-10-28', s: '2026-10-29', ort: 0.6, n: 8, w: 5 }] } }) });   // v14.23
    if (u.includes('/haber')) { const now = Date.now();   // v14.19 Haber Merkezi
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: now, st: { at: now, err: { aa: 'HTTP 403' } }, list: [
        { id: 'ppk:1', t: now - 600e3, src: 'ppk', ad: 'TCMB · faiz kararı', title: 'Faiz Oranlarına İlişkin Basın Duyurusu', txt: '', syms: '', yon: 0, onem: 3, url: 'https://www.tcmb.gov.tr/x' },
        { id: 'kap:5', t: now - 1200e3, src: 'kap', ad: 'KAP', title: 'Yeni İş İlişkisi', txt: 'Sözleşme imzalandı <b>', syms: 'ZZHAB', yon: 1, onem: 3, url: 'https://www.kap.org.tr/tr/Bildirim/5' },
        { id: 'bist:6', t: now - 90000e3, src: 'bist', ad: 'Borsa İstanbul', title: 'Borsa duyurusu', txt: '', syms: 'ZZOLD', yon: 0, onem: 2, url: '' }] }) }); }
    if (u.includes('/aisec')) { const now = Date.now(), d = new Date(now + 3 * 3600e3).toISOString().slice(0, 10);
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, d, at: now - 120e3, next: now + 480e3,
        list: [{ s: 'ASELS', sc: 4, k: ['mom', 'hac'], px: 100, t: now - 3600e3, now: 102, p: 2, note: 'Momentum taraması seçti ve hisse bugün +4% yükselirken hacim normalin 2 katı.', ai: 1 },
          { s: 'THYAO', sc: 2, k: ['algt'], px: 300, t: now - 600e3, now: 301, p: 0.33, note: 'Algı radarı güçlü ateşledi.' }],
        out: [{ s: 'SASA', px: 5, t: now - 7200e3, at: now - 1800e3, why: 'stop', p: -1.2 }] }) }); }
    if (u.includes('/endeks')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: 1, x100: [], x30: [] }) });
    if (u.includes('/tedbir')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, map: {} }) });
    if (u.includes('/yorum')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, list: [{ t: Date.now() - 600000, slot: 'acilis', txt: 'Endeks **yatay** başladı.\n• Bankalar güçlü\n• <img src=x onerror=window.__XSS=1> deneme' }, { t: Date.now() - 86400000, slot: 'kapanis', txt: 'Dünkü yorum.' }] }) });
    if (u.includes('/paper')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, cfg: { amt: 20000, cap: 100000, max: 5, srcs: ['algi', 'momentum'], algiG: false, slip: 0.1, start: '2026-09-29' }, tot: { n: 3, w: 2, l: 1, z: 0, kar: 2, pl: 140, pct: 0.14, dd: -220, gun: 2, iyi: 1 }, days: [{ d: '2026-10-02', n: 2, w: 2, l: 0, z: 0, pl: 360 }, { d: '2026-10-01', n: 1, w: 0, l: 1, z: 0, pl: -220 }], trades: [{ d: '2026-10-02', t: 1790928401388, src: 'algi', sym: 'THYAO', px: 287.75, lot: 69, res: 'hedef', pct: 0.9, pl: 179 }], open: [{ t: Date.now(), src: 'momentum', sym: 'ASELS', px: 100, lot: 200, K: 1.5 }], pend: 0, bySrc: { algi: { n: 2, w: 2, l: 0, z: 0, pl: 360 }, radar: { n: 4, w: 1, l: 3, z: 0, pl: -500 } }, bots: [{ k: 'guclu', ad: 'Algı\'da yalnız güçlüler', not: 'x', n: 2, w: 2, l: 0, pl: 360, hafta: 360, bugun: 0, gun: 1, iyi: 1, eksik: 0 }, { k: 'mevcut', ad: 'Mevcut kurallar', not: 'y', n: 3, w: 2, l: 1, pl: 140, hafta: 140, bugun: 0, gun: 2, iyi: 1, eksik: 0 }, { k: 'geri', ad: 'Geri çekilmede gir', not: 'z', n: 0, w: 0, l: 0, pl: 0, hafta: 0, bugun: 0, gun: 0, iyi: 0, eksik: 3 }] }) });
    // v13.0: günlük mumlar (Golden Cross: THYAO, Death Cross: ASELS, diğerleri düzgün yükseliş) ve Keşfet sunucu listeleri
    if (/\/bars\?/.test(u) && /[?&]tf=1D/.test(u)) {
      const syms = decodeURIComponent(/[?&]s=([^&]+)/.exec(u)[1]).split(','), data = {}, t0 = Math.floor(Date.now() / 1000) - 299 * 86400;
      syms.forEach(x => { const k = x.includes(':') ? x : 'BIST:' + x, nm = k.split(':')[1];
        data[k] = { bars: Array.from({ length: 300 }, (_, i) => { let c = nm === 'THYAO' ? (i < 250 ? 150 - 50 * i / 250 : 100 + 60 * (i - 250) / 49) : nm === 'ASELS' ? (i < 250 ? 100 + 50 * i / 250 : 150 - 60 * (i - 250) / 49) : 50 + i * 0.2;
          if (nm === 'XU100') c = 9000 + i * 6; return [t0 + i * 86400, c, c * 1.01, c * 0.99, c, 1e6 + i * 1000]; }) }; });
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, data }) });
    }
    // v13.9: gün içi mumlar (grafik not kartı) — yumuşak yükseliş + dalga, 15 dk
    if (/\/bars\?/.test(u)) {
      const syms = decodeURIComponent(/[?&]s=([^&]+)/.exec(u)[1]).split(','), data = {}, t0 = Math.floor(Date.now() / 1000) - 199 * 900;
      syms.forEach(x => { const k = x.includes(':') ? x : 'BIST:' + x;
        data[k] = { bars: Array.from({ length: 200 }, (_, i) => { const c = 100 + i * 0.08 + Math.sin(i / 6) * 0.9, o = c - Math.cos(i / 6) * 0.2; return [t0 + i * 900, o, Math.max(o, c) * 1.003, Math.min(o, c) * 0.997, c, 1e5 + (i % 7) * 2e4]; }) }; });
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, data }) });
    }
    if (u.includes('/kesif')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: Date.now(),
      is: [{ idx: 1, t: Date.now() - 864e5, sym: 'ASELS', sum: 'Yurt dışı sözleşme <b>x</b>', amt: 125e6, cur: 'USD' }, { idx: 2, t: Date.now() - 2 * 864e5, sym: 'ASELS', sum: 'İkinci sözleşme', amt: 50e6, cur: 'TRY' }, { idx: 3, t: Date.now() - 3600e3, sym: 'SASA', sum: 'Sipariş', amt: null, cur: null }],
      geri: [{ sym: 'KONTR', n: 3, last: Date.now() - 3600e3 }], sa: [{ idx: 9, t: Date.now() - 5 * 864e5, sym: 'EREGL', tip: 'bedelsiz', sum: 'Bedelsiz sermaye artırımı' }], tavan: { d: '2026-10-19', L: [{ s: 'PGSUS', c: 97.35 }] } }) });
    if (u.includes('/algirows')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: Date.now() - 5000, rows: [
      { s: 'SRVAL', sc: 88, stage: 'ates', g: 1, f: { fa: 3.2, rv: 2.4, fc: 0.84, mv5: 0.6, ch: 1.2, fd: true }, o: { voltl: 9e7 } },
      { s: 'SRVHZ', sc: 72, stage: 'hazir', g: 0, f: { fa: 2.6, rv: 1.8, fc: 0.7, ch: 0.5 }, o: { voltl: 5e7 } }] }) });
    if (u.includes('/sigtoday') && /[?&]src=feed/.test(u)) { const T = Date.now(); return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: T, list: [   // v15.27
      { t: T - 2 * 60e3, src: 'mikro', sym: 'GARAN', dir: 'AL', px: 120, done: 0, o31: null, m: { sc: 78 } }, { t: T - 9 * 60e3, src: 'algi', sym: 'ASELS', dir: 'AL', px: 150, done: 0, o31: null, m: { tg: 1, fc: 0.9 } },
      { t: T - 20 * 60e3, src: 'derinlik', sym: 'THYAO', dir: 'AL', px: 300, done: 0, o31: null, m: {} }, { t: T - 40 * 60e3, src: 'firsat-A', sym: 'EREGL', dir: 'AL', px: 30, done: 0, o31: 1, m: { tg: 1 } },
      { t: T - 60 * 60e3, src: 'kat3', sym: 'SISE', dir: 'AL', px: 40, done: 1, o31: 0, og: 0.8, m: { sis: 'kt5', pu: 19 } },
      { t: T - 90 * 60e3, src: 'kat3', sym: 'SISE', dir: 'AL', px: 39.8, done: 1, o31: 0, og: -0.3, m: { sis: 'kt1', pu: 18 } }] }) }) }
    if (u.includes('/sigtoday') && /[?&]src=mikro/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: Date.now(), list: [{ t: Date.now() - 5 * 60e3, sym: 'GARAN', dir: 'AL', px: 120, meta: { sc: 78 }, done: 0, o31: null }] }) });   // v15.26
    if (/\/mikro(\?|$)/.test(u.split('#')[0])) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, st: { rx: Date.now() - 30e3, n: 20, cand: 5, conf: 1, kayit: { mb: 12.5 } } }) });   // v15.26
    if (u.includes('/sigtoday') && /[?&]src=derinlik/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: Date.now(), list: [{ t: Date.now() - 20 * 60e3, sym: 'THYAO', dir: 'AL', px: 300, meta: { o5: 0.42 }, done: 0, o31: null }] }) });   // v15.25
    if (u.includes('/sigtoday') && /[?&]src=katman/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: Date.now(), list: /[?&]d=\d{4}-/.test(u) ? [
      { t: Date.now() - 864e5, sym: 'KTDUN', px: 50, sc: 4, meta: { tg: 0 }, done: 1, o31: 2, rc: -1.2 }] : [
      { t: Date.now() - 120000, sym: 'KTBUG', px: 40, sc: 4, meta: { tg: 1 }, done: 0, o31: null },
      { t: Date.now() - 7200e3, sym: 'KTHDF', px: 30, sc: 4, meta: { tg: 0 }, done: 1, o31: 1, rc: 2.5 }] }) });
    if (u.includes('/sigtoday') && /[?&]src=firsat-[AB]/.test(u)) { const A = /src=firsat-A/.test(u), past = /[?&]d=\d{4}-/.test(u);   // v15.1 Fırsat sinyal kartları
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: Date.now(), list: A ? (past ? [{ t: Date.now() - 864e5, sym: 'FRDUN', dir: 'AL', px: 10, done: 1, o31: 2, rc: -1, meta: { tg: 1 } }] : [{ t: Date.now() - 30 * 60e3, sym: 'FRSAA', dir: 'AL', px: 50, done: 0, o31: null, meta: { tg: 1 } }, { t: Date.now() - 20 * 60e3, sym: 'FRSAT', dir: 'SAT', px: 20, done: 0, meta: {} }]) : (past ? [] : [{ t: Date.now() - 10 * 60e3, sym: 'FRSBB', dir: 'AL', px: 8, done: 0, meta: {} }]) }) }); }
    if (u.includes('/sigtoday') && /[?&]src=oto/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: Date.now(), list: [
      { t: Date.now() - 60000, src: 'algi', sym: 'JANTS', dir: 'AL', px: 12.38, meta: { fc: 0.83, rv: 7.6 }, done: 0, o31: null, mfe: 1.2 },
      { t: Date.now() - 3600e3, src: 'firsat-A', sym: 'ASELS', dir: 'AL', px: 100, meta: {}, done: 1, o31: 2, mfe: 0.4 }] }) });
    if (u.includes('/sigtoday') && /[?&]src=yildiz/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: Date.now(), list: /[?&]d=\d{4}-/.test(u) ? [] : [
      { t: Date.now() - 1200e3, sym: 'TUPRS', px: 172.4, sc: 18, meta: { algi: 171.9, at: Date.now() - 2400e3, en: 18, tg: 1 }, done: 0, o31: null }] }) });   // v14.41
    if (u.includes('/sigtoday') && /[?&]src=algi/.test(u) && /[?&]d=\d{4}-/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: Date.now(), d: u.match(/d=([\d-]+)/)[1], list: [
      { t: Date.now() - 864e5, sym: 'DUNAL', px: 10, sc: 82, meta: { fc: 0.85, rv: 2.5, tg: 1 }, done: 1, o31: 1, mfe: 3.4, mae: -0.4, rc: 2.1 },
      { t: Date.now() - 864e5 - 3600e3, sym: 'DUNST', px: 20, sc: 75, meta: { fc: 0.7, rv: 1.2 }, done: 1, o31: 2, mfe: 0.3, mae: -1.5, rc: -1.8 }] }) });
    if (u.includes('/sigtoday') && /[?&]src=algi/.test(u)) return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, at: Date.now(), list: [
      { t: Date.now() - 60000, sym: 'JANTS', px: 12.38, sc: 80, meta: { fc: 0.83, rv: 7.6, brk: false, bid: true, star: 1, en: 17, tg: 1 }, done: 0, o31: null, mfe: 1.2, mae: -0.3 },
      { t: Date.now() - 3600e3, sym: 'SAHOL', px: 89.55, sc: 72, meta: { fc: 0.82, rv: 0.85, brk: true, abv: true }, done: 1, o31: 2, mfe: 0.4, mae: -1.1 }] }) });
    if (u.includes('/sigstats')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(SIG) });
    if (u.includes('/kap')) return r.fulfill({ contentType: 'application/json', body: JSON.stringify(KAP) });
    if (u.includes('scan')) {
      let body = {}; try { body = JSON.parse(r.request().postData() || '{}'); } catch (e) {}
      const cols = body.columns || []; const tk = body.symbols && body.symbols.tickers; const tick = tk && tk.length ? tk : SY.map(s => 'BIST:' + s);
      const data = tick.map((t, i) => { const s = t.split(':')[1]; const ix = SY.indexOf(s); return { s: t, d: cols.map(c => val(c, s, ix < 0 ? i : ix)) }; });
      return r.fulfill({ contentType: 'application/json', body: JSON.stringify({ totalCount: data.length, data }) });
    }
    return r.fulfill({ contentType: 'application/json', body: '{"ok":true}' });
  }).then(() => hits);
}
module.exports = { install };
