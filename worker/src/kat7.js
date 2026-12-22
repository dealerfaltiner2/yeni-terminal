// v15.22 (30.11, Fatih: iki Pine kodu 'KATMANLI EMA v7' — mantığı bozmadan sisteme al, sinyalin altında canlı durum yazsın, Algı'dan ayrı, Telegram'a ayrı sinyal)
// Hesap ANA SUNUCUDA (motor, index.html 'v15.22' bloğu). Motor 30 sn'de bir açık işlemleri + bugün kapananları + kalıcı durumu POST /kat7-set (sahip) ile yollar → D1 meta 'kat7'.
// Telefonlar GET /kat7 (DATA) ile okur, canlı fiyatla durum satırını kendisi hesaplar. Motor yeniden açılınca açık işlemleri buradan geri yükler (Pine'da işlem gece de açık kalır).
// Dakikalık işe sorgu YOK.
// v15.28: 'kart' = ekranda görünen TEK kart (hisse başına; ilk giren sistem + onaylayanlar), 'pos' = üç sistemin (kt1/kt5/kts) ayrı durumu (motor yeniden açılınca geri yükler).
const SYS = ['kt1', 'kt5', 'kts'];
let cache = { at: 0, v: null };
const MAXB = 400000;
const SYM = /^[A-Z0-9.]{2,12}$/;
const num = v => (v == null || !isFinite(+v) ? null : +(+v).toFixed(4));
function cleanPos(p) {
  if (!p || !SYM.test(String(p.sym || '')) || !SYS.includes(p.src)) return null;
  return { src: p.src, sym: String(p.sym), t: +p.t || 0, px: num(p.px), stop: num(p.stop), stop0: num(p.stop0), tgt: num(p.tgt), tgtTf: String(p.tgtTf || '').slice(0, 8),
    layer: Math.max(0, Math.min(7, +p.layer || 0)), hit: Math.max(0, Math.min(20, +p.hit || 0)), hits: (Array.isArray(p.hits) ? p.hits : []).slice(-8).map(h => ({ t: +h.t || 0, px: num(h.px), tf: String(h.tf || '').slice(0, 8) })),
    xt: +p.xt || null, xpx: num(p.xpx), pnl: num(p.pnl), why: ['stop', 'hedef'].includes(p.why) ? p.why : null, tg: p.tg ? 1 : 0,
    j: Math.max(-1, Math.min(7, isFinite(+p.j) ? +p.j : -1)), lt: +p.lt || 0, lp: num(p.lp), lpT: +p.lpT || 0, d: String(p.d || '').slice(0, 10),
    ...(p.sis ? { pu: Math.max(0, Math.min(24, +p.pu || 0)), rec: ['kt1', 'kt5'].includes(p.rec) ? p.rec : 'kat3', sis: SYS.filter(k => Array.isArray(p.sis) && p.sis.includes(k)), lay: (Array.isArray(p.lay) ? p.lay : []).slice(0, 6).map(x => Math.sign(+x || 0)) } : {}) };
}
export async function kat7Set(request, env, json) {
  if (!env.BT) return json({ ok: false, error: 'D1 yok' }, 500);
  const txt = await request.text();
  if (txt.length > MAXB) return json({ ok: false, error: 'çok büyük' }, 413);
  let b = null; try { b = JSON.parse(txt); } catch (e) { return json({ ok: false, error: 'geçersiz' }, 400); }
  const v = { at: Date.now(), d: String(b && b.d || '').slice(0, 10),
    kart: Array.isArray(b && b.kart) ? b.kart.slice(0, 80).map(cleanPos).filter(Boolean) : null,   // null = motor henüz eski sürümde (terminal pos'tan kart kurar)
    pos: (Array.isArray(b && b.pos) ? b.pos : []).slice(0, 200).map(cleanPos).filter(Boolean),
    done: (Array.isArray(b && b.done) ? b.done : []).slice(-120).map(cleanPos).filter(Boolean),
    scan: b && b.scan && typeof b.scan === 'object' ? { n1: +b.scan.n1 || 0, n5: +b.scan.n5 || 0, c5: +b.scan.c5 || 0, at: +b.scan.at || 0, err: String(b.scan.err || '').slice(0, 120) } : null };
  const s = JSON.stringify(v);
  if (s.length > MAXB) return json({ ok: false, error: 'çok büyük' }, 413);
  await env.BT.prepare("INSERT OR REPLACE INTO meta (k, v) VALUES ('kat7', ?)").bind(s).run();
  cache = { at: Date.now(), v };
  return json({ ok: true, n: v.pos.length });
}
export async function kat7Get(env, json, anon) {
  if (anon) return json({ ok: true, at: 0, kart: [], pos: [], done: [], uye: 1 });
  if (!cache.v || Date.now() - cache.at > 10e3) {
    let v = { at: 0, pos: [], done: [] };
    if (env.BT) { try { const r = await env.BT.prepare("SELECT v FROM meta WHERE k = 'kat7'").first(); if (r) v = JSON.parse(r.v); } catch (e) {} }
    cache = { at: Date.now(), v };
  }
  return json({ ok: true, ...cache.v });
}
