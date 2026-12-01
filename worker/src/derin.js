import { sigAdd } from './sig.js';
// v15.21 (30.11, Fatih: 'Algı sinyalleri derinlikle çalışsın — yarın sabaha hazır olsun') DERİNLİK → ALGI NOTU (yalnız bilgi + ölçüm; Algı kuralı DEĞİŞMEDİ).
// MatriksIQ robotu (pc/matriks/PusulaDerinlik.cs) dakikada bir POST /derin (sahip) → ham satır D1 'derin' tablosuna (flow.js ile aynı) + burada
// her hisse için küçük özet → D1 meta 'derin_now' {t, m, s:{SYM:{o5, bt, at, sp, wa, wb}}}. Telefon/motor GET /derin-now (DATA) ile okur.
// Robot hangi hisseleri izleyeceğini GET /derin-list (sahip) ile alır: Algı radarı (ateşleme/hazır önce) + bugünün Algı sinyalleri + BIST 30 ile doldurma.
// Kaç hisse: D1 meta 'derin_n' (yoksa DERIN_N; 1–40). Elle eklenecekler: meta 'derin_pin' (virgüllü kodlar). Dakikalık işe sorgu YOK.
const MAXB = 900000;
export const DERIN_N = 10;
const SYM = /^[A-Z0-9]{2,12}$/;
const r3 = v => Math.round(v * 1000) / 1000;

// Tek hissenin defterinden özet. b/a: [[fiyat, lot]…] en iyi kademe başta.
// o5 = ilk 5 kademe TL dengesi (ağırlık 1/i), −1 (hep satıcı) … +1 (hep alıcı). wa/wb = 5 kademe içinde ortanca kademenin ≥3 katı ve ≥500 bin TL'lik emir (duvar) var mı.
export function derinSum(b, a) {
  const lv = x => (Array.isArray(x) ? x : []).map(r => [+r[0], +r[1]]).filter(r => r[0] > 0 && r[1] > 0);
  b = lv(b); a = lv(a);
  if (!b.length || !a.length) return null;
  let wbS = 0, waS = 0, bt = 0, at = 0;
  for (let i = 0; i < 5; i++) {
    if (b[i]) { const tl = b[i][0] * b[i][1]; bt += tl; wbS += tl / (i + 1); }
    if (a[i]) { const tl = a[i][0] * a[i][1]; at += tl; waS += tl / (i + 1); }
  }
  const all = b.slice(0, 10).concat(a.slice(0, 10)).map(r => r[0] * r[1]).sort((x, y) => x - y);
  const med = all[Math.floor(all.length / 2)] || 0;
  const wall = side => side.slice(0, 5).some(r => { const tl = r[0] * r[1]; return tl >= 5e5 && tl >= med * 3; }) ? 1 : 0;
  const mid = (b[0][0] + a[0][0]) / 2;
  return { o5: waS + wbS > 0 ? r3((wbS - waS) / (wbS + waS)) : 0, bt: Math.round(bt), at: Math.round(at),
    sp: mid > 0 ? r3((a[0][0] - b[0][0]) / mid * 100) : null, wa: wall(a), wb: wall(b), bb: b[0][0], ba: a[0][0] };
}
export function derinSumAll(obj) {
  const s = (obj && obj.s) || {}, out = {};
  for (const k of Object.keys(s).slice(0, 60)) { if (!SYM.test(k)) continue; const x = derinSum(s[k] && s[k].b, s[k] && s[k].a); if (x) out[k] = x; }
  return out;
}

