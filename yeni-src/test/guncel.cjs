// guncelKontrol birim testi: farklı betik adı → bir kez yeniden açar; aynı → açmaz; 2 denemeden sonra durur
const { JSDOM, VirtualConsole } = require('jsdom');
const fs = require('fs');
const src = fs.readFileSync(process.argv[2], 'utf8').replace(/export /g, '');
async function t(serverJs, n0) {
  const dom = new JSDOM('<!DOCTYPE html><script type="module" src="./assets/index-AAA111.js"></script><body></body>', { url: 'https://x.io/yeni-terminal/yeni/', runScripts: 'outside-only', virtualConsole: new VirtualConsole() });
  const w = dom.window; 
  if (n0) w.sessionStorage.setItem('guncelN', String(n0));
  w.fetch = async () => ({ ok: true, text: async () => '<script type="module" crossorigin src="./assets/' + serverJs + '"></script>' });
  w.eval(src + '; window.__g = guncelKontrol;');
  let r; try { r = await w.__g(); } catch (e) { r = 'hata ' + e.message; }
  return { r };
}
(async () => {
  const a = await t('index-BBB222.js'), b = await t('index-AAA111.js'), c = await t('index-BBB222.js', 2);
  const ok = a.r === true && b.r === false && c.r === false;
  console.log(ok ? 'sürüm kontrolü: HEPSİ GEÇTİ' : 'sürüm kontrolü HATA ' + JSON.stringify({ a, b, c })); process.exit(ok ? 0 : 1);
})();
