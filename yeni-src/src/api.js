// Yeni Pusula — sunucu bağlantısı. Eski Pusula ile aynı sunucuyu ve aynı ayarı (localStorage 'tvproxy') kullanır.
// Sunucu adresi ve anahtar koda YAZILMAZ; cihazda kayıtlı olandan okunur.

export const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};

export function srvBase(u) { return String(u || '').trim().replace(/^ws/i, 'http').replace(/\?.*$/, '').replace(/\/+$/, ''); }
export const base = () => srvBase(LS.get('tvproxy', ''));
export const hasBase = () => /^https:\/\//.test(base());

function devId() {
  let d = LS.get('devId', '');
  if (!/^[a-z0-9]{12,32}$/.test(d)) {
    d = Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('');
    LS.set('devId', d);
  }
  return d;
}
export const qAdd = (u, q) => q ? u + (u.indexOf('?') < 0 ? '?' : '&') + q : u;
const ownQ = () => { const t = LS.get('ownTok', ''); return t ? 'own=' + encodeURIComponent(t) : ''; };
// cihaz kimliği her istekte; ana cihazın kodu bu cihazda kayıtlıysa o da (sunucu ana cihazı onay sormadan tanır)
const dq = u => qAdd(qAdd(u, 'dev=' + devId()), ownQ());

async function call(path, opt = {}, ms = 15000) {
  if (!hasBase()) throw new Error('Sunucu adresi ayarlı değil');
  const ac = new AbortController(), to = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(dq(base() + path), { ...opt, signal: ac.signal });
    const j = await r.json().catch(() => null);
    // sunucunun kendi açıklaması (ör. bu cihaz ana cihazdan onay bekliyor) olduğu gibi gösterilir
    if (j && (j.ok === false || !r.ok) && (j.error || j.err) && !/sor$/.test(path.split('?')[0])) throw new Error(String(j.error || j.err));
    if (!r.ok && !(j && j.err)) throw new Error('Sunucu hatası ' + r.status);
    return j;
  } catch (e) {
    // v16.22: tarayıcının İngilizce ağ hataları ('Load failed', 'Failed to fetch') sade Türkçe gösterilir
    const m = e && e.message || '';
    throw new Error(e && e.name === 'AbortError' ? 'Sunucu geç yanıt verdi' : (!m || e instanceof TypeError || /load failed|failed to fetch|networkerror|network connection|internet/i.test(m)) ? 'Sunucuya ulaşılamadı' : m);
  } finally { clearTimeout(to); }
}

// Cihazı sunucuya tanıt (eski Pusula'daki gibi). Yeni cihaz, ana cihaz onaylayana kadar veri alamaz.
export async function hello() {
  const app = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone ? 1 : 0;
  // eski Pusula'dan gelen cihazın (devId zaten kayıtlı) sunucudaki adı korunur: boş ad gönderilir
  const eski = /^[a-z0-9]{12,32}$/.test(LS.get('devId', ''));
  const name = LS.get('devName', '') || (eski ? '' : 'Yeni Pusula');
  const j = await call('/hello?name=' + encodeURIComponent(name) + '&v=16.23&app=' + app);
  return { wait: !!(j && j.wait), blocked: !!(j && j.blocked), bot: !!(j && j.bot) };
}


// Ana cihaz yönetimi (yalnız sahip kodu olan cihazda; sunucu da kodu ister)
export const devices = () => call('/devices');
export const devOk = (id, b) => call('/dev-ok?id=' + encodeURIComponent(id) + '&b=' + (b ? 1 : 0));
export const devBlock = (id, b) => call('/dev-block?id=' + encodeURIComponent(id) + '&b=' + (b ? 1 : 0));
export const srvStatus = () => call('/status');
export const tgGeri = () => call('/cfg-restore');
export const tgTest = () => call('/cron-test?force=1&tg=1', {}, 30000);
export const devDel = id => call('/dev-del?id=' + encodeURIComponent(id) + '&dev=' + encodeURIComponent(LS.get('devId', '')));
export const benimId = () => LS.get('devId', '');
export async function adKaydet(ad) { LS.set('devName', String(ad || '').trim().slice(0, 24)); return hello(); }

