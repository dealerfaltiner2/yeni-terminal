// MİKRO MOTOR SUNUCUSU (v15.26, 02.12; bağlam anahtarı düzeltmesi 10:25) — ev bilgisayarında, 127.0.0.1:47130. Gözetmen (bot.js) başlatır, kapanırsa yeniden açar.
// MatriksIQ robotu (PusulaDerinlik v4) saniyede bir POST /tick → adapters/matriks.mjs → engine.mjs (aday → teyit).
//  • KAYIT: değişen her defter görüntüsü günlük dosyaya (BistMotor\derin\YYYY-MM-DD.jsonl.gz) — 2 hafta sonra araştırma bu kayıttan yapılır.
//  • SİNYAL: teyit edilen aday → Pusula sunucusu /siglog (src 'mikro', karne ölçer). Telegram YOK (deneme).
//  • DURUM: GET /durum (yerel) ve 2 dk'da bir sunucuya /mikro-set (Pusula'da görünür).
// İnternete yalnız sinyal, durum ve 5 dk'da bir bağlam (mum) isteği çıkar; saniyelik veri bilgisayarda kalır.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { cfgMerge } from './config.mjs';
import { Engine } from './engine.mjs';
import { makeState, toEvents } from './adapters/matriks.mjs';
import { Context } from './context.mjs';
import { trDay } from './ticks.mjs';

export const PORT = 47130;
const HOME = path.join(process.env.LOCALAPPDATA || process.env.HOME || '.', 'BistMotor');
const DIR = path.join(HOME, 'derin');
const KEEP_DAYS = 60;

