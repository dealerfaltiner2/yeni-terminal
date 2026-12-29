import { yildizRoute } from './yildiz.js';
import { duyuruRoute } from './duyuru.js';
import { tgPlain } from './tgfmt.js';
import { flowRoute } from './flow.js';
import { kaphStep } from './kaph.js';
import { emarStep, emar2Step } from './emar.js';
import { algiRowsSet, algiRowsGet } from './algirows.js';
import { tavanScan, mktClose } from './tavan.js';
import { tgAuth, pubOpen, KAPALI_MSG } from './tgapp.js';
import { posRoute, posWatch } from './pos.js';
import { pushRoute, pushSend } from './push.js';
import { ecalPoll, ecalRoute } from './ecal.js';
import { tedbirRoute } from './tedbir.js';
import { probe } from './probe.js';
import { tvAlertHook } from './tvalert.js';
import { endeksRoute } from './endeks.js';
import { aiYorumRoute } from './aiyorum.js';
import { sorRoute, sorKeyRoute } from './sor.js';
import { aisecSet, aisecGet } from './aisec.js';
import { labRoute } from './lab.js';
import { paperRoute } from './paper.js';
// BIST TV Köprüsü v5.5 — Cloudflare Worker (bist-tv)
// Yayın: GitHub → Cloudflare Workers Builds (otomatik). Kodu burada değiştir, Cloudflare editöründe değil.
// Secrets: TV_SESSION, TV_SESSION_SIGN, ACCESS_KEY
// Terminal ayarı: wss://bist-tv.c8jmvhdm8c.workers.dev/ACCESS_KEY
// v3: WebSocket bağlantısı anında kabul edilir, TradingView'e arkada bağlanılır.
// v4: /bars — TradingView'den gerçek zamanlı mum verisi (tek bağlantıda 8 hisseye kadar, kısa önbellekli).
// v5: 7/24 sunucu — dakikada bir (Cron) alarm, radar, KAP/haber ve bağlantı sağlığı kontrolü, Telegram bildirimi.
//     Gerekenler: KV bağlaması "DB" + Cron tetikleyici "* * * * *". Ayarlar terminalden /sync ile gelir.
import { riseRows } from './rise.js';
import { sigAdd, sigLog, sigEval, sigSummary, sigStats, sigToday, weeklySummary, sigSym, sigExitSet } from './sig.js';
import { errAdd, errLogRoute } from './err.js';
import { botAlive, botBeat, botWatch, pairCreate, pairUse } from './bot.js';
import { kapPoll, kapMorning, kapList } from './kap.js';
import { kesifData } from './kesif.js';
import { haberPoll, haberFromKap, haberRoute } from './haber.js';
import { geceStep, geceRoute } from './gece.js';
import { gunlukStep } from './gunluk.js';
import { rsi2Step, rsi2Route } from './rsi2.js';
import { derinPost, derinNow, derinList, derinKarne, mikroSet, mikroGet } from './derin.js';
import { kat7Set, kat7Get } from './kat7.js';
import { tgBotUpdate, tgHookEnsure } from './tgbot.js';
import { kanalAm, kanalPm, kanalOnce, kanalKap, kanalWeek, kanalLinks } from './kanal.js';
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36';
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type'
};
const SCAN_COLS = ['name', 'close', 'change', 'change_abs', 'volume', 'high', 'low', 'open'];
const TFS = ['15S', '30S', '1', '20', '3', '5', '15', '30', '45', '60', '120', '180', '240', '1D', '1W', '1M'];   // v14.43: 15S = Merdiven GİRİŞİ (15 sn mum, TradingView Premium)
let authCache = { token: null, t: 0, err: null };
const barCache = new Map();

const frame = s => `~m~${s.length}~m~${s}`;
const msg = (m, p) => frame(JSON.stringify({ m, p }));
const txt = d => typeof d === 'string' ? d : new TextDecoder().decode(d);
const rnd = () => Math.random().toString(36).slice(2, 12);
const json = (o, status = 200) => new Response(JSON.stringify(o), {   // 01.10: sıkıştırılmış (girintili çıktı büyük yanıtlarda işlemciyi aşıyordu)
  status, headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' }
});

function parse(raw) {
  const out = [];
  let i = 0;
  while (i < raw.length) {
    if (raw.startsWith('~m~', i) === false) break;
    const e = raw.indexOf('~m~', i + 3);
    if (e < 0) break;
    const len = +raw.slice(i + 3, e);
    if (!(len >= 0)) break;
    const start = e + 3;
    out.push(raw.slice(start, start + len));
    i = start + len;
  }
  return out;
}

function cookieStr(env) {
  if (!env.TV_SESSION) return '';
  let c = `sessionid=${env.TV_SESSION}`;
  if (env.TV_SESSION_SIGN) c += `; sessionid_sign=${env.TV_SESSION_SIGN}`;
  return c;
}

async function getAuth(env, force = false) {
  if (!force && authCache.token && Date.now() - authCache.t < 20 * 60e3) return authCache.token;
  const cookie = cookieStr(env);
  if (!cookie) { authCache.err = 'TV_SESSION secret tanımlı değil'; return 'unauthorized_user_token'; }
  try {
    const r = await fetch('https://www.tradingview.com/', {
      headers: { Cookie: cookie, 'User-Agent': UA, 'Accept-Language': 'tr-TR,tr;q=0.9' }, signal: AbortSignal.timeout(8000)
    });
    const html = await r.text();
    const m = html.match(/"auth_token":"([^"]+)"/);
    if (!m) {
      authCache.err = `auth_token bulunamadı (HTTP ${r.status}) — çerez geçersiz veya süresi dolmuş olabilir`;
      return 'unauthorized_user_token';
    }
    authCache = { token: m[1], t: Date.now(), err: null };
    return m[1];
  } catch (e) {
    authCache.err = 'tradingview.com erişilemedi: ' + e.message;
    return 'unauthorized_user_token';
  }
}

async function openTV(env, anon = false) {
  let last = '';
  for (const h of ['prodata', 'data']) {
    try {
      const r = await fetch(`https://${h}.tradingview.com/socket.io/websocket?from=chart%2F&type=chart`, {
        headers: {
          Upgrade: 'websocket',
          Origin: 'https://www.tradingview.com',
          'User-Agent': UA,
          Cookie: anon ? '' : cookieStr(env)
        }
      });
      if (r.webSocket) { r.webSocket.accept(); return { ws: r.webSocket, host: h }; }
      last += `${h}: HTTP ${r.status}; `;
    } catch (e) { last += `${h}: ${e.message}; `; }
  }
  throw new Error('TV WebSocket açılmadı → ' + last);
}

async function test(env, url) {
  const syms = (url.searchParams.get('s') || 'EREGL').toUpperCase()
    .split(',').map(s => s.trim()).filter(Boolean).slice(0, 10);
  const token = await getAuth(env, true);
  const rapor = {
    surum: 'v5.5',
    kv: !!env.DB,
    cerezVar: !!env.TV_SESSION,
    yetkiliToken: token !== 'unauthorized_user_token',
    authHata: authCache.err
  };
  let tv;
  try { tv = await openTV(env); rapor.sunucu = tv.host; }
  catch (e) { rapor.tvHata = e.message; return json(rapor, 502); }

  const data = await new Promise(res => {
    const out = {};
    const qs = 'qs_' + rnd();
    const bitir = () => { try { tv.ws.close(); } catch {} res(out); };
    const timer = setTimeout(bitir, 6000);
    tv.ws.addEventListener('message', e => {
      for (const p of parse(txt(e.data))) {
        if (p.startsWith('~h~')) { try { tv.ws.send(frame(p)); } catch {} continue; }
        let j; try { j = JSON.parse(p); } catch { continue; }
        if (j.m === 'critical_error' || j.m === 'protocol_error') out._tvHata = j.p;
        if (j.m === 'qsd') {
          const d = j.p[1];
          const k = d.n.replace(/^BIST:/, '');
          out[k] = { ...(out[k] || {}), ...(d.v || {}), durum: d.s };
          if (syms.every(s => out[s] && out[s].lp != null && out[s].update_mode)) {
            clearTimeout(timer); bitir();
          }
        }
      }
    });
    tv.ws.send(msg('set_auth_token', [token]));
    tv.ws.send(msg('quote_create_session', [qs]));
    tv.ws.send(msg('quote_set_fields', [qs, 'lp', 'ch', 'chp', 'volume', 'update_mode', 'lp_time', 'short_name']));
    tv.ws.send(msg('quote_add_symbols', [qs, ...syms.map(s => 'BIST:' + s)]));
  });

  if (data._tvHata) rapor.tvMesaj = data._tvHata;
  rapor.semboller = {};
  for (const s of syms) {
    const d = data[s] || {};
    rapor.semboller[s] = {
      fiyat: d.lp ?? null,
      degisimYuzde: d.chp ?? null,
      mod: d.update_mode ?? null,
      sonIslem: d.lp_time ? new Date(d.lp_time * 1000).toISOString() : null,
      durum: d.durum ?? 'veri gelmedi'
    };
  }
  const modlar = Object.values(rapor.semboller).map(x => String(x.mod));
  rapor.SONUC = modlar.every(m => m === 'streaming') ? 'GERÇEK ZAMANLI ✅'
    : modlar.some(m => m.includes('delayed')) ? 'GECİKMELİ ❌'
    : 'belirsiz — seans içinde tekrar dene';
  return json(rapor);
}

/* ---------- /bars: mum verisi ---------- */
function normSym(s) {
  s = String(s || '').trim().toUpperCase();
  if (!s) return null;
  if (!s.includes(':')) s = 'BIST:' + s;
  return /^[A-Z_]{2,12}:[A-Z0-9._!]{1,20}$/.test(s) ? s : null;
}

function fetchBarsTV(env, list, tf, n, ms, anon = false) {
  return new Promise(async resolve => {
    const out = {};
    list.forEach(s => { out[s] = { m: new Map(), done: false, err: null, more: 0, last: 0 }; });
    let tv, finished = false;
    const bitir = () => {
      if (finished) return; finished = true;
      clearTimeout(timer);
      try { tv && tv.ws.close(); } catch {}
      resolve(out);
    };
    const timer = setTimeout(bitir, ms);
    try {
      const [conn, token] = anon ? [await openTV(env, true), 'unauthorized_user_token'] : await Promise.all([openTV(env), getAuth(env)]);
      tv = conn;
      if (finished) { try { tv.ws.close(); } catch {} return; }
      const cs = {};
      list.forEach((s, i) => { cs['cs_' + rnd() + i] = s; });
      const check = () => { if (list.every(s => out[s].done)) bitir(); };
      tv.ws.addEventListener('message', e => {
        for (const p of parse(txt(e.data))) {
          if (p.startsWith('~h~')) { try { tv.ws.send(frame(p)); } catch {} continue; }
          let j; try { j = JSON.parse(p); } catch { continue; }
          const id = j.p && j.p[0], s = cs[id];
          if (j.m === 'critical_error' || j.m === 'protocol_error') {
            list.forEach(x => { if (!out[x].done) { out[x].err = 'TV: ' + JSON.stringify(j.p).slice(0, 120); out[x].done = true; } });
            check(); continue;
          }
          if (!s) continue;
          const st = out[s];
          if (j.m === 'symbol_error' || j.m === 'series_error') {
            st.err = j.m + ': ' + JSON.stringify(j.p.slice(1)).slice(0, 120); st.done = true; check(); continue;
          }
          if (j.m === 'timescale_update' || j.m === 'du') {
            const ser = j.p[1] && j.p[1]['$prices'];
            if (ser && Array.isArray(ser.s)) ser.s.forEach(b => { if (b && Array.isArray(b.v)) st.m.set(b.v[0], b.v); });
          }
          if (j.m === 'series_completed') {
            const size = st.m.size;
            if (size >= n || st.more >= 6 || (st.more > 0 && size <= st.last)) { st.done = true; check(); continue; }
            st.more++; st.last = size;
            tv.ws.send(msg('request_more_data', [id, '$prices', Math.min(n - size, 5000)]));
          }
        }
      });
      tv.ws.send(msg('set_auth_token', [token]));
      for (const id of Object.keys(cs)) {
        tv.ws.send(msg('chart_create_session', [id, '']));
        tv.ws.send(msg('resolve_symbol', [id, 'sds_sym_1', '=' + JSON.stringify({ symbol: cs[id], adjustment: 'splits', session: 'regular' })]));
        tv.ws.send(msg('create_series', [id, '$prices', 's1', 'sds_sym_1', tf, Math.min(n, 5000), '']));
      }
    } catch (e) {
      list.forEach(x => { if (!out[x].done) { out[x].err = e.message; out[x].done = true; } });
      bitir();
    }
  });
}

