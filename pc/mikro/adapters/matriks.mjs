// Matriks adaptörü (v15.26, 02.12): PusulaDerinlik robotu v4'ün saniyelik gövdesi → NormalizedMarketEvent.
// Gövde: { t: ms, s: { SYM: { b: [[px, lot]…], a: [[px, lot]…], l: son fiyat|null, v: günlük toplam lot|null } } }
// Robot tek tek işlemi vermiyor: günlük toplam lot (v) artınca aradaki fark son fiyattan (l) TEK işlem sayılır, tarafı motor tahmin eder (side 'U').
// Defter her saniye gönderilir (aynı görüntü motora 'defter canlı' bilgisidir; değişmeyen kademe fark üretmez). Veri biçimi değişirse YALNIZ bu dosya değişir.
export const name = 'matriks';
const num = x => typeof x === 'number' && isFinite(x);
const lv = a => (Array.isArray(a) ? a : []).map(r => [+r[0], +r[1], null]).filter(r => r[0] > 0 && r[1] >= 0);

export function makeState() { return { syms: new Map(), n: 0 }; }

export function toEvents(body, st, rts = Date.now()) {
  if (!body || typeof body !== 'object' || !body.s || typeof body.s !== 'object') return [];
  const out = [], ts = num(body.t) ? body.t : null;
  out.push({ v: 1, src: name, type: 'hb', ts, rts, seq: null, hb: { robotTs: ts } });
  for (const sym of Object.keys(body.s)) {
    if (!/^[A-Z0-9.]{1,12}$/.test(sym)) continue;
    const x = body.s[sym] || {}, bids = lv(x.b), asks = lv(x.a);
    let S = st.syms.get(sym); if (!S) { S = { key: '', vol: null, last: null }; st.syms.set(sym, S); }
    const last = num(x.l) && x.l > 0 ? x.l : null, vol = num(x.v) && x.v >= 0 ? x.v : null;
    if (last || vol != null) out.push({ v: 1, src: name, sym, type: 'quote', ts, rts, seq: null, quote: { last, vol } });
    if (vol != null) {
      if (S.vol != null && vol > S.vol && (last || S.last)) out.push({ v: 1, src: name, sym, type: 'trade', ts, rts, seq: null, trade: { px: last || S.last, qty: vol - S.vol, side: 'U', buyer: null, seller: null, id: null } });
      S.vol = vol;   // gün başında küçülürse yeni başlangıç olarak alınır
    }
    if (last) S.last = last;
    if (bids.length && asks.length) {
      out.push({ v: 1, src: name, sym, type: 'book', ts, rts, seq: null, book: { snap: true, bids, asks } });
    }
  }
  st.n++;
  return out;
}