// Ana cihaz kodu (eski Pusula Ayarlar > 'Ana cihaz kodunu kopyala'): sunucuya sorulur, doğruysa bu cihazda saklanır
export async function sahipKodGir(kod) {
  // kod 40 harf/rakam (0-9, a-f); yapıştırılan metnin içinden çıkarılır (boşluk, tırnak, 'PUSULA|adres|kod' biçimi olsa da)
  const t = String(kod || '').trim();
  if (!t) return "Kutu boş. Kodu yapıştırıp Kaydet'e bas.";
  const m = t.match(/[0-9a-f]{40}/i);
  if (!m) return "Yapıştırılan metinde ana cihaz kodu yok (" + t.length + " karakter). Kod 40 harf ve rakamdan oluşur. Telegram'daki Pusula'da kodu yeniden kopyala; kutu açılırsa içindeki yazının tamamını seçip kopyala.";
  kod = m[0].toLowerCase();
  try {
    const j = await call('/owner-check?own=' + encodeURIComponent(kod));
    if (!j || !j.owner) return "Bu kod sunucudaki ana cihaz koduyla eşleşmedi. Telegram'daki Pusula'da kodu yeniden kopyalayıp dene.";
    LS.set('ownTok', kod); LS.set('ownClaimed', 1);
    return '';
  } catch (e) { return e.message || 'Sunucuya ulaşılamadı.'; }
}

// Ana ekrana eklerken ayarları taşımak için: iPhone'da ana ekran uygulamasının deposu Safari'den ayrıdır.
// Menü'deki "hazırla" düğmesi adresin sonuna #kur=… ekler; ana ekran uygulaması ilk açılışta okur ve adresten siler.
const b64 = s => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = s => decodeURIComponent(escape(atob(s.replace(/-/g, '+').replace(/_/g, '/'))));
export function kurLink() {
  // v16.6: sorgu (?kur=) olarak: iPhone 'Ana Ekrana Ekle' çapayı (#) başlangıç adresine almayabiliyor, sorguyu alır
  return '?kur=' + b64(JSON.stringify({ p: LS.get('tvproxy', ''), d: LS.get('devId', ''), o: LS.get('ownTok', ''), n: LS.get('devName', '') }));
}
export function kurAl() {
  const m = /^#kur=([A-Za-z0-9_-]+)$/.exec(location.hash || '') || /[?&]kur=([A-Za-z0-9_-]+)(&|$)/.exec(location.search || '');
  if (!m) return false;
  try {
    const c = JSON.parse(unb64(m[1]));
    if (c.p && !LS.get('tvproxy', '')) LS.set('tvproxy', c.p);
    if (/^[a-z0-9]{12,32}$/.test(c.d || '') && !LS.get('devId', '')) LS.set('devId', c.d);
    if (c.o && !LS.get('ownTok', '')) LS.set('ownTok', c.o);
    if (c.n && !LS.get('devName', '')) LS.set('devName', c.n);
  } catch (e) {}
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  return true;
}

// Türkiye saati
const TRMS = 3 * 3600e3;
// v16.21: bir sinyalin gününü kapsayacak mum sayısı (geçmiş günlerin sinyalleri için)
export function mumSayisi(t, tf) {
  const gunluk = { '1': 500, '5': 100, '15': 34, '60': 9, 'D': 1 }[tf] || 100;
  const gun = Math.max(0, Math.ceil((Date.now() - t) / 864e5));
  const isGunu = Math.ceil(gun * 5 / 7) + 2;
  return Math.min(5000, isGunu * gunluk + 20);
}
export const trDay = (t = Date.now()) => new Date(t + TRMS).toISOString().slice(0, 10);
export function trClock(t = Date.now()) { return new Date(t + TRMS).toISOString().slice(11, 16); }
export function inSession(t = Date.now()) {
  const d = new Date(t + TRMS), wd = d.getUTCDay(), m = d.getUTCHours() * 60 + d.getUTCMinutes();
  return wd >= 1 && wd <= 5 && m >= 595 && m <= 1095;   // 09:55–18:15
}

