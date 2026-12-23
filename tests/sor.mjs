import { sorRoute, sorLines, sorCheck, sorClean, gemAsk, groqAsk, SOR_MAX, SOR_KISI, GEM_MODELS } from '../worker/src/sor.js';
let bad = 0; const ok = (n, c, x) => { console.log((c ? '✓ ' : '✗ ') + n + (c ? '' : ' — ' + JSON.stringify(x))); if (!c) bad++; };
const now = Date.parse('2026-12-23T12:00:00Z');
const D = { now, sig: [{ t: now - 36e5, src: 'algi', sym: 'THYAO', px: 338.25, o31: 1, tg: 1 }, { t: now - 3e6, src: 'kat3', sym: 'GRSEL', px: 214, og: -0.72 }, { t: now - 2e6, src: 'firsat-B', sym: 'SASA', px: 3.21 }],
  symSig: [{ t: now - 864e5, src: 'algi', sym: 'THYAO', px: 330, o31: 2 }], kart: [{ sym: 'ISCTR', t: now - 9e6, px: 12.17, lp: 12.25, stop: 12.2 }, { sym: 'YOK', t: now, px: 5, lp: null, stop: 4 }],
  kap: [{ t: now - 5e6, syms: 'ASELS', subj: 'Yeni iş ilişkisi', summ: 'Tutar 45 milyon', yon: 1 }], haber: [], ecal: [{ t: now + 864e5, c: 'TR', ti: 'Net Foreign Exchange Reserves', p: 35.19 }],
  lab: { at: now, weeks: ['2026-12-14'], rows: [{ k: 'algi', ad: 'Algı', w: [{ n: 437, r: -0.01 }] }, { k: 'radar', ad: 'x', w: [{ n: 1, r: 9 }] }] }, tedbir: { THYAO: [{ k: 'yip', t: now }] } };