function log(m) { try { fs.appendFileSync(path.join(HOME, 'mikro.log'), new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 19).replace('T', ' ') + ' ' + m + '\n'); } catch (e) {} }
function ayar() {
  try {
    const r = JSON.parse(fs.readFileSync(path.join(HOME, 'ayar.json'), 'utf8')), j = r && r.ls ? r.ls : r;   // ayar.json = {ls: {…}} (telefonun hafızası)
    const un = v => { v = String(v == null ? '' : v); if (/^".*"$/.test(v)) { try { return JSON.parse(v); } catch (e) {} } return v; };
    j.tvproxy = un(j.tvproxy); j.ownTok = un(j.ownTok);
    const b = String(j.tvproxy || '').replace(/^wss:/, 'https:').replace(/^ws:/, 'http:').replace(/\/+$/, '');
    return { base: /^https?:\/\//.test(b) ? b : '', own: String(j.ownTok || '') };
  } catch (e) { return { base: '', own: '' }; }
}

// Günlük sıkıştırılmış kayıt. Yalnız değişen hisseler yazılır; 30 sn'de bir diske boşaltılır.
export class Recorder {
  constructor(dir) { this.dir = dir; this.d = ''; this.gz = null; this.last = new Map(); this.n = 0; this.bytes = 0; this.flushAt = 0; }
  _open(d) {
    this.close(); fs.mkdirSync(this.dir, { recursive: true });
    this.gz = zlib.createGzip({ level: 6 }); this.gz.pipe(fs.createWriteStream(path.join(this.dir, d + '.jsonl.gz'), { flags: 'a' }));
    this.d = d; this.last.clear();
    try { const lim = Date.now() - KEEP_DAYS * 86400e3; for (const f of fs.readdirSync(this.dir)) { const p = path.join(this.dir, f); if (fs.statSync(p).mtimeMs < lim) fs.unlinkSync(p); } } catch (e) {}
  }
  write(body, rts) {
    const d = trDay(rts); if (d !== this.d) this._open(d);
    const ch = {};
    for (const s of Object.keys(body.s || {})) { const k = JSON.stringify(body.s[s]); if (this.last.get(s) !== k) { this.last.set(s, k); ch[s] = body.s[s]; } }
    if (!Object.keys(ch).length) return 0;
    const line = JSON.stringify({ t: body.t || null, r: rts, s: ch }) + '\n';
    this.gz.write(line); this.n++; this.bytes += line.length;
    if (rts - this.flushAt > 30000) { this.flushAt = rts; try { this.gz.flush(); } catch (e) {} }
    return 1;
  }
  close() { if (this.gz) { try { this.gz.end(); } catch (e) {} this.gz = null; } }
}

export function startServer({ port = PORT, dir = DIR, cfgIn = {}, post = null } = {}) {
  const A = ayar(), cfg = cfgMerge({ ...cfgIn, shadow: true });
  const ctx = new Context(A.base, A.own, log);
  const send = post || (async (route, obj) => {
    if (!A.base || !A.own) return;
    try { await fetch(A.base + '/' + route + '?own=' + encodeURIComponent(A.own), { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(obj), signal: AbortSignal.timeout(15000) }); }
    catch (e) { log('gönderilemedi ' + route + ': ' + (e.message || e)); }
  });
  const ST = { start: Date.now(), tick: 0, lastTick: 0, syms: [], d: '', cand: 0, conf: 0, exp: 0, blok: 0, son: [], sig: [], err: 0, why: {} };
  const engine = new Engine({
    cfg, context: s => ctx.get(s), market: () => ctx.market(),
    emit: r => {
      try {
        const d = trDay(r.t0 || r.t || Date.now()); if (d !== ST.d) { ST.d = d; ST.cand = ST.conf = ST.exp = ST.blok = 0; ST.son = []; ST.sig = []; ST.why = {}; }
        if (r.st === 'cand') ST.cand++;
        else if (r.st === 'exp') { ST.exp++; (r.fail || []).forEach(f => ST.why[f] = (ST.why[f] || 0) + 1); }
        else if (r.st === 'blok') ST.blok++;
        else if (r.st === 'conf') {
          ST.conf++; ST.sig.push({ sym: r.sym, t: r.tc, px: r.pxe || r.px0, sc: r.score });
          send('siglog', { src: 'mikro', sym: r.sym, px: r.pxe || r.px0, t: r.tc, dir: 'AL', sc: r.score,
            meta: { sc: r.score, stop: r.lv && r.lv.stop, t1: r.lv && r.lv.t1, t2: r.lv && r.lv.t2, erime: r.c && r.c.erime, obi3: r.m && r.m.obi3 != null ? Math.round(r.m.obi3 * 100) / 100 : null, dVw: r.ctx && r.ctx.dVw } });
          log('SİNYAL ' + r.sym + ' ' + (r.pxe || r.px0) + ' skor ' + r.score);
        } else if (r.st === 'son') { ST.son.push({ sym: r.sym, hit: r.hit, r: r.r180 }); if (ST.son.length > 50) ST.son.shift(); }
        if (r.st !== 'durum') rec2(r);
      } catch (e) { ST.err++; }
    },
  });
  const rec = new Recorder(dir);
  // olay günlüğü (aday/teyit/süre doldu/sonuç) — araştırma için
  function rec2(r) { try { fs.mkdirSync(dir, { recursive: true }); fs.appendFileSync(path.join(dir, trDay(Date.now()) + '.olay.jsonl'), JSON.stringify(r) + '\n'); } catch (e) {} }
  const ast = makeState();

  function onTick(body) {
    const rts = Date.now();
    ST.tick++; ST.lastTick = rts; ST.syms = Object.keys(body.s || {});
    try { rec.write(body, rts); } catch (e) { ST.err++; log('kayıt hatası: ' + (e.message || e)); }
    for (const ev of toEvents(body, ast, rts)) { try { engine.onEvent(ev); } catch (e) { ST.err++; } }
  }
  const timer = setInterval(() => {
    const now = Date.now();
    try { engine.tick(now); } catch (e) { ST.err++; }
    if (ST.syms.length) ctx.refresh(ST.syms, now).catch(() => {});
  }, 1000);
  const durum = () => ({ ok: true, v: 1, at: Date.now(), start: ST.start, tick: ST.tick, lastTick: ST.lastTick, n: ST.syms.length,
    d: ST.d, cand: ST.cand, conf: ST.conf, exp: ST.exp, blok: ST.blok, sig: ST.sig.slice(-20), why: ST.why, err: ST.err,
    kayit: { satir: rec.n, mb: Math.round(rec.bytes / 1e5) / 10 }, baglam: ctx.c.size, baglamHata: ctx.err || '', baglamOk: ctx.okAt, idx5m: ctx.ix.v,
    hazir: engine.status().syms.filter(x => x.durum === 'HAZIR').length, mem: Math.round(process.memoryUsage().rss / 1e6) });
  const stTimer = setInterval(() => { if (Date.now() - ST.lastTick < 300000) send('mikro-set', durum()); }, 120000);

  const srv = http.createServer((req, res) => {
    if (req.method === 'POST' && req.url.startsWith('/tick')) {
      let b = '', big = false;
      req.on('data', c => { b += c; if (b.length > 2e6) { big = true; req.destroy(); } });
      req.on('end', () => { if (big) return; let o = null; try { o = JSON.parse(b); } catch (e) {} if (o) onTick(o); res.writeHead(o ? 200 : 400); res.end(o ? 'ok' : 'bozuk'); });
      return;
    }
    if (req.url.startsWith('/durum')) { res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(durum())); return; }
    res.writeHead(404); res.end();
  });
  srv.listen(port, '127.0.0.1');
  return { srv, engine, rec, ST, durum, onTick, close: () => { clearInterval(timer); clearInterval(stTimer); rec.close(); srv.close(); } };
}

if (process.argv[1] && process.argv[1].endsWith('server.mjs')) {
  process.on('uncaughtException', e => log('beklenmeyen hata: ' + (e && e.stack || e)));
  process.on('unhandledRejection', e => log('beklenmeyen hata: ' + (e && e.message || e)));
  try { fs.mkdirSync(HOME, { recursive: true }); } catch (e) {}
  startServer();
  // kendi dosyası değişince (yeni sürüm yazıldı) çık → gözetmen 10 sn sonra yeni sürümle açar
  try { const me = new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1'); const t0 = fs.statSync(me).mtimeMs;
    setInterval(() => { try { if (fs.statSync(me).mtimeMs !== t0) { log('yeni sürüm bulundu, yeniden başlıyor'); process.exit(0); } } catch (e) {} }, 30000); } catch (e) {}
  log('mikro motor başladı (127.0.0.1:' + PORT + ')');
}