async function bars(env, url, anon = false) {
  const tf = (url.searchParams.get('tf') || '15').toUpperCase().replace(/^D$/, '1D').replace(/^W$/, '1W');
  if (!TFS.includes(tf)) return json({ ok: false, error: 'geçersiz tf', izinli: TFS }, 400);
  const n = Math.max(10, Math.min(10000, parseInt(url.searchParams.get('n') || '300', 10) || 300));
  const syms = [...new Set((url.searchParams.get('s') || '').split(',').map(normSym).filter(Boolean))].slice(0, 8);
  if (!syms.length) return json({ ok: false, error: 'sembol yok (?s=THYAO veya ?s=THYAO,EREGL)' }, 400);
  const ttl = /S$/.test(tf) ? 12000 : /^\d+$/.test(tf) ? 20000 : 120000;
  const now = Date.now(), data = {}, need = [];
  for (const s of syms) {
    const c = barCache.get(s + '|' + tf + '|' + n + (anon ? '|a' : ''));
    if (c && now - c.t < ttl) data[s] = { bars: c.bars, cache: true }; else need.push(s);
  }
  if (need.length) {
    const got = await fetchBarsTV(env, need, tf, n, 12000, anon);
    for (const s of need) {
      const st = got[s];
      const arr = [...st.m.values()].filter(v => v && v.length >= 5).sort((a, b) => a[0] - b[0]).slice(-n)
        .map(v => [v[0], v[1], v[2], v[3], v[4], v[5] || 0]);
      if (arr.length) {
        barCache.set(s + '|' + tf + '|' + n + (anon ? '|a' : ''), { t: Date.now(), bars: arr });
        data[s] = { bars: arr };
      } else data[s] = { bars: [], err: st.err || 'veri gelmedi (zaman aşımı)' };
    }
    if (barCache.size > 400) { const k = [...barCache.keys()].slice(0, barCache.size - 300); k.forEach(x => barCache.delete(x)); }
  }
  return json({ ok: true, tf, n, data, gecikmeli: anon || undefined });
}


/* =====================================================================
   v5 · SUNUCU (Cron) — telefon kapalıyken de çalışır
   ===================================================================== */
const TR = 3 * 3600e3;
function trNow() {
  const d = new Date(Date.now() + TR);
  return { wd: d.getUTCDay(), m: d.getUTCHours() * 60 + d.getUTCMinutes(), hm: d.toISOString().slice(11, 16), day: d.toISOString().slice(0, 10) };
}
const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const nf = (x, d = 2) => (x == null || !isFinite(x)) ? '-' : Number(x).toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
const sp = x => (x >= 0 ? '+' : '−') + '%' + nf(Math.abs(x), 2);
const DEF_OPT = { al: 1, rd: 1, kap: 1, hl: 1, rdMin: 60 };

async function kvGet(env, k, d) { if (!env.DB) return d; try { const v = await env.DB.get(k, 'json'); return v == null ? d : v; } catch { return d; } }
async function kvPut(env, k, v) { if (!env.DB) return false; try { await env.DB.put(k, JSON.stringify(v)); return true; } catch { return false; } }

// v10.6: kb = mesajın altındaki düğmeler (tgfmt.js tgKb). Telegram biçimi reddederse düz metin olarak bir kez daha denenir.
async function tgSend(cfg, text, kb) {
  if (!cfg || !cfg.tgTok || !cfg.chat) return { ok: false, error: 'Telegram ayarı yok' };
  const send = (t, html, k) => fetch('https://api.telegram.org/bot' + cfg.tgTok + '/sendMessage', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(Object.assign({ chat_id: cfg.chat, text: t, disable_web_page_preview: true }, html ? { parse_mode: 'HTML' } : {}, k ? { reply_markup: k } : {}))
  }).then(r => r.json());
  try {
    let j = await send(text, true, kb);
    if (!j.ok && /parse|entit|tag|button|markup/i.test(j.description || '')) j = await send(tgPlain(text), false, null);
    return j.ok ? { ok: true, id: j.result && j.result.message_id } : { ok: false, error: j.description || 'hata' };
  } catch (e) { return { ok: false, error: e.message }; }
}

// /sync — terminal ayarlarını, alarmları ve izleme listesini sunucuya yazar
async function sync(request, env) {
  if (!env.DB) return json({ ok: false, error: 'KV bağlaması (DB) yok — Cloudflare ayarlarından ekle' }, 500);
  const raw = await request.text();
  if (raw.length > 60000) return json({ ok: false, error: 'çok büyük' }, 413);
  let b; try { b = JSON.parse(raw); } catch { return json({ ok: false, error: 'geçersiz JSON' }, 400); }
  const clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9._]/g, '').slice(0, 15);
  const cfg = {
    tgTok: /^\d{5,}:[A-Za-z0-9_-]{20,}$/.test(b.tgTok || '') ? b.tgTok : '',
    chat: /^-?\d{3,20}$/.test(String(b.chat || '')) ? String(b.chat) : '',
    alarms: (Array.isArray(b.alarms) ? b.alarms : []).slice(0, 100).map(a => ({
      id: String(a.id || '').slice(0, 60), s: clean(a.s), l: +a.l, dir: a.dir === 'down' ? 'down' : 'up'
    })).filter(a => a.id && a.s && a.l > 0),
    watch: (Array.isArray(b.watch) ? b.watch : []).map(clean).filter(Boolean).slice(0, 8),
    opt: Object.assign({}, DEF_OPT, typeof b.opt === 'object' && b.opt ? b.opt : {}),
    at: Date.now()
  };
  // v16.11 (29.12): Telegram bilgisi boş gelirse (ör. ayarları hiç yüklenmemiş bir pencerede açılan ana cihaz) sunucudaki
  // Telegram ayarı SİLİNMEZ, eskisi korunur. Hiçbir bilgi taşımayan (Telegram/alarm/izleme boş) istek hiç yazılmaz.
  const old = await kvGet(env, 'cfg', null);
  if (old) {
    if (!cfg.tgTok && !cfg.chat && !cfg.alarms.length && !cfg.watch.length) return json({ ok: true, alarms: (old.alarms || []).length, watch: (old.watch || []).length, telegram: !!(old.tgTok && old.chat), korundu: 1, hit: ((await kvGet(env, 'st', {})).hit) || [] });
    if (!cfg.tgTok && old.tgTok) cfg.tgTok = old.tgTok;
    if (!cfg.chat && old.chat) cfg.chat = old.chat;
  }
  await kvPut(env, 'cfg', cfg);
  const st = await kvGet(env, 'st', {});
  return json({ ok: true, alarms: cfg.alarms.length, watch: cfg.watch.length, telegram: !!(cfg.tgTok && cfg.chat), hit: st.hit || [] });
}

async function status(env) {
  const cfg = await kvGet(env, 'cfg', null), st = await kvGet(env, 'st', {});
  return json({
    ok: true, surum: 'v5.5', kv: !!env.DB, synced: cfg ? cfg.at : null,
    telegram: !!(cfg && cfg.tgTok && cfg.chat), alarms: cfg ? cfg.alarms.length : 0, watch: cfg ? cfg.watch : [],
    lastRun: st.lastRun || null, health: st.health || null, hit: st.hit || [],
    today: st.cnt && st.cnt.d === trNow().day ? st.cnt : null, err: st.err || null
  });
}

/* ---------- haberler (TradingView haber akışı; KAP bildirimleri dahil) ---------- */
function normNews(j) {
  const arr = Array.isArray(j) ? j : (j && (j.items || j.data || j.news)) || [];
  return arr.map(x => {
    const prov = x.provider && typeof x.provider === 'object' ? (x.provider.name || x.provider.id) : (x.provider || x.source || '');
    const t = +x.published || +x.published_at || (x.published && Date.parse(x.published) / 1000) || 0;
    const link = x.link || x.url || (x.storyPath ? 'https://tr.tradingview.com' + x.storyPath : x.urlPath ? 'https://tr.tradingview.com' + x.urlPath : '');
    return { id: String(x.id || x.storyPath || x.urlPath || x.title || '').slice(0, 200), title: String(x.title || '').slice(0, 300), prov: String(prov || '').slice(0, 40), t, link };
  }).filter(x => x.id && x.title);
}
const isKap = n => /kap/i.test(n.prov) || /^kap\b|\bkap\b/i.test(n.title);
const newsCache = new Map();
async function fetchNews(sym) {
  const c = newsCache.get(sym);
  if (c && Date.now() - c.t < 60000) return c.v;
  const r = await fetch('https://news-headlines.tradingview.com/v2/headlines?client=web&lang=tr&symbol=' + encodeURIComponent(sym), {
    headers: { 'User-Agent': UA, Origin: 'https://www.tradingview.com', Referer: 'https://www.tradingview.com/' }
  });
  if (!r.ok) throw new Error('haber HTTP ' + r.status);
  const j = await r.json();
  const v = { items: normNews(j), raw: j };
  newsCache.set(sym, { t: Date.now(), v });
  if (newsCache.size > 100) newsCache.delete(newsCache.keys().next().value);
  return v;
}
async function news(url) {
  const syms = [...new Set((url.searchParams.get('s') || '').split(',').map(normSym).filter(Boolean))].slice(0, 5);
  if (!syms.length) return json({ ok: false, error: 'sembol yok' }, 400);
  const out = {};
  for (const s of syms) {
    try {
      const v = await fetchNews(s);
      out[s] = { items: v.items.slice(0, 15).map(n => ({ ...n, kap: isKap(n) })) };
      if (url.searchParams.get('raw') === '1') out[s].ornek = JSON.stringify(Array.isArray(v.raw) ? v.raw[0] : (v.raw && (v.raw.items || [])[0]) || v.raw).slice(0, 1500);
    } catch (e) { out[s] = { items: [], err: e.message }; }
  }
  return json({ ok: true, data: out });
}

/* ---------- sağlık: oturum + gerçek zamanlı mı? ---------- */
async function healthCheck(env) {
  const token = await getAuth(env, true);
  if (token === 'unauthorized_user_token') return { ok: false, why: 'TradingView oturumu geçersiz (' + (authCache.err || 'token yok') + ')' };
  let tv;
  try { tv = await openTV(env); } catch (e) { return { ok: false, why: 'TradingView bağlantısı açılamadı' }; }
  const mode = await new Promise(res => {
    const qs = 'qs_' + rnd(); let done = false;
    const fin = v => { if (done) return; done = true; clearTimeout(t); try { tv.ws.close(); } catch {} res(v); };
    const t = setTimeout(() => fin(null), 6000);
    tv.ws.addEventListener('message', e => {
      for (const p of parse(txt(e.data))) {
        if (p.startsWith('~h~')) continue;
        let j; try { j = JSON.parse(p); } catch { continue; }
        if (j.m === 'qsd' && j.p[1] && j.p[1].v && j.p[1].v.update_mode) fin(j.p[1].v.update_mode);
      }
    });
    tv.ws.send(msg('set_auth_token', [token]));
    tv.ws.send(msg('quote_create_session', [qs]));
    tv.ws.send(msg('quote_set_fields', [qs, 'lp', 'update_mode']));
    tv.ws.send(msg('quote_add_symbols', [qs, 'BIST:THYAO']));
  });
  if (!mode) return { ok: false, why: 'TradingView veri göndermedi' };
  if (/delay/i.test(mode)) return { ok: false, why: 'TradingView GECİKMELİ veri gönderiyor (' + mode + ')' };
  return { ok: true, mode };
}