// Bugünün sinyal akışı; bugün boşsa son 7 günden sinyal olan en yakın gün
// v16.23: belirli bir günün sinyalleri (tarih seçici)
export async function feedGun(d) {
  const today = trDay();
  if (!d || d === today) { const j = await call('/sigtoday?src=feed'); return { day: today, today: true, secili: true, list: (j && j.list) || [] }; }
  const x = await call('/sigtoday?src=feed&d=' + d);
  return { day: d, today: false, secili: true, list: (x && x.list) || [] };
}
export async function feed() {
  const today = trDay();
  // v16.22: ağ ya da sunucu bir anlık hata verirse bir kez daha dene
  const tekrar = async p => { try { return await call(p); } catch (e) { await new Promise(r => setTimeout(r, 1500)); return call(p); } };
  const j = await tekrar('/sigtoday?src=feed');
  if (j && j.ok && j.list && j.list.length) return { day: today, today: true, list: j.list };
  for (let k = 1; k <= 7; k++) {
    const d = trDay(Date.now() - k * 86400e3), wd = new Date(d + 'T12:00:00Z').getUTCDay();
    if (wd === 0 || wd === 6) continue;
    const x = await tekrar('/sigtoday?src=feed&d=' + d);
    if (x && x.ok && x.list && x.list.length) return { day: d, today: false, list: x.list };
  }
  return { day: today, today: true, list: [] };
}

export const stats = () => call('/sigstats');

// Canlı fiyat: TradingView tarayıcısı sunucu üzerinden (gerçek zamanlı)
// v16.18: BIST hisse listesi (kod + şirket adı), günde bir yenilenir; Grafik aramasında kullanılır
const ENDEKS = [['XU100', 'BIST 100 endeksi'], ['XU030', 'BIST 30 endeksi'], ['XU050', 'BIST 50 endeksi'], ['XBANK', 'BIST Banka endeksi'], ['XUSIN', 'BIST Sınai endeksi'], ['XUTEK', 'BIST Teknoloji endeksi'], ['XHOLD', 'BIST Holding endeksi'], ['XGIDA', 'BIST Gıda endeksi']];
export async function hisseListe() {
  const c = LS.get('hisseListe', null);
  if (c && c.at > Date.now() - 864e5 && c.l && c.l.length > 100) return c.l;
  const body = JSON.stringify({ filter: [{ left: 'type', operation: 'in_range', right: ['stock', 'dr', 'fund'] }], markets: ['turkey'], symbols: { query: { types: [] }, tickers: [] }, columns: ['name', 'description'], sort: { sortBy: 'volume', sortOrder: 'desc' }, range: [0, 1200] });
  try {
    const j = await call('/scan?market=turkey', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body });
    const l = [...ENDEKS, ...((j && j.data) || []).map(r => [String((r.d && r.d[0]) || r.s || '').replace(/^BIST:/, ''), String((r.d && r.d[1]) || '')]).filter(x => /^[A-Z0-9]{2,12}$/.test(x[0]))];
    if (l.length > 100) LS.set('hisseListe', { at: Date.now(), l });
    return l.length > ENDEKS.length ? l : (c && c.l) || l;
  } catch (e) { return (c && c.l) || ENDEKS; }
}
// arama: Türkçe harfleri sadeleştirip kod başı, kod içi ve şirket adında arar
const sade = s => String(s || '').toLocaleUpperCase('tr-TR').replace(/İ/g, 'I').replace(/Ş/g, 'S').replace(/Ğ/g, 'G').replace(/Ü/g, 'U').replace(/Ö/g, 'O').replace(/Ç/g, 'C').replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
function mesafe(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
export function hisseAra(liste, q, n = 6) {
  const Q = sade(q).replace(/ /g, ''), Qs = sade(q); if (!Q) return [];
  const puan = ([k, ad]) => { const A = sade(ad);
    if (k === Q) return 0; if (k.startsWith(Q)) return 1; if (A.startsWith(Qs)) return 2; if (A.split(' ').some(w => w.startsWith(Qs))) return 3; if (k.includes(Q)) return 4; if (A.includes(Qs)) return 5; return 9; };
  const r = liste.map(x => [x, puan(x)]).filter(x => x[1] < 9).sort((a, b) => a[1] - b[1]).slice(0, n).map(x => x[0]);
  if (r.length) return r;
  // yazım hatası: koda en yakın olanlar (ör. THYAHO → THYAO)
  return liste.map(x => [x, mesafe(Q, x[0])]).filter(x => x[1] <= 2).sort((a, b) => a[1] - b[1]).slice(0, 3).map(x => x[0]);
}

export async function quotes(syms) {
  const tickers = [...new Set(syms)].filter(s => /^[A-Z0-9]{2,12}$/.test(s)).map(s => 'BIST:' + s);
  if (!tickers.length) return {};
  const body = JSON.stringify({ symbols: { tickers, query: { types: [] } }, columns: ['close', 'change', 'volume'] });
  const j = await call('/scan?market=turkey', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body });
  const out = {};
  for (const r of (j && j.data) || []) { const s = String(r.s || '').replace(/^BIST:/, ''); if (r.d) out[s] = { px: +r.d[0], ch: +r.d[1], vol: +r.d[2] }; }
  return out;
}