const L = sorLines(D, { s: ['THYAO'], f: { THYAO: { px: 340.5, ch: 1.2, sup: 336 } }, m: ['BIST 100: 10.900'] }), J = L.join('\n');
ok('veri satırları: sinyal, sonuç, açık kart, haber, takvim, karne, tedbir', /THYAO · Algı · sinyal fiyatı 338,25 · hedefe ulaştı · Telegram grubuna gitti|SON 14 GÜN/.test(J) && /GRSEL · EMA Katman .* kapandı, sonuç %-0,72/.test(J) && /ISCTR .*stopa uzaklık %\+0,41/.test(J) && /ASELS · KAP: Yeni iş/.test(J) && /35,19/.test(J) && /%-0,01 \/ 437/.test(J) && /Yakın İzleme/.test(J), J);
ok('eksik fiyatlı kart ve bozuk değer yazılmaz', !/YOK|null|undefined|NaN/.test(J), J);
const c = sorCheck('ISCTR son 12,25 patron. Hedefi 13,90 olabilir.\n- 7 sinyal geldi.\n- 23 Aralık günü %-0,72 ile kapandı.', L);
ok('uydurma rakamlı cümle atılır, doğru olanlar kalır', c.cut === 1 && /12,25/.test(c.txt) && !/13,90/.test(c.txt) && /7 sinyal/.test(c.txt) && /23 Aralık/.test(c.txt), c);
ok('temizleme', sorClean('**A** x.\n\n• b') === 'A x.\n- b', sorClean('**A** x.\n\n• b'));
const G = (t, st = 200) => ({ ok: st === 200, status: st, json: async () => ({ candidates: [{ content: { parts: [{ text: 'düşünce', thought: true }, { text: t }] } }] }) });
let urls = []; const r1 = await gemAsk('K', [], now, async (u, o) => { urls.push(u); if (o.headers['x-goog-api-key'] !== 'K' || u.includes('K&') || u.includes('key=')) throw 1; return urls.length < 3 ? G('', urls.length === 1 ? 404 : 429) : G('tamam'); });
ok('model yoksa/kota doluysa sıradakine geçer, düşünce metni alınmaz, anahtar adrese yazılmaz', r1.txt === 'tamam' && r1.m === GEM_MODELS[2], r1);
urls = []; await gemAsk('K', [], now + 1000, async u => { urls.push(u); return G('x'); }); ok('dolu modele 1 dk gidilmez', urls.length === 1 && urls[0].includes(GEM_MODELS[2]), urls);
urls = []; const r3 = await gemAsk('K', [], now + 9e7, async u => { urls.push(u); return G('', 403); }); ok('anahtar hatasında durur', urls.length === 1 && /anahtar/.test(r3.err), r3);
const M = {}; const env0 = { BT: { prepare: q => { const o = { bind: (...a) => { o.a = a; return o; }, run: async () => { M.sor_n = o.a[0]; }, all: async () => ({ results: [] }), first: async () => (/sor_n/.test(q) && M.sor_n ? { v: M.sor_n } : null) }; return o; } } };
const json = (o, st) => ({ o, st: st || 200 }), req = b => ({ method: 'POST', text: async () => JSON.stringify(b) }); let ai = 0, body = '';
const env = { ...env0, GEMINI_KEY: 'gizli', AI: { run: async () => { ai++; return { response: 'Yedek cevap patron.' }; } } }, T = now + 2e8;
const a1 = await sorRoute(req({ q: 'Durum ne?', h: [{ q: 'önce', a: 'cevap' }] }), env, json, { own: 1, dev: 'a' }, T, async (u, o) => { body = o.body; return G('Bugün sinyal yok patron.'); });
ok('Gemini cevabı döner, sayaç yazılır, önceki konuşma gider', a1.o.ok && a1.o.ad === 'Gemini' && JSON.parse(M.sor_n).by.Gemini === 1 && /önce/.test(body) && ai === 0 && !body.includes('gizli'), a1.o);
const a2 = await sorRoute(req({ q: 'Durum ne?' }), env, json, { own: 1, dev: 'a' }, T, async () => G('', 500)); ok('Gemini hata verirse yedek cevaplar', a2.o.ok && a2.o.ad === 'Gemma' && a2.o.gerr, a2.o);
const a3 = await sorRoute(req({ q: 'Durum ne?' }), { ...env, GEMINI_KEY: '' }, json, {}, T, async () => { throw 1; }); ok('anahtar yokken yedek çalışır', a3.o.ok && a3.o.ad === 'Gemma' && !a3.o.gerr, a3.o);
const Q = (t, st = 200) => ({ ok: st === 200, status: st, json: async () => ({ choices: [{ message: { content: t } }] }) }); let sira = [], gb = null;
const a4 = await sorRoute(req({ q: 'Durum ne?' }), { ...env, GROQ_KEY: 'g' }, json, { own: 1, dev: 'a' }, T + 1e5, async (u, o) => { sira.push(u.includes('groq') ? 'groq' : 'gemini'); if (u.includes('groq')) { gb = JSON.parse(o.body); return Q('Groq cevabı patron.'); } return G('', 429); });
ok('Gemini dolunca Groq devralır', a4.o.ok && a4.o.ad === 'Groq' && sira[0] === 'gemini' && sira.at(-1) === 'groq' && gb.messages[0].role === 'system' && gb.messages.at(-1).content.length < 12000, [a4.o, sira]);
const a5 = await sorRoute(req({ q: 'Durum ne?' }), { ...env, GROQ_KEY: 'g' }, json, { own: 1, dev: 'a' }, T + 101e3, async () => Q('', 429)); ok('ikisi de doluysa Gemma devralır', a5.o.ok && a5.o.ad === 'Gemma', a5.o);
ok('üyeye/anonime kapalı', (await sorRoute(req({ q: 'Durum?' }), env, json, { anon: 1 }, T)).st === 403);
M.sor_n = JSON.stringify({ d: new Date(T + 108e5).toISOString().slice(0, 10), n: 30, c: { x: SOR_KISI } }); ok('arkadaş başına günlük sınır, başkasını etkilemez', /hakkın doldu/.test((await sorRoute(req({ q: 'Durum?' }), env, json, { dev: 'x' }, T)).o.err) && (await sorRoute(req({ q: 'Durum?' }), env, json, { dev: 'y' }, T, async () => G('İyi günler.'))).o.ok);
M.sor_n = JSON.stringify({ d: new Date(T + 108e5).toISOString().slice(0, 10), n: SOR_MAX, g: 0 }); ok('günlük sınır', /hakkı doldu/.test((await sorRoute(req({ q: 'Durum?' }), env, json, { own: 1, dev: 'a' }, T)).o.err));
ok('boş soru reddedilir', (await sorRoute(req({ q: '' }), env, json, { own: 1, dev: 'a' }, T)).st === 400);
console.log(bad ? "PUSULA'YA SOR: " + bad + ' HATA' : "PUSULA'YA SOR: hepsi geçti"); process.exit(bad ? 1 : 0);