/* ---------- dakikalık tarama ---------- */
const CRON_COLS = ['name', 'close', 'change', 'volume', 'high', 'relative_volume_intraday|5', 'VWAP|15', 'EMA20|15', 'sector'];
async function scanAll(env) {
  const body = JSON.stringify({
    filter: [{ left: 'type', operation: 'equal', right: 'stock' }, { left: 'subtype', operation: 'in_range', right: ['common', 'foreign-issuer'] }],
    options: { lang: 'tr' }, markets: ['turkey'], symbols: { query: { types: [] }, tickers: [] },
    columns: CRON_COLS, sort: { sortBy: 'market_cap_basic', sortOrder: 'desc' }, range: [0, 900]
  });
  const r = await scanRaw(env, body);
  if (!r.ok) throw new Error('tarama HTTP ' + r.status);
  const j = await r.json();
  const map = {};
  (j.data || []).forEach(row => { const o = {}; CRON_COLS.forEach((c, i) => o[c] = row.d[i]); if (o.name) map[o.name] = o; });
  return map;
}

async function cron(env, force = false) {
  const now = Date.now(), T = trNow();
  const weekday = T.wd >= 1 && T.wd <= 5;
  const session = force || (weekday && T.m >= 600 && T.m < 1090);           // 10:00–18:10
  const newsWin = force || (weekday && T.m >= 480 && T.m < 1320);           // 08:00–22:00 (KAP akşam da yayımlar)
  // Pine senkronu: her gun, her saat, 5 dakikada bir (seans/haber penceresinden bagimsiz)
  if (force || T.m % 5 === 2) {
    try {
      const ps = await pineSync(env, false);
      if ((ps.islenen || []).length) {
        const c0 = await kvGet(env, 'cfg', null);
        for (const o of ps.islenen) if (!o.ok) await tgSend(c0, '⚠️ <b>Pine yüklenemedi</b> · ' + esc(o.name) + '\n' + esc(String(o.derleme !== 'ok' ? o.derleme : o.yanit).slice(0, 300))); // basarida mesaj yok
      }
    } catch (e) { if (env.BT) try { await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('pine_err', ?)").bind(JSON.stringify({ at: Date.now(), err: String(e && e.message || e).slice(0, 300) })).run(); } catch (e2) {} }
  }
  if (!session && !newsWin) return { skip: true };
  const cfg = await kvGet(env, 'cfg', null);
  if (!cfg) return { skip: true, why: 'ayar yok (terminalden Sunucuya gönder)' };
  const opt = Object.assign({}, DEF_OPT, cfg.opt || {});
  const st = await kvGet(env, 'st', {});
  st.hit = st.hit || []; st.sent = st.sent || {}; st.seen = st.seen || {};
  if (!st.cnt || st.cnt.d !== T.day) st.cnt = { d: T.day, alarm: 0, radar: 0, kap: 0, runs: 0 };
  let dirty = false; const msgs = []; const errs = [];

  // 1) sağlık (seansta her 10 dakikada bir)
  if (session && opt.hl && (force || T.m % 10 === 0 || !st.health)) {
    let h; try { h = await healthCheck(env); } catch (e) { h = { ok: false, why: e.message }; }
    const prev = st.health;
    if (!prev || prev.ok !== h.ok) {
      if (!h.ok) msgs.push('⚠️ <b>BAĞLANTI SORUNU</b>\n' + esc(h.why) + '\nTerminal anlık veri alamıyor olabilir. Gerekirse TradingView çerezini yenile.');
      else if (prev && !prev.ok) msgs.push('✅ <b>Bağlantı düzeldi</b> — TradingView yeniden gerçek zamanlı (' + esc(h.mode) + ')');
      st.health = { ok: h.ok, why: h.why || '', mode: h.mode || '', since: now };
      dirty = true;
    }
  }

  // 2) tarama: alarm + radar
  let U = null;
  if (session && ((opt.al && cfg.alarms.length) || opt.rd)) {
    try { U = await scanAll(env); } catch (e) { errs.push(e.message); }
  }
  if (U && opt.al) {
    for (const a of cfg.alarms) {
      if (st.hit.includes(a.id)) continue;
      const o = U[a.s]; if (!o || !(o.close > 0)) continue;
      if ((a.dir === 'up' && o.close >= a.l) || (a.dir === 'down' && o.close <= a.l)) {
        st.hit.push(a.id); st.cnt.alarm++; dirty = true;
        msgs.push('🔔 <b>ALARM · ' + esc(a.s) + '</b>\nFiyat ' + nf(o.close) + (a.dir === 'up' ? ' ≥ ' : ' ≤ ') + nf(a.l) + ' · Gün ' + sp(o.change || 0));
      }
    }
    if (st.hit.length > 200) st.hit = st.hit.slice(-200);
  }
  if (U && opt.rd && weekday && T.m >= 610 && T.m < 1075) {   // radar yalnızca gerçek seansta (test modunda da)
    const cands = [];
    for (const s in U) {
      const o = U[s], rv = o['relative_volume_intraday|5'], vw = o['VWAP|15'], e20 = o['EMA20|15'];
      if (!(o.close > 0) || !(o.volume * o.close >= 2e7)) continue;
      if (!(rv >= 3) || !(o.change >= 0.5 && o.change < 5)) continue;
      if (!(vw > 0 && o.close > vw) || !(e20 > 0 && o.close > e20)) continue;
      if (!(o.high > 0 && o.close >= o.high * 0.997)) continue;
      const last = st.sent[s] || 0; if (now - last < 90 * 60e3) continue;
      const sc = Math.round(Math.min(100, 50 + Math.min(30, (rv - 3) * 6) + Math.min(10, (o.close / vw - 1) * 400) + (o.change < 3 ? 10 : 0)));
      if (sc < (opt.rdMin || 60)) continue;
      cands.push({ s, o, rv, vw, sc });
    }
    const top = cands.sort((a, b) => b.sc - a.sc).slice(0, 4);
    for (const c of top) await sigAdd(env, { src: 'radar', sym: c.s, px: c.o.close, sc: c.sc, t: now, meta: { rv: Math.round(c.rv * 10) / 10, vwd: Math.round((c.o.close / c.vw - 1) * 1000) / 10, chg: Math.round(c.o.change * 100) / 100 } });
    top.forEach(c => {
      st.sent[c.s] = now; st.cnt.radar++; dirty = true;
      // 03.10 (Fatih onayı): radar mesajı kapatıldı — 4 günde %35 başarı, gün sonu ort. −%3. Karneye yazılmaya devam ediyor.
      if (opt.rdTg) msgs.push('📡 <b>SUNUCU RADAR · ' + esc(c.s) + '</b> · skor ' + c.sc + '\nFiyat ' + nf(c.o.close) + ' · Gün ' + sp(c.o.change) + ' · 5dk RVOL ' + nf(c.rv, 1) + 'x\nVWAP üstü ' + sp((c.o.close / c.vw - 1) * 100) + ' · gün zirvesinde' + (c.o.sector ? '\n' + esc(String(c.o.sector).slice(0, 30)) : ''));
    });
    for (const k in st.sent) if (now - st.sent[k] > 6 * 3600e3) { delete st.sent[k]; dirty = true; }
  }

  // 3) KAP: v5.8'den beri kap.js (tüm şirketler, dakikada bir) — scheduled() içinde

  // 4) gönder + durum yaz
  let tgErr = '';
  for (const m of msgs.slice(0, 10)) { const r = await tgSend(cfg, m); if (!r.ok) tgErr = r.error; }
  st.cnt.runs++;
  const errStr = [...errs, tgErr ? 'Telegram: ' + tgErr : ''].filter(Boolean).join(' | ').slice(0, 300);
  if (errStr !== (st.err || '')) { st.err = errStr; dirty = true; }
  if (dirty || !st.lastRun || now - st.lastRun > 10 * 60e3) { st.lastRun = now; await kvPut(env, 'st', st); }
  return { ok: true, sent: msgs.length, err: errStr, health: st.health || null, alarms: cfg.alarms.length, watch: cfg.watch, scanned: U ? Object.keys(U).length : 0 };
}

// v7.7: Midas yedeği (15 dk gecikmeli tablo; tavan/taban). Terminal doğrudan alamazsa (şirket ağı vb.) buradan alır. 60 sn önbellek.
let MIDC = { t: 0, body: '' };
async function midasProxy() {
  if (MIDC.body && Date.now() - MIDC.t < 60e3) return new Response(MIDC.body, { headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
  try {
    const r = await fetch('https://www.getmidas.com/wp-json/midas-api/v1/midas_table_data?return=table', { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(8000) });
    const t = await r.text();
    if (!r.ok) return json({ ok: false, error: 'Midas HTTP ' + r.status }, 502);
    MIDC = { t: Date.now(), body: t };
    return new Response(t, { headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
  } catch (e) { return json({ ok: false, error: 'Midas: ' + e.message }, 502); }
}

function scanRaw(env, body, market = 'turkey', anon = false) {
  return fetch(`https://scanner.tradingview.com/${market}/scan`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Origin: 'https://www.tradingview.com',
      Referer: 'https://www.tradingview.com/',
      'User-Agent': UA,
      Cookie: anon ? '' : cookieStr(env)
    },
    body
  });
}

async function scan(request, env, url, anon = false) {
  const market = (url.searchParams.get('market') || 'turkey').toLowerCase();
  if (!/^[a-z]+$/.test(market)) return json({ error: 'geçersiz market' }, 400);
  const body = await request.text();
  try { JSON.parse(body); }
  catch { return json({ error: 'gövde geçerli JSON değil', gelen: body.slice(0, 150) }, 400); }
  const r = await scanRaw(env, body, market, anon);
  return new Response(await r.text(), {
    status: r.status,
    headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' }
  });
}

async function tvScan(request, env, anon = false) {
  let inp = {};
  try { inp = JSON.parse((await request.text()) || '{}'); } catch {}
  const syms = (Array.isArray(inp.symbols) ? inp.symbols : [])
    .filter(s => typeof s === 'string' && /^[A-Z]+:[A-Z0-9._]{1,15}$/.test(s))
    .slice(0, 900);
  if (!syms.length) return json({ ok: false, http: 0, error: 'sembol yok' });
  const body = JSON.stringify({ symbols: { tickers: syms, query: { types: [] } }, columns: SCAN_COLS });
  try {
    const r = await scanRaw(env, body, 'turkey', anon);
    const t = await r.text();
    if (!r.ok) return json({ ok: false, http: r.status, body: t.slice(0, 200) });
    const d = JSON.parse(t);
    return json({ ok: true, data: d.data || [], n: (d.data || []).length });
  } catch (e) {
    return json({ ok: false, http: 0, error: e.message });
  }
}

async function tvTest(env) {
  try {
    const t = await openTV(env);
    try { t.ws.close(); } catch {}
    return json({ opened: true, sunucu: t.host });
  } catch (e) {
    return json({ opened: false, error: e.message });
  }
}

function echoWS() {
  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  server.addEventListener('message', e => { try { server.send('echo:' + txt(e.data)); } catch {} });
  return new Response(null, { status: 101, webSocket: client });
}

// v5.2: DOĞRUDAN BORU — TradingView WebSocket'i telefona olduğu gibi bağlanır.
// Mesajlar Worker kodundan hiç geçmez (Cloudflare altyapısı taşır) → ücretsiz plandaki
// 10 ms işlemci limiti dolmaz, bağlantı kopmaz. Yetki anahtarını terminal /tv-token ile alır.
async function pipeTV(env, anon = false) {
  let last = '';
  for (const h of ['prodata', 'data']) {
    try {
      const r = await fetch(`https://${h}.tradingview.com/socket.io/websocket?from=chart%2F&type=chart`, {
        headers: { Upgrade: 'websocket', Origin: 'https://www.tradingview.com', 'User-Agent': UA, Cookie: anon ? '' : cookieStr(env) }
      });
      if (r.webSocket) return new Response(null, { status: 101, webSocket: r.webSocket });
      last += `${h}: HTTP ${r.status}; `;
    } catch (e) { last += `${h}: ${e.message}; `; }
  }
  return json({ error: 'TV WebSocket açılmadı → ' + last }, 502);
}
// v5.3: /prefs — terminal ayar yedeği (Safari ↔ ana ekran uygulaması ↔ diğer telefon arasında tek dokunuşla taşıma)
async function prefs(request, env) {
  if (!env.DB) return json({ ok: false, error: 'KV bağlaması (DB) yok' }, 500);
  if (request.method === 'POST') {
    const t = await request.text();
    if (!/^BISTT:[A-Za-z0-9+/=]+$/.test(t)) return json({ ok: false, error: 'geçersiz yedek' }, 400);
    if (t.length > 3000000) return json({ ok: false, error: 'yedek çok büyük' }, 413);
    await env.DB.put('prefs', t);
    await env.DB.put('prefs_at', String(Date.now()));
    return json({ ok: true, kb: Math.round(t.length / 1024) });
  }
  const t = await env.DB.get('prefs');
  if (!t) return json({ ok: false, error: 'sunucuda kayıtlı ayar yok' }, 404);
  const at = +(await env.DB.get('prefs_at')) || null;
  return json({ ok: true, data: t, at });
}
// v16.13 (29.12): sunucu Telegram ayarı silindiyse sunucudaki yedekten (prefs, 'BISTT:' + base64 JSON) Telegram anahtarı ve sohbeti geri yazılır.
// Yalnız ana cihaz (OWN_ROUTES). Anahtar sunucudan çıkmaz; yanıtta yalnız var/yok bilgisi döner. Telegram zaten kayıtlıysa dokunulmaz.
async function cfgRestore(env) {
  if (!env.DB) return json({ ok: false, error: 'KV bağlaması (DB) yok' }, 500);
  const cfg = await kvGet(env, 'cfg', null);
  if (cfg && cfg.tgTok && cfg.chat) return json({ ok: true, telegram: true, zaten: 1 });
  const t = await env.DB.get('prefs');
  if (!t || !/^BISTT:/.test(t)) return json({ ok: false, error: 'sunucuda yedek yok' });
  let b; try { const bin = atob(t.slice(6)); b = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, c => c.charCodeAt(0)))); } catch (e) { return json({ ok: false, error: 'yedek okunamadı' }); }
  const tok = String(b.tgTok || ''), chat = String((b.algiCfg && b.algiCfg.chat) || b.tgChat || '');
  if (!/^\d{5,}:[A-Za-z0-9_-]{20,}$/.test(tok) || !/^-?\d{3,20}$/.test(chat)) return json({ ok: false, error: 'yedekte Telegram bilgisi yok' });
  const n = Object.assign({ alarms: [], watch: [], opt: Object.assign({}, DEF_OPT) }, cfg || {}, { tgTok: tok, chat, at: Date.now() });
  await kvPut(env, 'cfg', n);
  return json({ ok: true, telegram: true, geri: 1 });
}
/* ---------- v5.4: PINE — GitHub'daki pine/ klasoru → TradingView hesabindaki "Gostergelerim" ---------- */
const PF = 'https://pine-facade.tradingview.com/pine-facade';
const GH = 'https://api.github.com/repos/dealerfaltiner2/yeni-terminal/contents/pine';
const PINE_RAW = 'https://raw.githubusercontent.com/dealerfaltiner2/yeni-terminal/main/pine/';
const PINE_FILES = ['ema9_vwap.pine', 'footprint_deneme.pine', 'pusula_footprint.pine'];   // GitHub API sınırına takılınca indirilecek dosyalar (pine/ klasörüne yeni dosya eklersen buraya da yaz)
async function pf(env, method, path, fields) {
  const init = { method, headers: { Cookie: cookieStr(env), Origin: 'https://www.tradingview.com', Referer: 'https://www.tradingview.com/', 'User-Agent': UA } };
  if (fields) { const fd = new FormData(); for (const k in fields) fd.append(k, fields[k]); init.body = fd; }
  const r = await fetch(PF + path, init);
  const t = await r.text();
  let j = null; try { j = JSON.parse(t); } catch {}
  return { status: r.status, json: j, text: t.slice(0, 400) };
}
function pineTitle(src) {
  const m = src.match(/^\s*(?:indicator|study|strategy|library)\s*\(\s*(?:title\s*=\s*)?["']([^"']{1,80})["']/m);
  return m ? m[1] : null;
}
async function pineUser(env) {
  const r = await fetch('https://www.tradingview.com/', { headers: { Cookie: cookieStr(env), 'User-Agent': UA } });
  const h = await r.text();
  const m = h.match(/"username":"([^"]+)"/);
  return m ? m[1] : null;
}
async function pineList(env) {
  const r = await pf(env, 'GET', '/list/?filter=saved');
  return Array.isArray(r.json) ? r.json.map(x => ({ id: x.scriptIdPart, name: x.scriptName, v: x.version })) : null;
}
// Kaydet: ayni isimde varsa uzerine yaz (save/next), yoksa yeni (save/new). Once derleme kontrolu.
async function pineSave(env, name, src, user) {
  const out = { name };
  const tr = await pf(env, 'POST', '/translate_light?user_name=' + encodeURIComponent(user || '') + '&v=3', { source: src });
  out.derleme = tr.json ? (tr.json.success ? 'ok' : ('HATA: ' + JSON.stringify(tr.json.reason || tr.json.result || tr.json).slice(0, 300))) : ('HTTP ' + tr.status + ' ' + tr.text.slice(0, 120));
  if (tr.json && tr.json.success === false) { out.ok = false; return out; }
  const list = await pineList(env) || [];
  const ex = list.find(x => x.name === name);
  let r;
  if (ex) r = await pf(env, 'POST', '/save/next/' + encodeURIComponent(ex.id) + '?allow_create_new=false&name=' + encodeURIComponent(name), { source: src });
  else r = await pf(env, 'POST', '/save/new/?name=' + encodeURIComponent(name) + '&allow_overwrite=true', { source: src });
  out.yol = ex ? 'save/next (üzerine yaz)' : 'save/new (yeni)';
  out.http = r.status;
  out.yanit = r.json ? JSON.stringify(r.json).slice(0, 300) : r.text.slice(0, 300);
  out.ok = r.status < 300 && !(r.json && r.json.success === false) && !(r.json && r.json.reason);
  return out;
}
const PINE_TEST = `//@version=6
indicator("Claude Test", overlay=true)
plot(ta.ema(close, 20), "EMA 20", color.orange, 2)
`;
async function pineTest(env) {
  const rapor = { adim1_kullanici: null, adim2_liste: null, adim3_kaydet: null };
  try { rapor.adim1_kullanici = await pineUser(env) || 'bulunamadı (çerez?)'; } catch (e) { rapor.adim1_kullanici = 'hata: ' + e.message; }
  try { const l = await pineList(env); rapor.adim2_liste = l ? (l.length + ' kayıtlı gösterge: ' + l.slice(0, 12).map(x => x.name).join(', ')) : 'liste alınamadı'; } catch (e) { rapor.adim2_liste = 'hata: ' + e.message; }
  try { rapor.adim3_kaydet = await pineSave(env, 'Claude Test', PINE_TEST, rapor.adim1_kullanici); } catch (e) { rapor.adim3_kaydet = 'hata: ' + e.message; }
  rapor.SONUC = rapor.adim3_kaydet && rapor.adim3_kaydet.ok ? 'BAŞARILI ✅ — TradingView → Göstergeler → Göstergelerim → "Claude Test"' : 'olmadı ❌ — bu ekranın görüntüsünü Claude\'a gönder';
  return json(rapor);
}
// GitHub pine/ klasorunu tara, degisenleri kaydet (cron + /pine-sync)
async function pineSync(env, force) {
  const r = await fetch(GH, { headers: { 'User-Agent': 'bist-tv', Accept: 'application/vnd.github+json' } });
  if (r.status === 404) return { ok: true, dosya: 0, not: 'pine klasörü yok' };
  let files;
  if (r.ok) files = (await r.json()).filter(f => f.type === 'file' && /\.pine$/i.test(f.name));
  else {
    // v14.33 (07.11): GitHub API Cloudflare'in paylaşılan IP'lerine saatlik sınır uyguluyor (403/429) → bilinen dosyaları ham adresten indir, içerik özetiyle değişikliği anla
    files = [];
    for (const name of PINE_FILES) {
      try {
        const rr = await fetch(PINE_RAW + name + '?t=' + Date.now(), { headers: { 'User-Agent': 'bist-tv' } });
        if (!rr.ok) continue;
        const src = await rr.text();
        const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(src));
        files.push({ name, path: 'pine/' + name, sha: 'raw:' + [...new Uint8Array(h)].slice(0, 12).map(x => x.toString(16).padStart(2, '0')).join(''), src });
      } catch (e) {}
    }
    if (!files.length) { if (env.BT) try { await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('pine_res', ?)").bind(JSON.stringify({ at: Date.now(), err: 'GitHub HTTP ' + r.status + ', ham dosya da alınamadı' })).run(); } catch (e) {} return { ok: false, err: 'GitHub HTTP ' + r.status }; }
  }
  const seen = await kvGet(env, 'pine_sha', {});
  const res = [];
  let user = null;
  for (const f of files.slice(0, 10)) {
    if (!force && (seen[f.path] === f.sha || seen['x:' + f.path] === f.sha)) continue; // basarili ya da ayni surumde zaten hata verdi
    const src = f.src != null ? f.src : await (await fetch(f.download_url, { headers: { 'User-Agent': 'bist-tv' } })).text();
    const name = pineTitle(src) || f.name.replace(/\.pine$/i, '');
    if (user == null) user = await pineUser(env) || '';
    const o = await pineSave(env, name, src, user);
    o.dosya = f.name; res.push(o);
    if (o.ok) { seen[f.path] = f.sha; delete seen['x:' + f.path]; } else seen['x:' + f.path] = f.sha;
  }
  if (res.length) await kvPut(env, 'pine_sha', seen);
  // v14.33: son senkron sonucu D1'de görünsün (yükleme doğrulaması için; yalnız iş olduğunda yazılır)
  if (res.length && env.BT) try { await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('pine_res', ?)").bind(JSON.stringify({ at: Date.now(), res: res.map(o => ({ dosya: o.dosya, name: o.name, ok: o.ok, derleme: o.derleme, yol: o.yol })) })).run(); } catch (e) {}
  return { ok: true, dosya: files.length, islenen: res };
}
/* ---------- v5.5: NABIZ geçmiş testi — dakikada bir hisse, sonuç D1 'bt' tablosuna ---------- */
async function btStep(env) {
  // Yalnız "yükselenler" araştırması (v2: 10:30 sonrası en yüksek/en düşük, +%3 zamanı, sabah oynaklığı).
  // Önceki testler (A/B notu, hafta, yarış) iptal edildi. Okuma bütçesi: hisse başına birkaç satır.
  if (!env.BT) return null;
  const doneRow = await env.BT.prepare("SELECT v FROM meta WHERE k = 'feat3_done'").first();
  const fdone = new Set(doneRow ? JSON.parse(doneRow.v) : []);
  const u100 = await env.BT.prepare("SELECT v FROM meta WHERE k = 'xu100'").first();
  if (!u100) return null;
  const G_SYMS = JSON.parse(u100.v);
  const fsym = G_SYMS.find(x => !fdone.has(x));
  if (!fsym) return null;
  if (fdone.size === 0) {
    for (const c of ['o10 INTEGER', 'o15 INTEGER', 'o20 INTEGER']) {
      try { await env.BT.prepare('ALTER TABLE feat ADD COLUMN ' + c).run(); } catch (e) {}
    }
  }
  fdone.add(fsym);
  await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('feat3_done', ?)").bind(JSON.stringify([...fdone])).run();
  let row = await env.BT.prepare('SELECT data FROM bars WHERE sym = ?').bind(fsym + '@15').first();
  if (!row) {
    const got = await fetchBarsTV(env, ['BIST:' + fsym], '15', 10000, 28000);
    const st = got['BIST:' + fsym];
    const bars = st ? [...st.m.values()].filter(v => v && v.length >= 5).sort((a, b) => a[0] - b[0]).map(v => [v[0], v[1], v[2], v[3], v[4], Math.round(v[5] || 0)]) : [];
    if (!bars.length) return fsym + ' mum yok';
    await env.BT.prepare('INSERT OR REPLACE INTO bars (sym,data,at) VALUES (?,?,?)').bind(fsym + '@15', JSON.stringify(bars), Date.now()).run();
    row = { data: JSON.stringify(bars) };
  }
  const ib = JSON.parse((await env.BT.prepare('SELECT data FROM bars WHERE sym = ?').bind('XU100@15').first()).data);
  const rows = riseRows(JSON.parse(row.data), ib);
  const st = env.BT.prepare('INSERT OR REPLACE INTO feat (sym,d,ret,rest,gap,r30,vr30,d1,d5,d20,dist,sq,vt,above,ir,i30,wd,hit,mfe,mae,t3,dd3,rng30,adr,o10,o15,o20) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
  for (let k = 0; k < rows.length; k += 50) await env.BT.batch(rows.slice(k, k + 50).map(r => st.bind(fsym, ...r)));
  return fsym + ' özellik ' + rows.length;
}
/* ---------- v5.6: ana cihaz (sahip) kilidi + bağlı cihazlar (D1: meta 'owner', tablo dev) ---------- */
// Sahip kodu D1'de durur → gerekirse Claude D1'den sıfırlayabilir. Kod yokken (ilk kurulum) eski davranış sürer.
const OWN_ROUTES = new Set(['dev-del', 'cfg-restore', 'sor-key', 'lab-karar', 'sigexit', 'yildiz-set', 'aisec-set', 'algirows-set', 'uyeler', 'sync', 'prefs', 'cron-test', 'pine-sync', 'pine-test', 'devices', 'dev-block', 'dev-ok', 'siglog', 'sig-eval', 'pair-create', 'push-sub', 'push-off', 'push-send', 'pos', 'paper-set', 'flow', 'derin', 'derin-list', 'kat7-set', 'mikro-set']);
// v6.8 YENİ CİHAZ ONAYI: ana cihaz belirlenmişse, onaylanmamış (ok=0) cihaz canlı veri / tarama / mum alamaz.
// Özellik eklendiğinde kayıtlı tüm cihazlar onaylı sayıldı. Ana cihaz kodu (own) gelen cihaz kendiliğinden onaylanır.
// Eski sürümler veri yollarında cihaz kimliği göndermiyor → DEV_GRACE tarihine kadar kimliksiz isteğe izin (güncelleme süresi).
const DEV_GRACE = Date.UTC(2026, 9, 6); // 6 Ekim 2026
const DATA_ROUTES = new Set(['sor', 'duyuru', 'lab', 'yildiz', 'algirows', 'bars', 'scan', 'tv-scan', 'news', 'status', 'test', 'sigstats', 'errlog', 'kap', 'midas', 'ecal', 'sigtoday', 'push-key', 'paper', 'sigsym', 'yorum', 'tedbir', 'kesif', 'endeks', 'aiyorum', 'aisec', 'haber', 'gece', 'rsi2', 'derin-now', 'kat7', 'derin-karne', 'mikro']);
const devCache = new Map();
let ownerCache = { v: undefined, at: 0 }, devReady = false;
async function ownerTok(env) {
  if (!env.BT) return null;
  if (ownerCache.v !== undefined && Date.now() - ownerCache.at < 60000) return ownerCache.v;
  const r = await env.BT.prepare("SELECT v FROM meta WHERE k = 'owner'").first();
  ownerCache = { v: r ? r.v : null, at: Date.now() };
  return ownerCache.v;
}
async function ownerClaim(env) {
  if (!env.BT) return json({ ok: false, error: 'D1 bağlaması (BT) yok' }, 500);
  ownerCache.v = undefined;
  if (await ownerTok(env)) return json({ ok: false, error: 'Ana cihaz zaten belirlenmiş. O cihazdaki kodu bu cihaza gir.' }, 403);
  const tok = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, '').slice(0, 40);
  const r = await env.BT.prepare("INSERT OR IGNORE INTO meta (k, v) VALUES ('owner', ?)").bind(tok).run();
  ownerCache.v = undefined;
  if (!r.meta || !r.meta.changes) return json({ ok: false, error: 'Ana cihaz zaten belirlenmiş.' }, 403);
  try { await devEnsure(env); await env.BT.prepare('UPDATE dev SET ok = 1').run(); devCache.clear(); } catch (e) {}
  return json({ ok: true, tok });
}
async function devEnsure(env) {
  if (devReady) return;
  await env.BT.prepare('CREATE TABLE IF NOT EXISTS dev (id TEXT PRIMARY KEY, name TEXT, ua TEXT, city TEXT, ver TEXT, app INTEGER, first INTEGER, last INTEGER, hits INTEGER, blocked INTEGER DEFAULT 0)').run();
  try { await env.BT.prepare('ALTER TABLE dev ADD COLUMN diag TEXT').run(); } catch (e) {} // v6.4: son bağlantı kapanmaları (teşhis)
  // v6.8: onay sütunu — ilk eklendiğinde mevcut tüm cihazlar onaylı sayılır (arkadaşlar etkilenmez)
  try { await env.BT.prepare('ALTER TABLE dev ADD COLUMN ok INTEGER DEFAULT 0').run(); await env.BT.prepare('UPDATE dev SET ok = 1').run(); } catch (e) {}
  devReady = true;
}
function uaShort(ua) {
  ua = ua || '';
  return /iPad/.test(ua) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Macintosh/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : /Linux/.test(ua) ? 'Linux' : 'diğer';
}
// Cihaz ziyaretini kaydet; '' (serbest) | 'blocked' (engelli) | 'wait' (onay bekliyor) döner.
// Hata olursa sessizce geçer (canlı veri asla sunucu hatası yüzünden kesilmez).
// v12.0: Telegram'dan giren sahip-dışı kullanıcı → ÜYE (dev.ok = 2; zaten onaylıysa/engelliyse dokunulmaz) + D1 'uye' listesi
async function devMember(env, id) {
  await devEnsure(env);
  const now = Date.now();
  await env.BT.prepare("INSERT INTO dev (id,name,ua,city,ver,app,first,last,hits,ok) VALUES (?,'','Telegram','','',0,?,?,0,2) ON CONFLICT(id) DO UPDATE SET ok = CASE WHEN dev.ok = 0 THEN 2 ELSE dev.ok END").bind(id, now, now).run();
  devCache.delete(id);
}
const UYE_SQL = 'CREATE TABLE IF NOT EXISTS uye (id INTEGER PRIMARY KEY, ad TEXT, kadi TEXT, grup INTEGER, first INTEGER, last INTEGER, n INTEGER)';
let uyeRef = false;
async function uyeAdd(env, u, grup, ref) {
  await env.BT.prepare(UYE_SQL).run();
  if (!uyeRef) { try { await env.BT.prepare('ALTER TABLE uye ADD COLUMN ref TEXT').run(); } catch (e) {} uyeRef = true; }   // v12.4: nereden geldi (davet / kanal)
  const now = Date.now(), ad = [u.first_name, u.last_name].filter(Boolean).join(' ').slice(0, 40), k = String(u.username || '').slice(0, 32);
  await env.BT.prepare('INSERT INTO uye (id,ad,kadi,grup,first,last,n,ref) VALUES (?,?,?,?,?,?,1,?) ON CONFLICT(id) DO UPDATE SET ad = excluded.ad, kadi = excluded.kadi, grup = excluded.grup, last = excluded.last, n = uye.n + 1').bind(u.id, ad, k, grup ? 1 : 0, now, now, ref || null).run();
}
async function uyeList(env) {
  try {
    await env.BT.prepare(UYE_SQL).run();
    const c = await env.BT.prepare('SELECT count(*) n, sum(first > ?) yeni FROM uye').bind(Date.now() - 7 * 864e5).first();
    const L = (await env.BT.prepare('SELECT ad, kadi, grup, first, last FROM uye ORDER BY first DESC LIMIT 30').all()).results || [];
    return json({ ok: true, toplam: c ? c.n : 0, hafta: c ? c.yeni || 0 : 0, list: L });
  } catch (e) { return json({ ok: false, error: String(e.message || e).slice(0, 100) }); }
}
// v11.7: Telegram'dan sahip girişi yapan cihazı onaylı kaydet
async function devApprove(env, id) {
  await devEnsure(env);
  const now = Date.now();
  await env.BT.prepare("INSERT INTO dev (id,name,ua,city,ver,app,first,last,hits,ok) VALUES (?,'Telegram (Pusula)','Telegram','','',0,?,?,0,1) ON CONFLICT(id) DO UPDATE SET ok = 1").bind(id, now, now).run();
  devCache.delete(id);
}
async function devTouch(request, env, url) {
  try {
    if (!env.BT) return '';
    await devEnsure(env);
    const own = await ownerTok(env);
    const isOwn = !!own && url.searchParams.get('own') === own;
    let id = String(url.searchParams.get('dev') || '').toLowerCase();
    const ua = request.headers.get('User-Agent') || '';
    if (!/^[a-z0-9]{8,32}$/.test(id)) {
      const ip = request.headers.get('CF-Connecting-IP') || '';
      const h = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(ip + '|' + ua));
      id = 'x' + [...new Uint8Array(h)].slice(0, 6).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    let name = String(url.searchParams.get('name') || '').replace(/[<>"'&]/g, '').trim().slice(0, 24);
    // 16.10: eski eşleştirmeden kalan motor adı → 'Ana sunucu' (motor her bağlandığında adı yeniden yazıyordu)
    if (name === 'İş bilgisayarı (motor)') name = 'Ana sunucu';
    const ver = String(url.searchParams.get('v') || (id[0] === 'x' ? 'eski' : '')).replace(/[^0-9a-z.]/gi, '').slice(0, 8);
    const cf = request.cf || {};
    const city = String(cf.city || cf.country || '').slice(0, 30);
    const now = Date.now();
    const dg = String(url.searchParams.get('dg') || '').replace(/[^0-9a-z:.\-]/gi, '').slice(0, 200);
    const r = await env.BT.prepare('INSERT INTO dev (id,name,ua,city,ver,app,first,last,hits,diag,ok) VALUES (?,?,?,?,?,?,?,?,1,?,?) ON CONFLICT(id) DO UPDATE SET name = CASE WHEN excluded.name <> \'\' THEN excluded.name ELSE dev.name END, ua = excluded.ua, city = excluded.city, ver = excluded.ver, app = excluded.app, last = excluded.last, hits = dev.hits + 1, diag = CASE WHEN excluded.diag <> \'\' THEN excluded.diag ELSE dev.diag END, ok = CASE WHEN excluded.ok = 1 THEN 1 ELSE dev.ok END RETURNING blocked, ok')
      .bind(id, name, uaShort(ua), city, ver, url.searchParams.get('app') === '1' ? 1 : 0, now, now, dg, isOwn ? 1 : 0).first();
    const st = !r ? '' : r.blocked ? 'blocked' : (own && !r.ok) ? 'wait' : (r.ok === 2 ? (pubOpen() ? 'uye' : 'kapali') : '');
    devCache.set(id, { st, at: Date.now() });
    return st;
  } catch (e) { return ''; }
}
// Veri yolları için hafif kontrol (yazma yok; sonuç 60 sn önbellekte).
async function devGate(env, url) {
  try {
    if (!env.BT) return '';
    const own = await ownerTok(env);
    if (!own || url.searchParams.get('own') === own) return '';
    const id = String(url.searchParams.get('dev') || '').toLowerCase();
    if (!/^[a-z0-9]{8,32}$/.test(id)) return Date.now() < DEV_GRACE ? '' : 'wait';
    const c = devCache.get(id);
    if (c && Date.now() - c.at < 60000) return c.st;
    await devEnsure(env);
    const r = await env.BT.prepare('SELECT blocked, ok FROM dev WHERE id = ?').bind(id).first();
    const st = !r ? 'wait' : r.blocked ? 'blocked' : r.ok === 2 ? (pubOpen() ? 'uye' : 'kapali') : r.ok ? '' : 'wait';
    if (devCache.size > 500) devCache.clear();
    devCache.set(id, { st, at: Date.now() });
    return st;
  } catch (e) { return ''; }
}
const DEV_MSG = { blocked: 'bu cihaz engellendi', wait: 'bu cihaz ana cihazın onayını bekliyor', kapali: KAPALI_MSG };
async function devices(env) {
  await devEnsure(env);
  const r = await env.BT.prepare('SELECT id,name,ua,city,ver,app,first,last,hits,blocked,ok FROM dev ORDER BY last DESC LIMIT 100').all();
  return json({ ok: true, now: Date.now(), list: r.results || [] });
}
async function devBlock(env, url) {
  await devEnsure(env);
  const id = String(url.searchParams.get('id') || '').toLowerCase();
  if (!/^[a-z0-9]{7,32}$/.test(id)) return json({ ok: false, error: 'geçersiz cihaz' }, 400);
  await env.BT.prepare('UPDATE dev SET blocked = ? WHERE id = ?').bind(url.searchParams.get('b') === '1' ? 1 : 0, id).run();
  devCache.delete(id);
  return json({ ok: true });
}
// v16.14 (29.12, Fatih: 'eski bağlı cihazları silme olmuyor'): cihaz kaydını siler (yalnız ana cihaz). Motor ve isteği yapan cihazın kendisi silinmez.
// Silinen cihaz yeniden açılırsa yeni cihaz gibi onay bekler.
async function devDel(env, url) {
  await devEnsure(env);
  const id = String(url.searchParams.get('id') || '').toLowerCase();
  if (!/^[a-z0-9]{7,32}$/.test(id)) return json({ ok: false, error: 'geçersiz cihaz' }, 400);
  if (id.startsWith('motor')) return json({ ok: false, error: 'ana sunucu (motor) silinemez' }, 400);
  if (id === String(url.searchParams.get('dev') || '').toLowerCase()) return json({ ok: false, error: 'kullandığın cihaz silinemez' }, 400);
  const r = await env.BT.prepare('DELETE FROM dev WHERE id = ?').bind(id).run();
  devCache.delete(id);
  return json({ ok: true, silindi: (r.meta && r.meta.changes) || 0 });
}
async function devOk(env, url) {
  await devEnsure(env);
  const id = String(url.searchParams.get('id') || '').toLowerCase();
  if (!/^[a-z0-9]{7,32}$/.test(id)) return json({ ok: false, error: 'geçersiz cihaz' }, 400);
  await env.BT.prepare('UPDATE dev SET ok = ? WHERE id = ?').bind(url.searchParams.get('b') === '0' ? 0 : 1, id).run();
  devCache.delete(id);
  return json({ ok: true });
}
async function tvToken(env) {
  const token = await getAuth(env);
  const ok = token !== 'unauthorized_user_token';
  return json({ ok, token: ok ? token : '', err: ok ? null : authCache.err });
}

// (eski yol, geriye uyumluluk) Telefonun bağlantısı hemen kabul edilir; TradingView bağlantısı arkada kurulur.
// v5.1: veri ayrıştırılmadan olduğu gibi aktarılır (işlemci limiti aşılmasın diye).
// Kalp atışlarını (heartbeat) terminal kendisi yanıtlar.
function stripAuth(raw) {
  if (!raw.includes('set_auth_token')) return raw;
  return parse(raw).filter(p => !p.includes('"set_auth_token"')).map(frame).join('');
}
function relay(env, ctx) {
  const [client, server] = Object.values(new WebSocketPair());
  server.accept();
  let tv = null;
  let closed = false;
  const queue = [];

  const kapat = () => {
    if (closed) return;
    closed = true;
    try { if (tv) tv.close(); } catch {}
    try { server.close(); } catch {}
  };

  server.addEventListener('message', e => {
    const raw = stripAuth(txt(e.data));
    if (!raw) return;
    if (tv) { try { tv.send(raw); } catch {} }
    else if (queue.length < 300) queue.push(raw);
  });
  server.addEventListener('close', kapat);
  server.addEventListener('error', kapat);

  const baglan = (async () => {
    try {
      const [conn, token] = await Promise.all([openTV(env), getAuth(env)]);
      if (closed) { try { conn.ws.close(); } catch {} return; }
      const ws = conn.ws;
      ws.addEventListener('message', e => { try { server.send(e.data); } catch {} });
      ws.addEventListener('close', kapat);
      ws.addEventListener('error', kapat);
      ws.send(msg('set_auth_token', [token]));
      for (const raw of queue.splice(0)) ws.send(raw);
      tv = ws;
    } catch (e) {
      try { server.send(msg('proxy_error', [String((e && e.message) || e)])); } catch {}
      kapat();
    }
  })();
  if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(baglan);

  return new Response(null, { status: 101, webSocket: client });
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === 'OPTIONS') return new Response(null, { headers: CORS });
    const parts = url.pathname.split('/').filter(Boolean);
    const isWS = (request.headers.get('Upgrade') || '').toLowerCase() === 'websocket';

    if (parts[0] === 'echo' && !isWS) return new Response('OK', { headers: CORS });
    // v7.4: iş bilgisayarı kurulumu — anahtarsız, tek kullanımlık eşleştirme kodu ile ayarları bir kez alır
    if (parts[0] === 'pair' && parts.length === 1 && request.method === 'POST' && env.BT) return pairUse(request, env, json);
    // v11.7: Telegram mini uygulaması girişi — anahtarsız, Telegram imzasıyla
    // v12.2: bota gelen özel mesajlar (Telegram webhook, imza başlığıyla) → hoş geldin + Pusula'yı aç düğmesi
    if (parts[0] === 'tgbot' && parts.length === 1 && request.method === 'POST') return tgBotUpdate(request, env, { kvGet });
    if (parts[0] === 'tgauth' && parts.length === 1 && request.method === 'POST' && env.BT) return tgAuth(request, env, { json, kvGet, ownerTok, errAdd, devApprove, devMember, uyeAdd });

    let route;
    if (env.ACCESS_KEY && parts[0] === env.ACCESS_KEY) route = parts.slice(1).join('/');
    else if (env.ACCESS_KEY && url.searchParams.get('k') === env.ACCESS_KEY) route = parts.join('/');
    else return json({ error: 'yetkisiz — anahtar eksik veya yanlış' }, 401);

    if (isWS) {
      if (route === 'ws-echo') return echoWS();
      // v6.8: iki yol da cihaz kontrolünden geçer (eski 'relay' yolu arka kapı olmasın)
      const dst = await devTouch(request, env, url);
      // v12.0 ÜYE (dev.ok = 2, Telegram'dan giren herkes): canlı akış SAHİBİN TradingView oturumu OLMADAN açılır → TradingView 15 dk gecikmeli verir
      if (dst === 'uye') return url.searchParams.get('direct') === '1' ? pipeTV(env, true) : json({ error: 'üye sürümü yalnız doğrudan akışla çalışır' }, 403);
      if (dst) return json({ error: DEV_MSG[dst] }, 403);
      if (url.searchParams.get('direct') === '1') return pipeTV(env);
      return relay(env, ctx);
    }

    if (OWN_ROUTES.has(route)) {
      const o = await ownerTok(env);
      if (o && url.searchParams.get('own') !== o) return json({ ok: false, error: 'Bu işlem yalnız ana cihazdan yapılabilir' }, 403);
    }
    let anon = false;
    if (DATA_ROUTES.has(route)) {
      const g = await devGate(env, url);
      if (g === 'uye') anon = true;   // v12.0: üye → veri yolları oturumsuz (gecikmeli)
      else if (g) return json({ ok: false, error: DEV_MSG[g], err: DEV_MSG[g], wait: g === 'wait' }, 403);
    }

    switch (route) {
      case '': return new Response('OK', { headers: CORS });
      case 'owner-claim': if (request.method === 'POST') return ownerClaim(env); break;
      case 'owner-check': { const o = await ownerTok(env); return json({ ok: true, claimed: !!o, owner: !!o && url.searchParams.get('own') === o }); }
      case 'hello': {
        const st = await devTouch(request, env, url);
        if (!st && url.searchParams.get('bot') === '1') { const o = await ownerTok(env); if (o && url.searchParams.get('own') === o) await botBeat(env); }
        return json({ ok: true, blocked: st === 'blocked', wait: st === 'wait', uye: st === 'uye', bot: env.BT ? await botAlive(env) : false });
      }
      case 'kap': return kapList(env, url, json);
      case 'sor-key': return sorKeyRoute(request, env, json);   // v15.32 yapay zekâ anahtarı (yalnız sahip; şifreli)
      case 'sor': { const o = await ownerTok(env); return sorRoute(request, env, json, { anon, own: !!o && url.searchParams.get('own') === o, dev: url.searchParams.get('dev') }); }   // v15.31 Pusula'ya Sor (Gemini → Groq → Gemma; yalnız okur)
      case 'aiyorum': return aiYorumRoute(request, env, json, anon);   // v14.13 Pusula yorumu (Workers AI, ücretsiz kota; terminalin hesapladığı sayılarla)
      case 'endeks': return endeksRoute(env, json);   // v14.12 güncel BIST 100 / BIST 30 üyeleri (meta idx_list, 30 dk bellek)
      case 'kesif': return json(await kesifData(env));   // v13.0 Keşfet hazır listeleri (30 dk ortak önbellek)
      case 'sigstats': return json(await sigStats(env));
      case 'sigtoday': return json(anon ? { ok: true, at: Date.now(), list: [], uye: 1 } : await sigToday(env, url.searchParams.get('src'), url.searchParams.get('d')));   // v12.2: üyeye canlı sinyal listesi yok
      case 'sigsym': return json(await sigSym(env, url.searchParams.get('s')));
      // v8.7 CLAUDE PİYASA YORUMU — yorumları zamanlanmış Claude görevi doğrudan D1 'yorum' tablosuna yazar (anahtar gerekmez); terminal buradan okur.
      case 'yorum': { try { await env.BT.prepare('CREATE TABLE IF NOT EXISTS yorum (id INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER, slot TEXT, txt TEXT)').run(); const r = await env.BT.prepare('SELECT t, slot, txt FROM yorum ORDER BY t DESC LIMIT 8').all(); return json({ ok: true, list: r.results || [] }); } catch (e) { return json({ ok: false, error: String(e.message || e).slice(0, 100) }); } }
      case 'pos': return posRoute(request, env, json);
      case 'paper': case 'paper-set': return paperRoute(route, request, env, json);
      case 'tvalert': return tvAlertHook(request, env, json);   // 09.11 TradingView alarm webhook'u
      case 'duyuru': return duyuruRoute(env, json);   // v15.20 Duyurular
      case 'yildiz': case 'yildiz-set': return yildizRoute(route, request, env, json);   // v14.39 ⭐ yıldız ayarları
      case 'push-key': case 'push-sub': case 'push-off': case 'push-send': return pushRoute(route, request, env, url, json);
      case 'errlog': if (request.method === 'POST') return errLogRoute(request, env, url, json); break;
      case 'devices': return devices(env);
      case 'uyeler': return uyeList(env);
      case 'dev-block': return devBlock(env, url);
      case 'dev-ok': return devOk(env, url);
      case 'dev-del': return devDel(env, url);
      case 'pair-create': if (request.method === 'POST') return pairCreate(request, env, json); break;
      case 'siglog': if (request.method === 'POST') return sigLog(request, env, url, json); break;
      case 'algirows-set': if (request.method === 'POST') return algiRowsSet(request, env, json); break;   // v14.10
      case 'sigexit': if (request.method === 'POST') return sigExitSet(request, env, json); break;   // v14.48b yıldızlı: göstergenin merdiven çıkışı
      case 'algirows': return algiRowsGet(env, json, anon);
      case 'aisec-set': if (request.method === 'POST') return aisecSet(request, env, json); break;   // v14.16 Yapay zekâ seçtikleri
      case 'aisec': return aisecGet(env, json, anon);
      case 'lab': case 'lab-karar': return labRoute(route, request, env, json, anon);   // v15.4 Araştırma laboratuvarı (sağlamlık tablosu + haftalık rapor + sürüm defteri)
      case 'haber': return haberRoute(env, json, anon);   // v14.19 Haber Merkezi
      case 'gece': return geceRoute(env, json, anon);   // v14.23 Gece Kuşu
      case 'rsi2': return rsi2Route(env, json, anon);   // v15.19 RSI2 Dönüş (deneme)
      case 'flow': return flowRoute(request, env, url, json);
      case 'derin': return derinPost(request, env, url, json);   // 09.11 MatriksIQ derinlik robotu · v15.21 + özet meta 'derin_now'
      case 'derin-list': return derinList(env);   // v15.21 robotun izleyeceği hisseler (düz metin, virgüllü)
      case 'derin-now': return derinNow(env, json, anon);
      case 'derin-karne': return derinKarne(env, json, anon);   // v15.24 derinlik karnesi (Algı, 01.12'den beri)
      case 'mikro-set': if (request.method === 'POST') return mikroSet(request, env, json); break;   // v15.26 ev PC mikro motor durumu
      case 'mikro': return mikroGet(env, json, anon);   // v15.26 mikro motor durumu
      case 'kat7-set': if (request.method === 'POST') return kat7Set(request, env, json); break;   // v15.22 Katmanlı EMA v7 açık işlemler
      case 'kat7': return kat7Get(env, json, anon);   // v15.21 son derinlik özeti (Algı notu)
      case 'sig-eval': return json(url.searchParams.get('sum') === '1' ? await sigSummary(env, tgSend, kvGet, esc, nf, true) : await sigEval(env, fetchBarsTV, tgSend, kvGet, esc, nf));
      case 'test': return test(env, url);
      case 'bars': return bars(env, url, anon);
      case 'news': return news(url);
      case 'status': return status(env);
      case 'sync': if (request.method === 'POST') return sync(request, env); break;
      case 'cron-test': {
        const r = await cron(env, url.searchParams.get('force') === '1');
        if (url.searchParams.get('tg') === '1') { const cfg = await kvGet(env, 'cfg', null); r.telegramTest = await tgSend(cfg, '🛰 <b>Sunucu testi</b> — bist-tv v5.2 çalışıyor · ' + trNow().hm); }
        return json(r);
      }
      case 'tv-test': return tvTest(env);
      case 'tv-login': return json({ ok: true, session: 'worker' });
      case 'tv-token': {
        const st = await devTouch(request, env, url);
        if (st === 'uye') return json({ ok: false, token: '', uye: 1, err: 'üye sürümü: fiyatlar 15 dakika gecikmeli' });
        if (st) return json({ ok: false, token: '', err: DEV_MSG[st], wait: st === 'wait' });
        return tvToken(env);
      }
      case 'prefs': return prefs(request, env);
      case 'cfg-restore': return cfgRestore(env);
      case 'pine-test': return pineTest(env);
      case 'pine-sync': return json(await pineSync(env, url.searchParams.get('force') === '1'));
      case 'tv-scan': return tvScan(request, env, anon);
      case 'midas': return midasProxy();
      case 'ecal': return ecalRoute(env, json);
      case 'tedbir': return tedbirRoute(env, json);
      case 'set-syms': return json({ ok: true });
      case 'pull': return json({});
      case 'scan': if (request.method === 'POST') return scan(request, env, url, anon); break;
    }
    return json({ error: 'bilinmeyen yol: /' + route }, 404);
  },
  async scheduled(event, env, ctx) {
    // 14.10 BÖLÜNDÜ: ücretsiz planda her ÇALIŞMA 10 ms işlemci alır. 12–14.10 akşamları alarm/KAP/karne aynı çalışmada olduğu için
    // KAP ve karne her dakika işlemci sınırında kesildi (karne ölçülmedi, rapor gitmedi). Artık üç ayrı zamanlayıcı (wrangler.jsonc):
    //   '* * * * *'    = ana iş (alarm/radar, duyuru, motor bekçisi, tavan, pozisyon, geçmiş test, takvim, KAP geçmişi) → meta 'cron_hb'
    //   '*/2 * * * *'    = KAP (+ sabah özeti), çift dakikalar                                                 → meta 'cron_hb_kap'
    //   '1-59/2 * * * *' = karne ölçümü (seans dışı) + haftalık rapor, tek dakikalar                          → meta 'cron_hb_sig'
    // 14.10 gece: ilk sürümde '*/1' ve '0-59' kullanılmıştı — '* * * * *' ile AYNI zamanlama oldukları için Cloudflare hiç tetiklemedi
    // (cron_hb_kap / cron_hb_sig hiç yazılmadı). Artık zamanlamalar gerçekten farklı.
    // Yardımcı zamanlayıcı son 3 dakikada çalışmadıysa (ör. Cloudflare tetiklemediyse) ana iş onun işini eskisi gibi kendisi yapar.
    const CR_KAP = '*/2 * * * *', CR_SIG = '1-59/2 * * * *';
    const hbk = (k, st) => env.BT.prepare('INSERT OR REPLACE INTO meta (k, v) VALUES (?, ?)').bind(k, Date.now() + ' ' + trNow().hm + ' ' + st).run().catch(() => {});
    // Dakikalık iş. Sıra (01.10): alarm/radar (cron) → duyuru → KAP → karne ölçümü (seans dışı) → geçmiş test.
    // Ücretsiz planda tüm çalışma 10 ms işlemci paylaşır; hafif ve zamana duyarlı işler önce.
    // Teşhis: meta 'cron_hb' = son çalışmanın saati + ulaştığı adım (iş yarıda kesilirse nerede kaldığı görünür).
    const hb = async st => { try { await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('cron_hb', ?)").bind(trNow().hm + ' ' + st).run(); } catch (e) {} };
    const kapJob = async () => {
      // KAP: dakikada bir, her gün (gece gelenler sabah 09:30 özetinde). 01.10: karneden ÖNCE — zamana duyarlı ve hafif;
      // karne ölçümü ağırlaşıp çalışmayı yarıda kestirse bile haberler gecikmesin. Sabah özeti ayrı korumada (KAP sitesi çökse de gider).
      let kr = null, mr = null;
      // 12.10 SİGORTA: KAP adımı üst üste 3 kez yarıda kesildiyse (meta 'kap_kill' sayacı, adım bitince silinir) KAP yalnız 5 dakikada bir denenir;
      // arada karne, tavan, rapor ve diğer işler çalışmaya devam eder (12.10 akşamı KAP takılınca karne raporu hiç gitmemişti).
      let kk = 0; try { const r = await env.BT.prepare("SELECT v FROM meta WHERE k = 'kap_kill'").first(); kk = r ? +r.v || 0 : 0; } catch (e) {}
      const kapSkip = kk >= 3 && new Date().getUTCMinutes() % 5 !== 0;
      if (kk === 3 && !kapSkip) await errAdd(env, 'sunucu', 'toparlama', 'KAP adımı 3 kez yarıda kesildi, 5 dakikada bir deneniyor', 'kapPoll');
      if (!kapSkip) try {
        try { await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('kap_kill', ?)").bind(String(kk + 1)).run(); } catch (e) {}
        kr = await kapPoll(env, { UA, tgSend, kvGet, esc, scanRaw, pushSend });
        try { await env.BT.prepare("DELETE FROM meta WHERE k = 'kap_kill'").run(); } catch (e) {}
        if (kr && kr.yeni) await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('kap_st', ?)").bind(JSON.stringify({ at: Date.now(), yeni: kr.yeni, telegram: kr.telegram })).run();
        if (kr && kr.hab && kr.hab.length) try { await haberFromKap(env, { UA, tgSend, kvGet, esc }, kr.hab); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'haber (KAP): ' + String(e && e.message || e).slice(0, 200), 'haberFromKap'); }   // v14.19
        if (pubOpen() && kr && kr.pub && kr.pub.length) try { await kanalKap(env, { kvGet, esc }, kr.pub); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'kanal KAP: ' + String(e && e.message || e).slice(0, 200), 'kanalKap'); }   // v12.5
      } catch (e) { try { await env.BT.prepare("DELETE FROM meta WHERE k = 'kap_kill'").run(); } catch (e2) {} await errAdd(env, 'sunucu', 'hata', 'KAP: ' + String(e && e.message || e).slice(0, 200), 'kapPoll'); try { await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('kap_err', ?)").bind(new Date().toISOString() + ' ' + String(e && e.message || e).slice(0, 300)).run(); } catch {} }
      try { mr = await kapMorning(env, { tgSend, kvGet, esc }); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'KAP sabah özeti: ' + String(e && e.message || e).slice(0, 200), 'kapMorning'); }
      try { const n = (kr && kr.telegram || 0) + (mr && mr.ozet ? 1 : 0); if (n) { const st = await kvGet(env, 'st', {}); if (st.cnt) { st.cnt.kap = (st.cnt.kap || 0) + n; await kvPut(env, 'st', st); } } } catch (e) {}
    };
    const sigJob = async () => {
      // v14.19 HABER MERKEZİ: TCMB + Anadolu Ajansı RSS, her 2 dakikada (seans içinde de) — karne ölçümünden ÖNCE, hafif
      try { await haberPoll(env, { UA, tgSend, kvGet, esc }); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'haber: ' + String(e && e.message || e).slice(0, 200), 'haberPoll'); }
      const T = trNow(); const inSess = T.wd >= 1 && T.wd <= 5 && T.m >= 590 && T.m < 1095;
      if (!inSess) {
        const t0 = Date.now(); let sr;
        try { sr = await sigEval(env, fetchBarsTV, tgSend, kvGet, esc, nf); } catch (e) { sr = { hata: String(e && e.message || e).slice(0, 200) }; await errAdd(env, 'sunucu', 'hata', 'karne: ' + sr.hata, 'sigEval'); }
        try { await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('sig_st', ?)").bind(new Date().toISOString() + ' ' + (Date.now() - t0) + 'ms ' + JSON.stringify(sr ?? null).slice(0, 300)).run(); } catch (e) {}
        try { await weeklySummary(env, tgSend, kvGet, esc, pushSend); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'haftalık rapor: ' + String(e && e.message || e).slice(0, 150), 'weeklySummary'); }
        // günlük karne gittiyse iPhone'a kısa haber (bir kez)
        try { const T = trNow(); const ss = await env.BT.prepare("SELECT v FROM meta WHERE k = 'sigsum'").first(), sp = await env.BT.prepare("SELECT v FROM meta WHERE k = 'sigsum_push'").first();
          if (ss && ss.v === T.day && (!sp || sp.v !== T.day)) { await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('sigsum_push', ?)").bind(T.day).run(); await pushSend(env, { cat: 'rapor', title: '📊 Günün karnesi hazır', body: 'Ayrıntılar Telegram\'da ve Pusula → Karne\'de.', url: './', tag: 'karne' + T.day }, 3); } } catch (e) {}
      }
    };
    if (event && event.cron === CR_KAP) { ctx.waitUntil((async () => { await hbk('cron_hb_kap', '1-başladı'); await kapJob(); await hbk('cron_hb_kap', '2-bitti'); })()); return; }
    if (event && event.cron === CR_SIG) { ctx.waitUntil((async () => { await hbk('cron_hb_sig', '1-başladı'); await sigJob(); await hbk('cron_hb_sig', '2-bitti'); })()); return; }
    // Beklenmeyen bir zamanlayıcı ifadesi gelirse ana iş İKİNCİ KEZ çalışmasın (çift Telegram/radar olmasın); yalnız iz bırak.
    if (event && event.cron && event.cron !== '* * * * *') { ctx.waitUntil(hbk('cron_unknown', String(event.cron).slice(0, 40))); return; }
    ctx.waitUntil((async () => {
      await hb('1-başladı');
      // yardımcılar canlı mı? (meta PK ile 2 satır)
      let kapAlive = false, sigAlive = false;
      try { const rs = (await env.BT.prepare("SELECT k, v FROM meta WHERE k IN ('cron_hb_kap', 'cron_hb_sig')").all()).results || [];
        for (const r of rs) { const ok = Date.now() - (parseInt(r.v, 10) || 0) < 180e3; if (r.k === 'cron_hb_kap') kapAlive = ok; else sigAlive = ok; } } catch (e) {}
      try { await cron(env); }
      catch (e) { await errAdd(env, 'sunucu', 'hata', 'cron: ' + String(e && e.message || e), 'alarm/radar'); try { const st = await kvGet(env, 'st', {}); st.err = 'cron: ' + (e && e.message || e); st.lastRun = Date.now(); await kvPut(env, 'st', st); } catch {} }
      await hb('2-alarm/radar bitti');
      try { await tgHookEnsure(env, { kvGet }); } catch (e) {}   // v12.2: bot karşılama webhook'u (bir kez; sonra bellekte atlanır)
      // v12.4: herkese açık kanal — sabah 09:35 / akşam 18:30 bilgi mesajı (pencere dışında okuma yok)
      try { await kanalOnce(env, { kvGet, esc }); } catch (e) {}
      if (pubOpen()) {   // v14.7: herkese açık sürüm kapalıyken kanala zamanlanmış paylaşım yok
      try { await kanalLinks(env, { kvGet }); } catch (e) {}   // v12.10 adlı davet bağlantıları (yalnız istek varsa)
      try { await kanalWeek(env, { kvGet, esc, fetchBarsTV }); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'kanal hafta: ' + String(e && e.message || e).slice(0, 200), 'kanalWeek'); }
      try { await kanalAm(env, { kvGet, esc }); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'kanal sabah: ' + String(e && e.message || e).slice(0, 200), 'kanalAm'); }
      try { await kanalPm(env, { kvGet, esc }); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'kanal akşam: ' + String(e && e.message || e).slice(0, 200), 'kanalPm'); }
      }
      // v6.8: TEK SEFERLİK DUYURU — D1 meta k='announce' varsa Telegram'a gönderilir; başarıda satır silinir.
      // Gönderilemezse (token geçersiz vb.) ayarlar sunucuya yeniden kaydedilince (cfg.at değişince) tekrar denenir; en çok 20 deneme.
      try {
        const an = await env.BT.prepare("SELECT v FROM meta WHERE k = 'announce'").first();
        if (an && an.v) {
          const cfg = await kvGet(env, 'cfg', null);
          const sr = await env.BT.prepare("SELECT v FROM meta WHERE k = 'announce_n'").first();
          const s = sr ? JSON.parse(sr.v) : { n: 0, at: -1 };
          const cat = cfg ? cfg.at || 0 : 0;
          if (!sr || cat !== s.at) {
            // v11.10: duyuru JSON olabilir {t: metin, kb: düğmeler, pin: 1} — düğmeli mesaj + (bot yetkiliyse) gruba sabitleme
            let A = null; try { if (an.v.trim().startsWith('{')) A = JSON.parse(an.v); } catch (e) {}
            let r;
            // v13.6: {photos: [url…], t: albüm altyazısı, bt: düğmeli kısa mesaj, kb} → albüm + (varsa) düğmeli mesaj
            if (A && Array.isArray(A.photos) && A.photos.length) {
              const media = A.photos.slice(0, 10).map((u, i) => Object.assign({ type: 'photo', media: String(u) }, i === 0 && A.t ? { caption: String(A.t).slice(0, 1024), parse_mode: 'HTML' } : {}));
              try { r = await (await fetch('https://api.telegram.org/bot' + cfg.tgTok + '/sendMediaGroup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: cfg.chat, media }), signal: AbortSignal.timeout(10000) })).json(); } catch (e) { r = { ok: false, error: String(e.message || e) }; }
              if (r && r.ok && A.bt) await tgSend(cfg, A.bt, A.kb || null);
            } else if (A && A.poll && A.poll.q && Array.isArray(A.poll.o) && A.poll.o.length >= 2) {
              // v14.6 (22.10, Fatih: 'telegrama sor, anket yap'): {t: önce giden açıklama (isteğe bağlı), poll: {q: soru ≤300, o: [seçenek ≤100] (2–10), multi: 1, anon: 1}}
              if (A.t) await tgSend(cfg, A.t, A.kb || null);
              const body = { chat_id: cfg.chat, question: String(A.poll.q).slice(0, 300), options: A.poll.o.slice(0, 10).map(x => ({ text: String(x).slice(0, 100) })), is_anonymous: !!A.poll.anon, allows_multiple_answers: !!A.poll.multi };
              try { const j = await (await fetch('https://api.telegram.org/bot' + cfg.tgTok + '/sendPoll', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(10000) })).json();
                r = j.ok ? { ok: true, id: j.result && j.result.message_id, poll: j.result && j.result.poll && j.result.poll.id } : { ok: false, error: j.description || 'anket gönderilemedi' }; } catch (e) { r = { ok: false, error: String(e.message || e) }; }
            } else r = A ? await tgSend(cfg, A.t, A.kb || null) : await tgSend(cfg, an.v);
            if (A && A.pin && r.ok && r.id) { try { const pr = await fetch('https://api.telegram.org/bot' + cfg.tgTok + '/pinChatMessage', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: cfg.chat, message_id: r.id, disable_notification: true }) }).then(x => x.json()); r.pin = pr.ok ? 'sabitlendi' : (pr.description || 'sabitlenemedi'); } catch (e) { r.pin = 'sabitlenemedi'; } }
            s.n++; s.at = cat;
            if (r.ok || s.n >= 20) await env.BT.prepare("DELETE FROM meta WHERE k IN ('announce', 'announce_n')").run();
            else await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('announce_n', ?)").bind(JSON.stringify(s)).run();
            await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('announce_res', ?)").bind(new Date().toISOString() + ' ' + JSON.stringify(r).slice(0, 200)).run();
          }
        }
      } catch (e) {}
      if (!kapAlive) await kapJob();
      try { await botWatch(env, tgSend, kvGet); } catch (e) {}
      try { await mktClose(env, { scanRaw }); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'kapanış özeti: ' + String(e && e.message || e).slice(0, 150), 'mktClose'); }   // v10.8: karne mesajının piyasa bölümü
      try { await tavanScan(env, { scanRaw, sigAdd, tgSend, kvGet, esc, pushSend }); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'tavan takibi: ' + String(e && e.message || e).slice(0, 150), 'tavanScan'); }
      // v14.47 (10.11, Fatih: 'tavanı kaldır komple'): tavan sakin açılış (tavan6) KAPALI — tavanOpen çağrılmaz.
      try { const gr = await geceStep(env, { scanRaw, tgSend, kvGet, esc }); if (gr) await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('gece_st', ?)").bind(new Date().toISOString() + ' ' + JSON.stringify(gr)).run(); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'gece kuşu: ' + String(e && e.message || e).slice(0, 150), 'geceStep'); }   // v14.23
      try { const rr = await rsi2Step(env, { scanRaw, tgSend, kvGet, esc, fetchBarsTV }); if (rr) await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('rsi2_st', ?)").bind(new Date().toISOString() + ' ' + JSON.stringify(rr)).run(); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'RSI2: ' + String(e && e.message || e).slice(0, 150), 'rsi2Step'); }   // v15.19
      try { await posWatch(env, { scanRaw, kvGet, tgSend, esc, pushSend }); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'pozisyon asistanı: ' + String(e && e.message || e).slice(0, 150), 'posWatch'); }
      await hb('3-KAP bitti');
      if (!sigAlive) { await sigJob(); await hb('4-karne bitti'); }
      // NABIZ/özellik geçmiş testi: seans DIŞINDA (ağır iş en sona)
      const T = trNow(); const inSess = T.wd >= 1 && T.wd <= 5 && T.m >= 590 && T.m < 1095;
      if (!inSess) { try { await btStep(env); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'btStep: ' + String(e && e.message || e).slice(0, 200), 'btStep'); } }
      try { await ecalPoll(env, UA); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'ekonomik takvim: ' + String(e && e.message || e).slice(0, 150), 'ecal'); }
      try { await probe(env, scanRaw, UA, fetchBarsTV); } catch (e) {}
      try { await kaphStep(env, UA); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'KAP geçmişi: ' + String(e && e.message || e).slice(0, 150), 'kaphStep'); }
      // v14.3: EMA hedef merdiveni araştırması (bir kerelik, seans dışında, meta 'emar_on'='1' iken dakikada 1 hisse)
      if (!inSess && !(T.wd >= 1 && T.wd <= 5 && T.m >= 560 && T.m < 1100)) { try { const er = await emarStep(env, fetchBarsTV); if (er) await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('emar_last', ?)").bind(JSON.stringify({ at: Date.now(), ...er })).run(); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'EMA araştırması: ' + String(e && e.message || e).slice(0, 150), 'emarStep'); }
        try { const g1 = await gunlukStep(env, fetchBarsTV); if (g1) await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('gunluk_last', ?)").bind(JSON.stringify({ at: Date.now(), ...g1 })).run(); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'günlük arşiv: ' + String(e && e.message || e).slice(0, 150), 'gunlukStep'); }   // v14.26
        try { const e2 = await emar2Step(env, fetchBarsTV); if (e2) await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('emar2_last', ?)").bind(JSON.stringify({ at: Date.now(), ...e2 })).run(); } catch (e) { await errAdd(env, 'sunucu', 'hata', 'EMA 20 araştırması: ' + String(e && e.message || e).slice(0, 150), 'emar2Step'); }   // v14.9
      }
      await hb('5-tamam');
    })());
  }
};
