// Uygulamanın ortak durumu (Svelte 5 runes)
import { feed, feedGun, quotes, stats, hello, firstPerSym, outcome, hasBase, inSession, LS, srcName, trDay } from './api.js';

export const S = $state({
  ready: hasBase(),
  gate: '',         // '' | 'wait' | 'blocked' | 'check'
  tab: 'home',
  day: '', today: true,
  list: [],          // hisse + kaynak başına ilk sinyal
  q: {},             // canlı fiyatlar
  st: null,          // karne
  err: '',
  updated: 0,
  focus: null,       // Sinyaller'de açılacak kart anahtarı
  chart: null,       // Grafik'te açılacak sinyal { sym, px, t, src }
  takip: LS.get('yeniTakip', []),
  qerr: '',          // fiyat hatası (sinyal listesinden ayrı)
  feedAt: 0,         // sinyal listesinin son başarılı alındığı an
  gun: '',           // Sinyaller'de seçili gün ('' = bugün ya da son işlem günü)
  gunYuk: false,
  toast: null
});

export const key = x => x.sym + '|' + x.src + '|' + x.t;

// Sinyalin şimdiki durumu: kapandıysa sonucu, açıksa giriş fiyatına göre canlı fark
export function live(x) {
  const o = outcome(x);
  if (o) return { closed: true, lab: o.lab, p: o.p };
  const q = S.q[x.sym];
  if (!q || !(x.px > 0) || !(q.px > 0)) return { closed: false, lab: 'Açık', p: null };
  return { closed: false, lab: 'Açık', p: (q.px / x.px - 1) * 100 };
}

export function setTab(t) {
  const go = () => { S.tab = t; };
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(go); else go();
}

export function openChart(x) { if (typeof x === 'string') x = { sym: x }; S.chart = x && x.sym ? { sym: x.sym, px: x.px, t: x.t, src: x.src } : null; setTab('chart'); }

export function openSignal(x) { S.focus = key(x); setTab('sig'); }

export function toggleTakip(x) {
  const k = key(x), i = S.takip.indexOf(k);
  if (i < 0) S.takip.push(k); else S.takip.splice(i, 1);
  LS.set('yeniTakip', S.takip.slice(-100));
}

export function toast(msg, sub = '', act = null) {
  S.toast = { msg, sub, act, id: Date.now() };
  const id = S.toast.id;
  setTimeout(() => { if (S.toast && S.toast.id === id) S.toast = null; }, act ? 6000 : 3500);
}

let known = null;
export async function loadFeed() {
  try {
    const istek = S.gun; S.gunYuk = !!istek;
    const f = istek ? await feedGun(istek) : await feed();
    if (istek !== S.gun) return;   // bu arada başka gün seçildi
    const list = firstPerSym(f.list);
    // yeni sinyal geldiyse üstten uyarı
    if (known && f.today && !istek) {
      const fresh = list.filter(x => !known.has(key(x)));
      if (fresh.length) {
        const x = fresh[0];
        try { window.Telegram?.WebApp?.HapticFeedback?.notificationOccurred('success'); } catch (e) {}
        toast('Yeni sinyal: ' + x.sym, srcName(x.src), () => openSignal(x));
      }
    }
    known = new Set(list.map(key));
    S.list = list; S.day = f.day; S.today = f.today; S.err = ''; S.feedAt = Date.now();
    if (!istek) try { LS.set('sonFeed', { at: S.feedAt, day: f.day, today: f.today, list: f.list.slice(0, 300) }); } catch (e) {}
  } catch (e) { S.err = e.message; }
  S.gunYuk = false;
}
export function gunSec(d) { S.gun = d; S.list = []; S.err = ''; loadFeed().then(loadQuotes); }

export async function loadQuotes() {
  try {
    const syms = ['XU100', 'XU030', ...S.list.slice(0, 40).map(x => x.sym)];
    const q = await quotes(syms);
    if (Object.keys(q).length) { S.q = { ...S.q, ...q }; S.updated = Date.now(); S.qerr = ''; }
  } catch (e) { S.qerr = e.message; }
}

export async function loadStats() { try { S.st = await stats(); } catch (e) {} }

let timers = [];
export async function start() {
  stop();
  if (!hasBase()) { S.ready = false; return; }
  S.ready = true; S.gate = 'check';
  try { const h = await hello(); S.gate = h.blocked ? 'blocked' : h.wait ? 'wait' : ''; S.bot = h.bot; }
  catch (e) { S.gate = ''; S.err = e.message; }
  if (S.gate) return;
  // v16.22: son başarılı liste hemen gösterilir (bugünün listesi ise), sunucu yanıtı gelince yenilenir
  try { const c = LS.get('sonFeed', null); if (c && c.list && c.list.length && !S.list.length && c.day === trDay() && Date.now() - c.at < 12 * 3600e3) { S.list = firstPerSym(c.list); S.day = c.day; S.today = c.today; S.feedAt = c.at; } } catch (e) {}
  loadFeed().then(loadQuotes); loadStats();
  try { document.addEventListener('visibilitychange', () => { if (!document.hidden) { loadFeed(); loadQuotes(); } }); } catch (e) {}
  const fast = () => !document.hidden && inSession();
  timers.push(setInterval(() => { if (fast()) loadQuotes(); }, 10e3));
  timers.push(setInterval(() => { if (!document.hidden && !fast()) loadQuotes(); }, 60e3));
  timers.push(setInterval(() => { if (!document.hidden && !S.gun) loadFeed(); }, 30e3));   // geçmiş gün seçiliyken sunucu yorulmasın
  timers.push(setInterval(() => { if (!document.hidden) loadStats(); }, 10 * 60e3));
  document.addEventListener('visibilitychange', onVis);
}
function onVis() { if (!document.hidden) { loadFeed(); loadQuotes(); } }
export function stop() { timers.forEach(clearInterval); timers = []; document.removeEventListener('visibilitychange', onVis); }