let nowC = { at: 0, v: null };
export async function derinPost(request, env, url, json) {
  if (!env.BT) return json({ ok: false, error: 'D1 yok' }, 500);
  if (request.method !== 'POST') return json({ ok: false, error: 'POST gerekir' }, 405);
  const d = String(url.searchParams.get('d') || '');
  const m = parseInt(url.searchParams.get('m'), 10), n = parseInt(url.searchParams.get('n'), 10) || 0;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || !(m >= 540 && m < 1140)) return json({ ok: false, error: 'gün/dakika eksik' }, 400);
  const raw = await request.text();
  if (!raw || raw.length > MAXB || raw[0] !== '{') return json({ ok: false, error: 'boş ya da çok büyük' }, 413);
  const ins = () => env.BT.prepare('INSERT OR REPLACE INTO derin (d, m, n, data) VALUES (?, ?, ?, ?)').bind(d, m, n, raw).run();
  try { await ins(); }
  catch (e) {
    if (!/no such table/i.test(String(e && e.message))) throw e;
    await env.BT.prepare('CREATE TABLE IF NOT EXISTS derin (d TEXT, m INTEGER, n INTEGER, data TEXT, PRIMARY KEY (d, m))').run();
    await ins();
  }
  let s = {};
  try { s = derinSumAll(JSON.parse(raw)); } catch (e) {}
  let prev = null;
  try { const p = await env.BT.prepare("SELECT v FROM meta WHERE k = 'derin_now'").first(); prev = p ? JSON.parse(p.v) : null; } catch (e) {}
  try { await derinSigStep(env, d, m, prev, s); } catch (e) {}
  const v = { t: Date.now(), d, m, s };
  await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('derin_now', ?)").bind(JSON.stringify(v)).run();
  nowC = { at: Date.now(), v };
  return json({ ok: true, n: Object.keys(s).length });
}

// v15.25 (01.12, Fatih: 'en basit yolu bul, hallet') DERİNLİK SİNYALİ — SESSİZ KAYIT (Telegram YOK, Algı DEĞİŞMEDİ).
// Robotun dakikalık fotoğrafından, robot/bilgisayar değişikliği olmadan: aynı hisse art arda 2 dakika alıcılar ağır (o5 ≥ 0,30),
// satışta duvar yok, en iyi alış fiyatı bir önceki dakikadan yüksek (fiyat yukarı adım attı), fark ≤ %0,30 → src 'derinlik' (px = en iyi satış).
// 10:05–17:30, hisseye günde bir, günde en çok 20. Durum meta 'derin_sig' {d, s:[…]}. Karne +%3/−%1 (o31) ile ölçer.
export const DSIG = { o5: 0.30, sp: 0.30, max: 20, m0: 605, m1: 1050 };
export function derinSigPick(prev, cur, done, prevRaw, curRaw) {
  const out = [];
  if (!prev || !cur) return out;
  for (const k of Object.keys(cur)) {
    const a = prev[k], b = cur[k];
    if (!a || !b || done.includes(k) || out.length + done.length >= DSIG.max) continue;
    if (!(a.o5 >= DSIG.o5 && b.o5 >= DSIG.o5) || b.wa || b.sp == null || b.sp > DSIG.sp) continue;
    const pb = prevRaw && prevRaw[k], cb = curRaw && curRaw[k];
    if (!pb || !cb || !(cb.bid > pb.bid)) continue;
    out.push({ sym: k, px: cb.ask, o5: b.o5, o5p: a.o5, sp: b.sp });
  }
  return out;
}
async function derinSigStep(env, d, m, prev, s) {
  if (!prev || prev.d !== d || m - prev.m !== 1 || m < DSIG.m0 || m > DSIG.m1) return;
  let st = { d, s: [] };
  try { const r = await env.BT.prepare("SELECT v FROM meta WHERE k = 'derin_sig'").first(); const x = r ? JSON.parse(r.v) : null; if (x && x.d === d) st = x; } catch (e) {}
  const px = o => { const r = {}; for (const k of Object.keys(o || {})) if (o[k].bb && o[k].ba) r[k] = { bid: o[k].bb, ask: o[k].ba }; return r; };
  const pick = derinSigPick(prev.s, s, st.s, px(prev.s), px(s));
  if (!pick.length) return;
  for (const x of pick) {
    await sigAdd(env, { src: 'derinlik', sym: x.sym, px: x.px, dir: 'AL', meta: { o5: x.o5, o5p: x.o5p, sp: x.sp } });
    st.s.push(x.sym);
  }
  await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('derin_sig', ?)").bind(JSON.stringify(st)).run();
}

export async function derinNow(env, json, anon) {
  if (anon) return json({ ok: true, t: 0, s: {}, uye: 1 });
  if (nowC.v && Date.now() - nowC.at < 10e3) return json({ ok: true, ...nowC.v });
  let v = { t: 0, s: {} };
  if (env.BT) { try { const r = await env.BT.prepare("SELECT v FROM meta WHERE k = 'derin_now'").first(); if (r) v = JSON.parse(r.v); } catch (e) {} }
  nowC = { at: Date.now(), v };
  return json({ ok: true, ...v });
}

