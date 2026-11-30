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
    sp: mid > 0 ? r3((a[0][0] - b[0][0]) / mid * 100) : null, wa: wall(a), wb: wall(b) };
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
  const v = { t: Date.now(), d, m, s };
  await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('derin_now', ?)").bind(JSON.stringify(v)).run();
  nowC = { at: Date.now(), v };
  return json({ ok: true, n: Object.keys(s).length });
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