const barMemo = new Map();
export async function bars(sym, tf = '5', n = 80) {
  const k = sym + tf + n, c = barMemo.get(k);
  if (c && Date.now() - c.t < 60e3) return c.v;
  const j = await call('/bars?s=' + encodeURIComponent(sym) + '&tf=' + tf + '&n=' + n);
  // v16.17: sunucu yanıtı 'BIST:THYAO' anahtarıyla döner (normSym); düz kodu da kabul et
  const d = j && j.data ? (j.data['BIST:' + sym] || j.data[sym] || Object.values(j.data)[0]) : null;
  const v = (d && d.bars) || [];
  if (!v.length && d && d.err) throw new Error(/resolve error|symbol_error|invalid symbol/i.test(d.err) ? 'bulunamadı' : 'veri şu an alınamadı');
  barMemo.set(k, { t: Date.now(), v });
  return v;
}

// Pusula'ya Sor (sunucudaki ücretsiz yapay zekâ zinciri). Soru hakkı sunucuda sayılır.
export async function sor(q, h, s) {
  const body = JSON.stringify({ q, h: (h || []).slice(-3), s: (s || []).slice(0, 3), f: {}, m: [] });
  const j = await call('/sor', { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body }, 70000);
  if (j && j.ok && j.txt) return j.txt;
  throw new Error((j && (j.err || j.error)) || 'Cevap alınamadı');
}

// Kaynak adları (eski Pusula ile aynı)
export const SRC = {
  algi: 'Algı', yildiz: 'Yıldızlı Algı', 'firsat-A': 'Fırsat A', 'firsat-B': 'Fırsat B', derinlik: 'Derinlik', mikro: 'Derinlik (saniyelik)',
  kat3: 'EMA Katman', kt1: 'EMA Katman (eski)', kt5: 'EMA Katman (eski)', katman: 'EMA Katman', aisec: 'AI Seçtikleri',
  momentum: 'Momentum', radar: 'Radar', gece: 'Gece Kuşu', rsi2: 'RSI2 Dönüş', vdpm: 'vdpm'
};
export const srcName = k => SRC[k] || (String(k).startsWith('kap-') ? 'KAP' : k);

// Sinyal sonucu (karne ölçüsü +%3 hedef / −%1 stop)
export function outcome(x) {
  if (!x.done) return null;
  if (x.o31 === 1) return { lab: 'Hedef', p: 3 };
  if (x.o31 === 2) return { lab: 'Stop', p: -1 };
  if (x.rc != null) return { lab: 'Gün sonu', p: +x.rc };
  return { lab: 'Kapandı', p: null };
}

// Karne: kaynak başına işlem başı ortalama (brüt, +%3/−%1 kuralı): (3·hedef − stop + gün sonu toplamı) / işlem
export function karne(st) {
  const out = [];
  for (const [k, v] of Object.entries((st && st.src) || {})) {
    if (k.startsWith('kap-') || !v || v.n < 5) continue;
    out.push({ k, ad: srcName(k), n: v.n, avg: (3 * v.h - v.s + (v.r0 || 0)) / v.n, hit: v.h / v.n });
  }
  return out.sort((a, b) => b.avg - a.avg).slice(0, 7);
}

// Sinyalleri hisse + kaynak başına ilk sinyale indir, en yeni üstte
export function firstPerSym(list) {
  const seen = new Map();
  for (const x of [...list].sort((a, b) => a.t - b.t)) { const k = x.sym + '|' + x.src; if (!seen.has(k)) seen.set(k, x); }
  return [...seen.values()].sort((a, b) => b.t - a.t);
}

export const tr = (v, d = 2) => (v == null || !isFinite(v)) ? '–' : Number(v).toLocaleString('tr-TR', { minimumFractionDigits: d, maximumFractionDigits: d });
export const sgn = (v, d = 2) => (v == null || !isFinite(v)) ? '–' : (v >= 0 ? '+' : '−') + '%' + tr(Math.abs(v), d);