// Saf: hangi hisseler izlensin. rows = Algı radarı, sigs = bugünün Algı sinyalleri (yeni önce), pin = elle, x30 = doldurma.
export function derinPick(rows, sigs, pin, x30, n) {
  const out = [], add = s => { s = String(s || '').toUpperCase(); if (SYM.test(s) && !out.includes(s) && out.length < n) out.push(s); };
  (pin || []).forEach(add);
  const st = { ates: 0, hazir: 1, uyanis: 2 };
  (rows || []).slice().sort((x, y) => (st[x.stage] ?? 3) - (st[y.stage] ?? 3) || (y.sc || 0) - (x.sc || 0)).forEach(r => add(r.s));
  (sigs || []).forEach(add);
  (x30 || []).forEach(add);
  return out;
}

export async function derinList(env) {
  const txt = s => new Response(s, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
  if (!env.BT) return txt('');
  const get = async k => { try { const r = await env.BT.prepare('SELECT v FROM meta WHERE k = ?').bind(k).first(); return r ? r.v : null; } catch (e) { return null; } };
  let n = parseInt(await get('derin_n'), 10); if (!(n >= 1 && n <= 40)) n = DERIN_N;
  let rows = [], x30 = [], sigs = [];
  try { rows = (JSON.parse(await get('algi_rows') || '{}').rows) || []; } catch (e) {}
  try { x30 = (JSON.parse(await get('idx_list') || '{}').x30) || []; } catch (e) {}
  const pin = String(await get('derin_pin') || '').split(/[,\s]+/).filter(Boolean);
  try {
    const t0 = Date.now() - 12 * 3600e3;   // sig_t indeksi
    const r = await env.BT.prepare("SELECT sym FROM sig WHERE t >= ? AND src = 'algi' ORDER BY t DESC LIMIT 40").bind(t0).all();
    sigs = (r.results || []).map(x => x.sym);
  } catch (e) {}
  return txt(derinPick(rows, sigs, pin, x30, n).join(','));
}

// v15.24 (01.12, Fatih: 'derinliğin sinyal başarısı nerede görünüyor → ekle görelim') DERİNLİK KARNESİ (yalnız ölçüm; Algı kuralı DEĞİŞMEDİ).
// 01.12'den beri her Algı sinyali: derinlik özeti = sinyal meta.dp (motorun o anki bilgisi) ya da yoksa D1 'derin' ham satırı (aynı gün, sinyal dakikası ya da 1–2 dk önce; PK (d,m)).
// Gruplar: alıcı ağır (o5 ≥ 0,25), dengede, satıcı ağır (o5 ≤ −0,25), derinlik yok. Sonuç o31: 1 = +%3 hedef, 2 = −%1 stop, 0 = gün sonu (rc). Ortak önbellek meta 'derin_k' 20 dk.
export const DK_START = '2026-12-01';
export function derinGrp(o5) { return o5 == null || !isFinite(o5) ? 'yok' : o5 >= 0.25 ? 'alici' : o5 <= -0.25 ? 'satici' : 'denge'; }
// Saf: sig satırları (dp eklenmiş) → özet
export function derinKarneCalc(rows) {
  const G = {}, mk = () => ({ n: 0, h: 0, s: 0, g: 0, r0: 0, b: 0, tg: 0, tgh: 0, tgs: 0 });
  const W = { duvar: mk(), duvarsiz: mk() };
  const add = (x, r) => {
    x.n++; if (r.tg) x.tg++;
    if (!r.done) { x.b++; return; }
    if (r.o31 === 1) { x.h++; if (r.tg) x.tgh++; } else if (r.o31 === 2) { x.s++; if (r.tg) x.tgs++; } else { x.g++; x.r0 += +r.rc || 0; }
  };
  for (const r of rows) {
    const k = derinGrp(r.dp ? r.dp.o5 : null);
    add(G[k] = G[k] || mk(), r);
    if (r.dp) add(r.dp.wa ? W.duvar : W.duvarsiz, r);
  }
  const fin = x => { const k = x.h + x.s + x.g; x.k = k; x.isa = k ? Math.round(x.h / k * 100) : null; x.ort = k ? Math.round((3 * x.h - x.s + x.r0) / k * 100) / 100 : null; x.r0 = Math.round(x.r0 * 100) / 100; return x; };
  Object.values(G).forEach(fin); Object.values(W).forEach(fin);
  return { gr: G, duvar: W, n: rows.length, dp: rows.filter(r => r.dp).length };
}
let dkC = { at: 0, v: null };
export async function derinKarne(env, json, anon) {
  if (anon) return json({ ok: true, uye: 1, gr: {}, duvar: {}, n: 0, dp: 0, gun: [] });
  if (!env.BT) return json({ ok: false, error: 'D1 yok' }, 500);
  if (dkC.v && Date.now() - dkC.at < 5 * 60e3) return json(dkC.v);
  try { const p = await env.BT.prepare("SELECT v FROM meta WHERE k = 'derin_k'").first(); const pv = p ? JSON.parse(p.v) : null;
    if (pv && pv.ok && Date.now() - pv.at < 20 * 60e3) { dkC = { at: Date.now(), v: pv }; return json(pv); } } catch (e) {}
  const TR = 3 * 3600e3, day = ms => new Date(ms + TR).toISOString().slice(0, 10), mn = ms => { const d = new Date(ms + TR); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
  const days = []; for (let t = Date.now(); days.length < 40; t -= 86400e3) { const d = day(t); if (d < DK_START) break; days.push(d); }
  const rows = [], raw = new Map(), per = {};
  for (const d of days) {
    const rs = (await env.BT.prepare("SELECT t, sym, meta, done, o31, rc FROM sig INDEXED BY sig_d WHERE d = ? AND src = 'algi' LIMIT 400").bind(d).all()).results || [];
    if (rs.length) per[d] = { n: rs.length, dp: 0 };
    for (const r of rs) {
      let m = {}; try { m = r.meta ? JSON.parse(r.meta) : {}; } catch (e) {}
      let dp = m.dp && m.dp.o5 != null ? { o5: +m.dp.o5, wa: m.dp.wa ? 1 : 0 } : null;
      if (!dp) {
        for (const back of [0, 1, 2]) {
          const mm = mn(r.t) - back; if (mm < 600) break;
          const key = d + '|' + mm;
          if (!raw.has(key)) { let o = null; try { const x = await env.BT.prepare('SELECT data FROM derin WHERE d = ? AND m = ?').bind(d, mm).first(); o = x ? JSON.parse(x.data).s || {} : null; } catch (e) {} raw.set(key, o); }
          const s = raw.get(key); if (s && s[r.sym]) { const z = derinSum(s[r.sym].b, s[r.sym].a); if (z) { dp = { o5: z.o5, wa: z.wa }; break; } }
        }
      }
      if (dp) per[d].dp++;
      rows.push({ dp, done: r.done, o31: r.o31, rc: r.rc, tg: m.tg ? 1 : 0 });
    }
    if (raw.size > 300) raw.clear();
  }
  const v = { ok: true, at: Date.now(), bas: DK_START, ...derinKarneCalc(rows), gun: Object.entries(per).map(([d, x]) => ({ d, ...x })) };
  try { await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('derin_k', ?)").bind(JSON.stringify(v)).run(); } catch (e) {}
  dkC = { at: Date.now(), v };
  return json(v);
}

// v15.26 (02.12) SANİYELİK MİKRO MOTOR DURUMU: ev bilgisayarındaki pc/mikro/server.mjs 2 dk'da bir POST /mikro-set (sahip) → meta 'mikro_st' (≤6000 karakter).
// GET /mikro (DATA, üyeye boş, 30 sn bellek) → Algı sekmesindeki derinlik bölümünde motor durumu.
let mkC = { at: 0, v: null };
export async function mikroSet(request, env, json) {
  if (!env.BT) return json({ ok: false, error: 'D1 yok' }, 500);
  const raw = await request.text();
  if (!raw || raw.length > 6000 || raw[0] !== '{') return json({ ok: false, error: 'boş ya da çok büyük' }, 413);
  let o; try { o = JSON.parse(raw); } catch (e) { return json({ ok: false, error: 'geçersiz' }, 400); }
  o.rx = Date.now();
  await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('mikro_st', ?)").bind(JSON.stringify(o)).run();
  mkC = { at: Date.now(), v: o };
  return json({ ok: true });
}
export async function mikroGet(env, json, anon) {
  if (anon) return json({ ok: true, uye: 1 });
  if (mkC.v && Date.now() - mkC.at < 30e3) return json({ ok: true, st: mkC.v });
  let v = null; try { const r = await env.BT.prepare("SELECT v FROM meta WHERE k = 'mikro_st'").first(); v = r ? JSON.parse(r.v) : null; } catch (e) {}
  mkC = { at: Date.now(), v };
  return json({ ok: true, st: v });
}
