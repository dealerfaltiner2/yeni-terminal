// ENF Katman motoru — yerel kaynak çekirdeği
const __name=(target,value)=>Object.defineProperty(target,"name",{value,configurable:true});
function rgPivot(b) {
  if (!b) return null;
  const P = (b.h + b.l + b.c) / 3, R = b.h - b.l;
  return { p: P, r1: 2 * P - b.l, s1: 2 * P - b.h, r2: P + R, s2: P - R, r3: b.h + 2 * (P - b.l), s3: b.l - 2 * (b.h - P) };
}
var __katmanInd = (function() {
  const module = { exports: {} };
  const exports = module.exports;
  "use strict";
  const isNum = /* @__PURE__ */ __name((x) => typeof x === "number" && isFinite(x), "isNum");
  function shift2(a, k) {
    const o = new Array(a.length).fill(null);
    for (let i = k; i < a.length; i++) o[i] = a[i - k];
    return o;
  }
  __name(shift2, "shift");
  function sma2(src, n) {
    const out = new Array(src.length).fill(null);
    let sum = 0, cnt = 0;
    for (let i = 0; i < src.length; i++) {
      if (isNum(src[i])) {
        sum += src[i];
        cnt++;
      }
      if (i >= n && isNum(src[i - n])) {
        sum -= src[i - n];
        cnt--;
      }
      if (i >= n - 1 && cnt === n) out[i] = sum / n;
    }
    return out;
  }
  __name(sma2, "sma");
  function expAvg(src, n, alpha) {
    const out = new Array(src.length).fill(null);
    let start = -1, run = 0;
    for (let i = 0; i < src.length; i++) {
      if (isNum(src[i])) {
        run++;
        if (run === n) {
          start = i;
          break;
        }
      } else run = 0;
    }
    if (start < 0) return out;
    let s = 0;
    for (let k = start - n + 1; k <= start; k++) s += src[k];
    let e = s / n;
    out[start] = e;
    for (let i = start + 1; i < src.length; i++) if (isNum(src[i])) {
      e = alpha * src[i] + (1 - alpha) * e;
      out[i] = e;
    }
    return out;
  }
  __name(expAvg, "expAvg");
  const ema2 = /* @__PURE__ */ __name((src, n) => expAvg(src, n, 2 / (n + 1)), "ema");
  const rma2 = /* @__PURE__ */ __name((src, n) => expAvg(src, n, 1 / n), "rma");
  function change(src) {
    const o = new Array(src.length).fill(null);
    for (let i = 1; i < src.length; i++) if (isNum(src[i]) && isNum(src[i - 1])) o[i] = src[i] - src[i - 1];
    return o;
  }
  __name(change, "change");
  function trueRange(h, l, c) {
    const o = new Array(h.length);
    for (let i = 0; i < h.length; i++) o[i] = i === 0 ? h[0] - l[0] : Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
    return o;
  }
  __name(trueRange, "trueRange");
  const atr = /* @__PURE__ */ __name((h, l, c, n) => rma2(trueRange(h, l, c), n), "atr");
  function stdev2(src, n) {
    const m = sma2(src, n), o = new Array(src.length).fill(null);
    for (let i = n - 1; i < src.length; i++) {
      if (m[i] == null) continue;
      let s = 0;
      for (let k = i - n + 1; k <= i; k++) {
        const d = src[k] - m[i];
        s += d * d;
      }
      o[i] = Math.sqrt(s / n);
    }
    return o;
  }
  __name(stdev2, "stdev");
  function highest2(src, n) {
    const o = new Array(src.length).fill(null);
    for (let i = n - 1; i < src.length; i++) {
      let m = -Infinity;
      for (let k = i - n + 1; k <= i; k++) if (src[k] > m) m = src[k];
      o[i] = m;
    }
    return o;
  }
  __name(highest2, "highest");
  function lowest2(src, n) {
    const o = new Array(src.length).fill(null);
    for (let i = n - 1; i < src.length; i++) {
      let m = Infinity;
      for (let k = i - n + 1; k <= i; k++) if (src[k] < m) m = src[k];
      o[i] = m;
    }
    return o;
  }
  __name(lowest2, "lowest");
  function barssince2(cond) {
    const o = new Array(cond.length).fill(null);
    let last = -1;
    for (let i = 0; i < cond.length; i++) {
      if (cond[i]) last = i;
      o[i] = last < 0 ? null : i - last;
    }
    return o;
  }
  __name(barssince2, "barssince");
  function crossover2(a, b) {
    const o = new Array(a.length).fill(false);
    for (let i = 1; i < a.length; i++) if (isNum(a[i]) && isNum(b[i]) && isNum(a[i - 1]) && isNum(b[i - 1]) && a[i - 1] <= b[i - 1] && a[i] > b[i]) o[i] = true;
    return o;
  }
  __name(crossover2, "crossover");
  function macd2(close, f, s, sig) {
    const a = ema2(close, f), b = ema2(close, s);
    const line = a.map((x, i) => x == null || b[i] == null ? null : x - b[i]);
    const signal = ema2(line, sig);
    const hist = line.map((x, i) => x == null || signal[i] == null ? null : x - signal[i]);
    return { line, signal, hist };
  }
  __name(macd2, "macd");
  function rsi2(close, n) {
    const ch = change(close);
    const up = ch.map((x) => x == null ? null : Math.max(x, 0)), dn = ch.map((x) => x == null ? null : Math.max(-x, 0));
    const au = rma2(up, n), ad = rma2(dn, n);
    return au.map((u, i) => {
      const d = ad[i];
      if (u == null || d == null) return null;
      if (d === 0) return 100;
      if (u === 0) return 0;
      return 100 - 100 / (1 + u / d);
    });
  }
  __name(rsi2, "rsi");
  function vwma(close, vol, n) {
    const o = new Array(close.length).fill(null);
    let pv = 0, vv = 0;
    for (let i = 0; i < close.length; i++) {
      pv += close[i] * vol[i];
      vv += vol[i];
      if (i >= n) {
        pv -= close[i - n] * vol[i - n];
        vv -= vol[i - n];
      }
      if (i >= n - 1 && vv > 0) o[i] = pv / vv;
    }
    return o;
  }
  __name(vwma, "vwma");
  function vwap(hlc3, vol, dayKey) {
    const o = new Array(hlc3.length).fill(null);
    let day = null, pv = 0, vv = 0;
    for (let i = 0; i < hlc3.length; i++) {
      if (dayKey[i] !== day) {
        day = dayKey[i];
        pv = 0;
        vv = 0;
      }
      pv += hlc3[i] * vol[i];
      vv += vol[i];
      o[i] = vv > 0 ? pv / vv : hlc3[i];
    }
    return o;
  }
  __name(vwap, "vwap");
  function dmi2(h, l, c, diLen, adxLen) {
    const n = h.length, pdm = new Array(n).fill(null), mdm = new Array(n).fill(null), trr = new Array(n).fill(null);
    for (let i = 1; i < n; i++) {
      const up = h[i] - h[i - 1], dn = l[i - 1] - l[i];
      pdm[i] = up > dn && up > 0 ? up : 0;
      mdm[i] = dn > up && dn > 0 ? dn : 0;
      trr[i] = Math.max(h[i] - l[i], Math.abs(h[i] - c[i - 1]), Math.abs(l[i] - c[i - 1]));
    }
    const tr_ = rma2(trr, diLen), p = rma2(pdm, diLen), m = rma2(mdm, diLen);
    const plus = p.map((x, i) => x == null || !tr_[i] ? null : 100 * x / tr_[i]);
    const minus = m.map((x, i) => x == null || !tr_[i] ? null : 100 * x / tr_[i]);
    const dx = plus.map((x, i) => {
      if (x == null || minus[i] == null) return null;
      const s = x + minus[i];
      return Math.abs(x - minus[i]) / (s === 0 ? 1 : s);
    });
    const adx = rma2(dx, adxLen).map((x) => x == null ? null : 100 * x);
    return { plus, minus, adx };
  }
  __name(dmi2, "dmi");
  function supertrend2(h, l, c, factor, len) {
    const n = h.length, at = atr(h, l, c, len);
    const dir = new Array(n).fill(null), st = new Array(n).fill(null);
    let prevLower = 0, prevUpper = 0, prevST = null, prevAtr = null;
    for (let i = 0; i < n; i++) {
      const src = (h[i] + l[i]) / 2;
      if (at[i] == null) {
        prevAtr = at[i];
        continue;
      }
      let lower = src - factor * at[i], upper = src + factor * at[i];
      const cPrev = i > 0 ? c[i - 1] : c[i];
      lower = lower > prevLower || cPrev < prevLower ? lower : prevLower;
      upper = upper < prevUpper || cPrev > prevUpper ? upper : prevUpper;
      let d;
      if (prevAtr == null) d = 1;
      else if (prevST != null && prevST === prevUpper) d = c[i] > upper ? -1 : 1;
      else d = c[i] < lower ? 1 : -1;
      dir[i] = d;
      st[i] = d === -1 ? lower : upper;
      prevLower = lower;
      prevUpper = upper;
      prevST = st[i];
      prevAtr = at[i];
    }
    return { dir, st };
  }
  __name(supertrend2, "supertrend");
  function sar2(h, l, start, inc, max) {
    const n = h.length, o = new Array(n).fill(null);
    if (n < 2) return o;
    let long = true, s = l[0], ep = h[0], af = start;
    o[0] = s;
    for (let i = 1; i < n; i++) {
      let sn = s + af * (ep - s);
      if (long) {
        sn = Math.min(sn, l[i - 1], i >= 2 ? l[i - 2] : l[i - 1]);
        if (l[i] < sn) {
          long = false;
          sn = ep;
          ep = l[i];
          af = start;
        } else if (h[i] > ep) {
          ep = h[i];
          af = Math.min(af + inc, max);
        }
      } else {
        sn = Math.max(sn, h[i - 1], i >= 2 ? h[i - 2] : h[i - 1]);
        if (h[i] > sn) {
          long = true;
          sn = ep;
          ep = h[i];
          af = start;
        } else if (l[i] < ep) {
          ep = l[i];
          af = Math.min(af + inc, max);
        }
      }
      s = sn;
      o[i] = s;
    }
    return o;
  }
  __name(sar2, "sar");
  function cci2(src, n) {
    const m = sma2(src, n), o = new Array(src.length).fill(null);
    for (let i = n - 1; i < src.length; i++) {
      if (m[i] == null) continue;
      let d = 0;
      for (let k = i - n + 1; k <= i; k++) d += Math.abs(src[k] - m[i]);
      d /= n;
      o[i] = d === 0 ? 0 : (src[i] - m[i]) / (0.015 * d);
    }
    return o;
  }
  __name(cci2, "cci");
  function median2(src, n) {
    const o = new Array(src.length).fill(null);
    for (let i = n - 1; i < src.length; i++) {
      const w = [];
      let ok = true;
      for (let k = i - n + 1; k <= i; k++) {
        if (!isNum(src[k])) {
          ok = false;
          break;
        }
        w.push(src[k]);
      }
      if (!ok) continue;
      w.sort((a, b) => a - b);
      o[i] = w[Math.ceil(0.5 * n) - 1];
    }
    return o;
  }
  __name(median2, "median");
  function obv(close, vol) {
    const o = new Array(close.length);
    let s = 0;
    o[0] = 0;
    for (let i = 1; i < close.length; i++) {
      if (close[i] > close[i - 1]) s += vol[i];
      else if (close[i] < close[i - 1]) s -= vol[i];
      o[i] = s;
    }
    return o;
  }
  __name(obv, "obv");
  function wma(src, n) {
    const out = new Array(src.length).fill(null);
    const den = n * (n + 1) / 2;
    for (let i = n - 1; i < src.length; i++) {
      let s = 0, ok = true;
      for (let k = 0; k < n; k++) {
        const v = src[i - n + 1 + k];
        if (!isNum(v)) {
          ok = false;
          break;
        }
        s += v * (k + 1);
      }
      if (ok) out[i] = s / den;
    }
    return out;
  }
  __name(wma, "wma");
  module.exports = { isNum, shift: shift2, sma: sma2, ema: ema2, rma: rma2, change, trueRange, atr, stdev: stdev2, highest: highest2, lowest: lowest2, barssince: barssince2, crossover: crossover2, macd: macd2, rsi: rsi2, vwma, vwap, dmi: dmi2, supertrend: supertrend2, sar: sar2, cci: cci2, median: median2, obv, wma };
  return module.exports;
})();
var __katmanScore = (function() {
  const require2 = /* @__PURE__ */ __name(() => __katmanInd, "require");
  const module = { exports: {} };
  const exports = module.exports;
  "use strict";
  const I = require2("./katman-ind.js");
  function score(bars, opt) {
    const o = Object.assign({ aN: 12, mF: 8, mS: 17, sqLen: 20, bbMult: 2, kcMult: 1.5, ribMult: 0.5, boVol: 1.5, adxLen: 14, adxTh: 20, vwmaLen: 20, tick: 0.01, dayKey: null }, opt || {});
    const n = bars.length;
    const O = bars.map((b) => b.o), H = bars.map((b) => b.h), L = bars.map((b) => b.l), C = bars.map((b) => b.c), V = bars.map((b) => b.v);
    const HLC3 = bars.map((b) => (b.h + b.l + b.c) / 3);
    const day = o.dayKey || bars.map((b) => new Date(b.t * 1e3).toISOString().slice(0, 10));
    const atr14 = I.atr(H, L, C, 14);
    const sqDev = I.stdev(C, o.sqLen), sqAtr = I.atr(H, L, C, o.sqLen);
    const e5 = I.ema(C, 5), e8 = I.ema(C, 8), e13 = I.ema(C, 13), e20 = I.ema(C, 20);
    const ttmSq = C.map((_, i) => sqDev[i] == null || sqAtr[i] == null ? false : o.bbMult * sqDev[i] < o.kcMult * sqAtr[i]);
    const ribTight = C.map((_, i) => {
      if (e5[i] == null || e8[i] == null || e13[i] == null || e20[i] == null || atr14[i] == null) return false;
      const mx = Math.max(e5[i], e8[i], e13[i], e20[i]), mn = Math.min(e5[i], e8[i], e13[i], e20[i]);
      return mx - mn < o.ribMult * atr14[i];
    });
    const bsSq = I.barssince(C.map((_, i) => ttmSq[i] || ribTight[i]));
    const recentSq = bsSq.map((x) => x != null && x <= o.aN);
    const hiPrev = I.shift(I.highest(H, o.aN), 1);
    const closePos = C.map((c, i) => H[i] > L[i] ? (c - L[i]) / (H[i] - L[i]) : 0.5);
    const volAvg = I.sma(V, 20);
    const relVol = V.map((v, i) => volAvg[i] != null && volAvg[i] > 0 ? v / volAvg[i] : 0);
    const extUp = C.map((c, i) => atr14[i] != null && atr14[i] > 0 && e20[i] != null ? (c - e20[i]) / atr14[i] : 0);
    const M = I.macd(C, o.mF, o.mS, 9);
    const dmiR = I.dmi(H, L, C, o.adxLen, o.adxLen);
    const macdCrossUp = I.crossover(M.line, M.signal);
    const bsMac = I.barssince(macdCrossUp);
    const vwmaV = I.vwma(C, V, o.vwmaLen);
    const vwapV = I.vwap(HLC3, V, day);
    const st = I.supertrend(H, L, C, 3, 10);
    const sarV = I.sar(H, L, 0.02, 0.02, 0.2);
    const cciV = I.cci(HLC3, 20);
    const atrSma = I.sma(atr14, 20);
    const smaC20 = I.sma(C, 20);
    const bbW = C.map((c, i) => {
      const m = smaC20[i];
      return m == null || sqDev[i] == null ? null : 4 * sqDev[i] / Math.max(m, o.tick);
    });
    const bbMed = I.median(bbW, 50);
    const obvV = I.obv(C, V);
    const obvE = I.ema(obvV, 20);
    const mfm = C.map((c, i) => H[i] !== L[i] ? (c - L[i] - (H[i] - c)) / (H[i] - L[i]) : 0);
    const cmfNum = I.sma(mfm.map((m, i) => m * V[i]), 20).map((x) => x == null ? null : x * 20), cmfDen = I.sma(V, 20).map((x) => x == null ? null : x * 20);
    const forceV = I.ema(C.map((c, i) => i === 0 ? null : (c - C[i - 1]) * V[i]), 13);
    const rsiS = I.rsi(C, 14);
    const hh = I.highest(rsiS, 14), ll = I.lowest(rsiS, 14);
    const stochRaw = rsiS.map((r, i) => r == null || hh[i] == null || hh[i] === ll[i] ? null : 100 * (r - ll[i]) / (hh[i] - ll[i]));
    const stochK = I.sma(stochRaw, 3), stochD = I.sma(stochK, 3);
    const c24 = I.crossover(stochK, stochD);
    const hi9 = I.highest(H, 9), lo9 = I.lowest(L, 9), hi26 = I.highest(H, 26), lo26 = I.lowest(L, 26), hi52 = I.highest(H, 52), lo52 = I.lowest(L, 52);
    const tenkan = C.map((_, i) => hi9[i] == null || lo9[i] == null ? null : (hi9[i] + lo9[i]) / 2);
    const kijun = C.map((_, i) => hi26[i] == null || lo26[i] == null ? null : (hi26[i] + lo26[i]) / 2);
    const senA = C.map((_, i) => tenkan[i] == null || kijun[i] == null ? null : (tenkan[i] + kijun[i]) / 2);
    const senB = C.map((_, i) => hi52[i] == null || lo52[i] == null ? null : (hi52[i] + lo52[i]) / 2);
    const ichLongA = C.map((c, i) => {
      if (i < 26 || tenkan[i] == null || kijun[i] == null || senA[i - 26] == null || senB[i - 26] == null) return false;
      const cloudTop = Math.max(senA[i - 26], senB[i - 26]);
      return tenkan[i] > kijun[i] && c > cloudTop;
    });
    const kcBasis = I.ema(C, 20);
    const kcRng = I.ema(I.trueRange(H, L, C), 20);
    const kcLowA = C.map((_, i) => kcBasis[i] == null || kcRng[i] == null ? null : kcBasis[i] - o.kcMult * kcRng[i]);
    const kcLongA = C.map((c, i) => {
      if (i < 2 || kcLowA[i] == null || kcLowA[i - 1] == null || kcLowA[i - 2] == null) return false;
      const touch = L[i] <= kcLowA[i] || L[i - 1] <= kcLowA[i - 1] || L[i - 2] <= kcLowA[i - 2];
      return touch && c > kcLowA[i];
    });
    const wma10 = I.wma(C, 10), wma20 = I.wma(C, 20);
    const hmaRaw = C.map((_, i) => wma10[i] == null || wma20[i] == null ? null : 2 * wma10[i] - wma20[i]);
    const hmaV = I.wma(hmaRaw, 4);
    const hmaLongA = C.map((c, i) => i < 1 || hmaV[i] == null || hmaV[i - 1] == null ? false : hmaV[i] > hmaV[i - 1] && c > hmaV[i]);
    const out = new Array(n).fill(null);
    const byMinute = new Map();
    if(o.quality){
      let prior=null,session=null,slow=null;
      const levels=new Map();
      for(let j=0;j<n;j++){
        const b=bars[j],d=day[j],minute=Math.floor(b.t/60)%1440+180;
        if(!session||session.d!==d){
          prior=session;session={d,h:b.h,l:b.l,c:b.c,start:minute,end:minute};
          if(prior&&prior.start===600&&prior.end>=1079&&prior.end<=1090&&prior.h>prior.l) levels.set(d,rgPivot(prior));
        }
        session.h=Math.max(session.h,b.h);session.l=Math.min(session.l,b.l);session.c=b.c;session.end=minute;

      }
      out.observe=t=>{
        const q=out.quality.get(t),i=q?.idx;
        if(!q||i==null||i<52)return q;
        if(!slow)slow=I.ema(C,200);
        const b=bars[i],p=levels.get(day[i]),c=C[i],a=atr14[i],prev=C[i-1];
        const high=(j,k)=>Math.max(...H.slice(j,k)),low=(j,k)=>Math.min(...L.slice(j,k));
        const recent=low(i-6,i+1),past=low(i-20,i-6),u=L.lastIndexOf(recent,i),v=L.lastIndexOf(past,i-7);
        const div=z=>Number.isFinite(z[u])&&Number.isFinite(z[v])?recent<past&&z[u]>z[v]:null;
        const flow=(j,k,up)=>{let sum=0;for(;j<k;j++)if(up?C[j]>O[j]:C[j]<O[j])sum+=V[j];return sum};
        const top=high(i-6,i),oldTop=high(i-20,i-6),bottom=low(i-20,i),res=high(i-40,i);
        const lower=j=>smaC20[j]-o.bbMult*sqDev[j];
        const extra=[div(rsiS),div(M.hist),c24[i]&&stochK[i-1]<20,rsiS[i-1]<=50&&rsiS[i]>50,
          L[i]<=lower(i)&&c>lower(i),vwapV[i-1]>0&&prev<=vwapV[i-1]&&c>vwapV[i],
          L[i]<bottom&&c>bottom,top<oldTop&&c>top, recent>past,c>Math.max(top,oldTop),
          flow(i-4,i+1,false)<flow(i-9,i-4,false),flow(i-4,i+1,true)>flow(i-9,i-4,true),
          e20[i]>e20[i-1]&&e20[i-1]<=e20[i-2],slow[i]>0&&a>0?c>slow[i]&&c-slow[i]<=2*a:null,
          a>0?res-c>=a:null,c>b.o&&closePos[i]>=.75&&c-b.o>=(b.h-b.l)*.5,
          p?c>p.p:null,p&&day[i-1]===day[i]?prev<=p.p&&c>p.p:null,
          p?b.l<=p.s1&&c>p.s1:null,p&&a>0?p.r1-c>=a:null];
        const {idx,bits,...entry}=q;return {...entry,study:bits.toString(2).padStart(24,'0')+extra.map(z=>z==null?'?':z?'1':'0').join('')};
      };
    }
    if(o.quality) out.quality = new Map();
    for (let i = 0; i < n; i++) {
      const hl = /* @__PURE__ */ __name((a) => a != null ? a : null, "hl");
      const c1 = recentSq[i];
      const c2 = hiPrev[i] != null && C[i] > hiPrev[i];
      const c4 = closePos[i] >= 0.5;
      const c5 = relVol[i] >= o.boVol;
      const c6 = e5[i] != null && e13[i] != null && e20[i] != null && C[i] > e5[i] && C[i] > e13[i] && C[i] > e20[i];
      const c7 = M.line[i] != null && M.signal[i] != null && M.line[i] > M.signal[i];
      const c8 = extUp[i] <= 99;
      const adxV = dmiR.adx[i];
      const macdCrossRecent = bsMac[i] != null && bsMac[i] <= 3;
      const i1 = vwmaV[i] != null && C[i] > vwmaV[i];
      const i2 = vwapV[i] != null && C[i] > vwapV[i];
      const i3 = adxV != null && adxV >= o.adxTh;
      const i4 = macdCrossRecent;
      const i5 = M.hist[i] != null && i > 0 && M.hist[i - 1] != null && M.hist[i] > M.hist[i - 1];
      const n1 = st.dir[i] != null && st.dir[i] < 0;
      const n2 = sarV[i] != null && C[i] > sarV[i];
      const n4 = cciV[i] != null && cciV[i] > 0;
      const n5 = atr14[i] != null && atrSma[i] != null && i > 0 && atr14[i - 1] != null && atr14[i] > atrSma[i] && atr14[i] > atr14[i - 1];
      const n7 = bbW[i] != null && i > 0 && bbW[i - 1] != null && bbMed[i] != null && bbW[i] > bbW[i - 1] && bbW[i] > bbMed[i];
      const n8 = obvE[i] != null && obvV[i] > obvE[i];
      const cmfV = cmfDen[i] != null ? cmfNum[i] / Math.max(cmfDen[i], 1) : null;
      const n9 = cmfV != null && cmfV > 0;
      const n10 = forceV[i] != null && forceV[i] > 0;
      const c24b = c24[i];
      const ichL = ichLongA[i];
      const kcL = kcLongA[i];
      const hmaL = hmaLongA[i];
      const flags = [c1, c2, c4, c5, c6, c7, c8, i1, i2, i3, i4, i5, n1, n2, n4, n5, n7, n8, n9, n10, c24b, ichL, kcL, hmaL];
      out[i] = flags.reduce((s, f) => s + (f ? 1 : 0), 0);
      if(o.quality){
        const t=bars[i].t, minute=Math.floor(t/60)%1440;
        const prior=byMinute.get(minute)||[];
        const mean=prior.length>=3 ? prior.reduce((s,v)=>s+v,0)/prior.length : 0;
        const slot=mean>0?V[i]/mean:null;
        if(Number.isFinite(V[i]) && V[i]>=0){prior.push(V[i]);if(prior.length>20)prior.shift();byMinute.set(minute,prior);}
        if(i>=20 && Number.isFinite(relVol[i]) && volAvg[i]>0 && V[i]>=0){
          const names=[];
          if(c24[i]||c24[i-1]||c24[i-2])names.push('K/D');
          if(rsiS[i-1]!=null && rsiS[i]>50 && rsiS[i]>rsiS[i-1])names.push('RSI');
          if(i5||macdCrossUp[i])names.push('MACD');
          if(smaC20[i-1]!=null && smaC20[i]!=null && C[i]>smaC20[i] &&
            (C[i-1]<=smaC20[i-1] || (sqDev[i]!=null && C[i]>smaC20[i]+o.bbMult*sqDev[i])))names.push('Bollinger');
          const volume=relVol[i], momentum=names.length;
          const passB=out[i]>=18 && volume>=1.5 && (slot==null || slot>=1);
          const passC=passB && momentum>=2;
          out.quality.set(t,{idx:i,bits:flags.reduce((m,z)=>2*m+(z?1:0),0),score:out[i],volume,slot,flow:n8||n9,momentum,names,passB,passC,passD:passC&&out[i]>=20});
        }
      }
      if (o.flagsOut) o.flagsOut[i] = flags.map((f) => f ? 1 : 0);
    }
    return out;
  }
  __name(score, "score");
  module.exports = { score };
  return module.exports;
})();
var __katmanS = (function() {
  const require2 = /* @__PURE__ */ __name((p) => String(p).indexOf("katman-ind") >= 0 ? __katmanInd : __katmanScore, "require");
  const module = { exports: {} };
  const exports = module.exports;
  "use strict";
  const I = require2("./katman-ind.js");
  const { score } = require2("./katman-score.js");
  const TR_OFF = 3 * 3600;
  const SESS_OPEN = 10 * 3600;
  function aggregate(bars, minutes) {
    const out = [];
    let cur = null, key = null;
    const step = minutes * 60;
    for (const b of bars) {
      const trT = b.t + TR_OFF;
      const dayStart = Math.floor(trT / 86400) * 86400 - TR_OFF;
      const rel = b.t - (dayStart + SESS_OPEN);
      const bucket = rel < 0 ? -1 : Math.floor(rel / step);
      const k = dayStart + "|" + bucket;
      if (k !== key) {
        if (cur) out.push(cur);
        const start = bucket < 0 ? b.t : dayStart + SESS_OPEN + bucket * step;
        cur = { t: start, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v };
        key = k;
      } else {
        cur.h = Math.max(cur.h, b.h);
        cur.l = Math.min(cur.l, b.l);
        cur.c = b.c;
        cur.v += b.v;
      }
    }
    if (cur) out.push(cur);
    return out;
  }
  __name(aggregate, "aggregate");
  const LOOKAHEAD_SHIFT5_SEC = 60;
  function mapLookahead(tfBars, vals, bars1, minutes) {
    const out = new Array(bars1.length).fill(null);
    const step = minutes * 60;
    const shift2 = minutes === 5 ? LOOKAHEAD_SHIFT5_SEC : 0;
    let j = -1;
    for (let k = 0; k < bars1.length; k++) {
      while (j + 1 < tfBars.length && tfBars[j + 1].t + step <= bars1[k].t + shift2) j++;
      out[k] = j >= 0 ? vals[j] : null;
    }
    return out;
  }
  __name(mapLookahead, "mapLookahead");
  function prepTf(bars, minutes) {
    const C = bars.map((b) => b.c);
    return { bars, C, e200: I.ema(C, 200), mins: minutes };
  }
  __name(prepTf, "prepTf");
  function simulate(bars1, opt) {
    const o = Object.assign({ aiMin: 18, gapEntry: 0.5, req5050: true, cross50Bars: 12, maxStopPct: 1.5, gapTarget: 2, tpMinDist: 0.3 }, opt || {});
    const n = bars1.length;
    const nat = o.native || {};
    const C1 = bars1.map((b) => b.c);
    const e20_1 = I.ema(C1, 20), e50_1 = I.ema(C1, 50), e200_1 = I.ema(C1, 200);
    const sc1 = score(bars1, { quality:true, aN: 12, mF: 8, mS: 17 });
    const prep1 = sc1.map((s, k) => s != null && e20_1[k] != null && e50_1[k] != null && s >= o.aiMin && e20_1[k] > e50_1[k]);
    const b5 = nat.b5 || aggregate(bars1, 5);
    const C5 = b5.map((b) => b.c);
    const sc5 = score(b5, { aN: 12, mF: 8, mS: 17 });
    const e20_5b = I.ema(C5, 20), e50_5b = I.ema(C5, 50), e200_5b = I.ema(C5, 200);
    const erk5b = b5.map((b, i) => sc5[i] != null && sc5[i] >= o.aiMin && b.c > b.o);
    const m5 = {
      erk: mapLookahead(b5, erk5b, bars1, 5),
      e20: mapLookahead(b5, e20_5b, bars1, 5),
      e50: mapLookahead(b5, e50_5b, bars1, 5),
      e200: mapLookahead(b5, e200_5b, bars1, 5),
      t: mapLookahead(b5, b5.map((b) => b.t), bars1, 5),
      c: mapLookahead(b5, C5, bars1, 5),
      o: mapLookahead(b5, b5.map((b) => b.o), bars1, 5),
      sc: mapLookahead(b5, sc5, bars1, 5)
    };
    const newBar5 = bars1.map((_, k) => k > 0 && m5.t[k] != null && m5.t[k - 1] !== m5.t[k]);
    const TGM = [15, 30, 60, 120, 240];
    const TG = TGM.map((min) => {
      let bt = nat.tf && nat.tf[String(min)];
      if (!bt) bt = aggregate(bars1, min);
      return mapLookahead(bt, I.ema(bt.map((b) => b.c), 200), bars1, min);
    });
    const tgv = /* @__PURE__ */ __name((k, j) => TG[j][k], "tgv");
    const ev = { entry: new Array(n).fill(0), stop: new Array(n).fill(0), tp: new Array(n).fill(0), pos: new Array(n).fill(0) };
    let inPos = false, entryPx = null, stopPx = null, tgtJ = -1, hitN = 0, reEntryOK = true;
    let p50 = null, p200 = null, lastX50 = 0;
    const trades = [];
    let cur = null;
    const live = { entryT: null, entryPx: null, stopPx: null, tgtPx: null, hits: 0 };
    const firstFar = /* @__PURE__ */ __name((k, start) => {
      if (start > 4) return -1;
      for (let j = start; j <= 4; j++) {
        const e2 = tgv(k, j);
        if (e2 != null && e2 > entryPx && Math.abs(m5.e20[k] - e2) / e2 * 100 >= o.gapTarget) return j;
      }
      return -1;
    }, "firstFar");
    for (let k = 0; k < n; k++) {
      if (newBar5[k]) {
        const e50 = m5.e50[k], e200 = m5.e200[k];
        if (p50 != null && p200 != null && p50 <= p200 && e50 > e200) lastX50 = m5.t[k];
        p50 = e50;
        p200 = e200;
      }
      const st50Up = m5.e50[k] != null && m5.e200[k] != null && m5.e50[k] > m5.e200[k];
      const st50Rec = lastX50 > 0 && m5.t[k] - lastX50 <= o.cross50Bars * 300;
      const cond5050 = !o.req5050 || st50Up && st50Rec;
      const gap5 = m5.e200[k] > 0 ? Math.abs(m5.e20[k] - m5.e200[k]) / m5.e200[k] * 100 : 100;
      if (k > 0 && e20_1[k] != null && e200_1[k] != null && e20_1[k - 1] != null && e200_1[k - 1] != null && e20_1[k - 1] <= e200_1[k - 1] && e20_1[k] > e200_1[k]) reEntryOK = true;
      if (!inPos) {
        if (k > 0 && newBar5[k] && prep1[k - 1] && m5.erk[k] && reEntryOK && (m5.e20[k] > m5.e200[k] || gap5 < o.gapEntry) && cond5050 && e200_1[k - 1] > 0) {
          const cl5 = m5.c[k];
          const stopC = e200_1[k - 1];
          const riskP = (cl5 - stopC) / cl5 * 100;
          if (riskP > 0 && riskP <= o.maxStopPct) {
            inPos = true;
            entryPx = cl5;
            stopPx = stopC;
            hitN = 0;
            tgtJ = firstFar(k, 0);
            ev.entry[k] = 1;
            cur = { entryT: bars1[k].t, entryPx, stopAtEntry: stopC, hits: 0, mxPct: 0 };
          }
        }
      } else {
        stopPx = Math.max(stopPx, e200_1[k]);
        cur.mxPct = Math.max(cur.mxPct, (bars1[k].h / entryPx - 1) * 100);
        const isStop = bars1[k].c < stopPx;
        let tpHit = false, tpLvl = 0;
        if (tgtJ >= 0 && !isStop) {
          tpLvl = tgv(k, tgtJ);
          tpHit = tpLvl != null && bars1[k].h >= tpLvl && tpLvl > entryPx && Math.abs(m5.e20[k] - tpLvl) / tpLvl * 100 >= o.tpMinDist;
        }
        if (tgtJ >= 0 && tgv(k, tgtJ) != null && tgv(k, tgtJ) <= entryPx) tgtJ = firstFar(k, 0);
        if (isStop) {
          ev.stop[k] = 1;
          trades.push({ ...cur, exitT: bars1[k].t, exitPx: bars1[k].c, reason: "stop", stopRule: "trailing-close", pnl: (bars1[k].c / entryPx - 1) * 100 });
          inPos = false;
          reEntryOK = false;
          tgtJ = -1;
          entryPx = null;
          stopPx = null;
          cur = null;
        } else if (tpHit) {
          ev.tp[k] = 1;
          hitN++;
          cur.hits = hitN;
          const nxt = firstFar(k, tgtJ + 1);
          if (nxt >= 0) tgtJ = nxt;
          else {
            trades.push({ ...cur, exitT: bars1[k].t, exitPx: tpLvl, reason: "tp_son", pnl: (tpLvl / entryPx - 1) * 100 });
            inPos = false;
            reEntryOK = false;
            tgtJ = -1;
            entryPx = null;
            stopPx = null;
            cur = null;
          }
        }
      }
      ev.pos[k] = inPos ? 1 : 0;
    }
    const last = n - 1;
    if (inPos) {
      const tgt = tgtJ >= 0 ? tgv(last, tgtJ) : null;
      Object.assign(live, { entryT: cur.entryT, entryPx, stopPx, tgtPx: tgt, hits: hitN, lastC: bars1[last].c });
    }
    for(const t of trades) t.entryQuality=sc1.observe(t.entryT-60);
    if(inPos){const t=live;live.entryQuality=sc1.observe(t.entryT-60);}
    return { ev, trades, live: inPos ? live : null, state: { inPos, entryPx, stopPx, tgtJ, hitN } };
  }
  __name(simulate, "simulate");
  module.exports = { simulate, aggregate, mapLookahead };
  return module.exports;
})();
var __katmanFull = (function() {
  const module = { exports: {} };
  const exports = module.exports;
  const I = __katmanInd;
  const { score } = __katmanScore;
  const TR_OFF = 3 * 3600;
  const SESS_OPEN = 10 * 3600;
  function aggregate(bars, minutes) {
    const out = [];
    let cur = null, key = null;
    const step = minutes * 60;
    for (const b of bars) {
      const trT = b.t + TR_OFF;
      const dayStart = Math.floor(trT / 86400) * 86400 - TR_OFF;
      const rel = b.t - (dayStart + SESS_OPEN);
      const bucket = rel < 0 ? -1 : Math.floor(rel / step);
      const k = dayStart + "|" + bucket;
      if (k !== key) {
        if (cur) out.push(cur);
        const start = bucket < 0 ? b.t : dayStart + SESS_OPEN + bucket * step;
        cur = { t: start, o: b.o, h: b.h, l: b.l, c: b.c, v: b.v };
        key = k;
      } else {
        cur.h = Math.max(cur.h, b.h);
        cur.l = Math.min(cur.l, b.l);
        cur.c = b.c;
        cur.v += b.v;
      }
    }
    if (cur) out.push(cur);
    return out;
  }
  __name(aggregate, "aggregate");
  function mapLookahead(tfBars, vals, bars1, minutes) {
    const out = new Array(bars1.length).fill(null);
    const step = minutes * 60;
    let j = -1;
    for (let k = 0; k < bars1.length; k++) {
      while (j + 1 < tfBars.length && tfBars[j + 1].t + step <= bars1[k].t) j++;
      out[k] = j >= 0 ? vals[j] : null;
    }
    return out;
  }
  __name(mapLookahead, "mapLookahead");
  const z = /* @__PURE__ */ __name((x) => x == null || !isFinite(x) ? 0 : x, "z");
  const TF_SC = [[12, 8, 17], [12, 8, 17], [16, 8, 17], [8, 12, 26], [8, 12, 26], [8, 12, 26], [10, 12, 26], [10, 12, 26]];
  const TF_MIN = [1, 5, 15, 20, 30, 60, 120, 240];
  function tfSeries(bars, sc, aiMin, quality) {
    const C = bars.map((b) => b.c);
    const s = score(bars, { quality, aN: sc[0], mF: sc[1], mS: sc[2] });
    return {
      e20: I.ema(C, 20),
      e50: I.ema(C, 50),
      e200: I.ema(C, 200),
      cls: C,
      erk: bars.map((b, i) => s[i] != null && s[i] >= aiMin && b.c > b.o),
      s
    };
  }
  __name(tfSeries, "tfSeries");
  function simulate(bars1, opt) {
    const o = Object.assign({
      mode: "5dk",
      aiMin: 18,
      gapEntry: 0.5,
      req5050: true,
      cross50Bars: 12,
      maxStopPct: 1.5,
      gapTarget: 2,
      tpMinDist: 0.3,
      dipBars: 12,
      native: {}
    }, opt || {});
    const n = bars1.length;
    const nat = o.native || {};
    const b5 = nat.b5 || aggregate(bars1, 5);
    const bars = [
      bars1,
      b5,
      nat.tf && nat.tf["15"] || aggregate(bars1, 15),
      aggregate(b5, 20),
      nat.tf && nat.tf["30"] || aggregate(bars1, 30),
      nat.tf && nat.tf["60"] || aggregate(bars1, 60),
      aggregate(nat.tf && nat.tf["60"] || aggregate(bars1, 60), 120),
      aggregate(nat.tf && nat.tf["60"] || aggregate(bars1, 60), 240)
    ];
    const ser = bars.map((b, L) => tfSeries(b, TF_SC[L], o.aiMin,L===0));
    let gate1 = null;
    if (o.groupMin) {
      const fo = [];
      score(bars1, { aN: TF_SC[0][0], mF: TF_SC[0][1], mS: TF_SC[0][2], flagsOut: fo });
      const mg = o.groupMin;
      gate1 = fo.map((f) => {
        if (!f) return false;
        const A = f.slice(0, 7).reduce((x, y) => x + y, 0), B = f.slice(7, 16).reduce((x, y) => x + y, 0), C = f.slice(16, 20).reduce((x, y) => x + y, 0), D = f.slice(20, 24).reduce((x, y) => x + y, 0);
        return A >= mg[0] && B >= mg[1] && C >= mg[2] && D >= mg[3];
      });
      ser[0].erk = ser[0].erk.map((v, i) => v && gate1[i]);
    }
    const M = ser.map((s, L) => {
      if (L === 0) return { e20: s.e20, e200: s.e200, cls: s.cls, erk: s.erk, e50: s.e50, t: bars1.map((b) => b.t) };
      const mm = TF_MIN[L];
      return {
        e20: mapLookahead(bars[L], s.e20, bars1, mm),
        e200: mapLookahead(bars[L], s.e200, bars1, mm),
        e50: mapLookahead(bars[L], s.e50, bars1, mm),
        cls: mapLookahead(bars[L], s.cls, bars1, mm),
        erk: mapLookahead(bars[L], s.erk, bars1, mm),
        t: mapLookahead(bars[L], bars[L].map((b) => b.t), bars1, mm)
      };
    });
    const prep1 = bars1.map((_, k) => ser[0].s[k] != null && ser[0].s[k] >= o.aiMin && (!gate1 || gate1[k]) && ser[0].e20[k] != null && ser[0].e50[k] != null && ser[0].e20[k] > ser[0].e50[k]);
    const curE20 = new Array(8).fill(0), curE200 = new Array(8).fill(0), curCls = new Array(8).fill(0), curErk = new Array(8).fill(false);
    const pE20 = new Array(8).fill(0), pE200 = new Array(8).fill(0);
    const ev = { entry: new Array(n).fill(0), stop: new Array(n).fill(0), tp: new Array(n).fill(0), layer: new Array(n).fill(0), pos: new Array(n).fill(0) };
    const trades = [];
    let prepOn = false, inPos = false, reEntryOK = true, layer = 0, tgtJ = -1, hitN = 0;
    let entryPx = null, stopPx = null, rungPx = null, entryT = null, cur = null, entryK = 0, maxH = 0, upK = null;
    let dipArmed = false, below5 = false, armT = 0, legLow = null;
    let p50 = null, p200 = null, lastX50 = 0;
    const live = { entryPx: null, stopPx: null, tgtPx: null, layer: 0, hits: 0 };
    const firstFar = /* @__PURE__ */ __name((start, L) => {
      if (start > 7) return -1;
      for (let j = start; j <= 7; j++) {
        const e2 = z(curE200[j]);
        if (e2 > 0 && e2 > entryPx && Math.abs(curE20[L] - e2) / e2 * 100 >= o.gapTarget) return j;
      }
      return -1;
    }, "firstFar");
    const dist = /* @__PURE__ */ __name((L, j) => {
      let r = 0;
      if (j >= 0) {
        const e2 = curE200[j];
        if (e2 > 0) r = Math.abs(curE20[L] - e2) / e2 * 100;
      }
      return r;
    }, "dist");
    const fCross = /* @__PURE__ */ __name((L) => pE200[L] > 0 && pE20[L] <= pE200[L] && curE20[L] > curE200[L], "fCross");
    for (let k = 0; k < n; k++) {
      const b = bars1[k];
      const t = b.t;
      for (let L = 0; L < 8; L++) {
        curE20[L] = z(M[L].e20[k]);
        curE200[L] = z(M[L].e200[k]);
        curCls[L] = z(M[L].cls[k]);
        curErk[L] = !!M[L].erk[k];
      }
      curCls[0] = b.c;
      curErk[0] = !!ser[0].erk[k];
      const e20_1 = curE20[0], e200_1 = curE200[0], close1 = b.c;
      const e20_5 = curE20[1], e200_5 = curE200[1];
      const gap5 = e200_5 > 0 ? Math.abs(e20_5 - e200_5) / e200_5 * 100 : 100;
      const erk5 = curErk[1], erk1 = curErk[0];
      const e50_5 = z(M[1].e50[k]);
      if (p50 != null && p200 != null && p50 <= p200 && e50_5 > e200_5) lastX50 = t;
      p50 = e50_5;
      p200 = e200_5;
      const st5050Up = e50_5 > e200_5;
      const st5050Rec = lastX50 > 0 && t - lastX50 <= o.cross50Bars * 300;
      const cond5050 = !o.req5050 || st5050Up && st5050Rec;
      if (fCross(0)) reEntryOK = true;
      if (o.mode === "dip") {
        const cls5 = curCls[1];
        const cls5Below = cls5 < e20_5;
        if (cls5Below && !below5) {
          dipArmed = true;
          armT = t;
          legLow = b.l;
        }
        below5 = cls5Below;
        if (dipArmed && !inPos) {
          legLow = Math.min(legLow, b.l);
          if (t - armT > o.dipBars * 300) dipArmed = false;
        }
      }
      if (!inPos) {
        prepOn = prep1[k];
        if (o.mode === "5dk") {
          if (prepOn && erk5 && reEntryOK && (e20_5 > e200_5 || gap5 < o.gapEntry) && cond5050 && e200_1 > 0) {
            const entryC = curCls[1];
            const riskP = (entryC - e200_1) / entryC * 100;
            if (riskP > 0 && riskP <= o.maxStopPct) {
              inPos = true;
              entryPx = entryC;
              stopPx = e200_1;
              layer = 1;
              hitN = 0;
              entryT = t;
              entryK = k;
              maxH = entryC;
              upK = null;
              tgtJ = firstFar(2, 1);
              prepOn = false;
              ev.entry[k] = 1;
            }
          }
        } else {
          if (prepOn && dipArmed && erk1 && close1 > e20_1 && reEntryOK && e200_1 > 0) {
            const stopC = e200_1;
            const riskP = (close1 - stopC) / close1 * 100;
            if (riskP > 0 && riskP <= o.maxStopPct) {
              inPos = true;
              entryPx = close1;
              stopPx = stopC;
              layer = 1;
              hitN = 0;
              entryT = t;
              entryK = k;
              maxH = close1;
              upK = null;
              tgtJ = firstFar(2, 1);
              prepOn = false;
              dipArmed = false;
              ev.entry[k] = 1;
            }
          }
        }
      } else {
        if (layer < 7 && fCross(layer + 1)) {
          layer += 1;
          tgtJ = firstFar(layer + 1, layer);
          rungPx = curCls[layer];
          ev.layer[k] = 1;
        }
        if (tgtJ >= 0 && curE200[tgtJ] <= entryPx) tgtJ = firstFar(layer + 1, layer);
        stopPx = Math.max(stopPx, e200_1);
        maxH = Math.max(maxH, b.h);
        if (upK == null && b.h >= entryPx * 1.003) upK = k;
        const trailingStop = close1 < stopPx;
        const emaExit = o.exitCross === true && o.mode === "dip" && e20_1 < e200_1;
        const isStop = trailingStop || emaExit;
        const fixHit = !!(o.tpFix > 0 && o.mode === "dip" && !isStop && b.h >= entryPx * (1 + o.tpFix / 100));
        let tpHit = false, tpLvl = fixHit ? entryPx * (1 + o.tpFix / 100) : 0;
        if (!fixHit && tgtJ >= 0 && !isStop) {
          tpLvl = curE200[tgtJ];
          tpHit = b.h >= tpLvl && tpLvl > entryPx && dist(layer, tgtJ) >= o.tpMinDist;
        }
        let nxtJ = -1;
        if (tpHit) {
          hitN += 1;
          ev.tp[k] = 1;
          nxtJ = firstFar(tgtJ + 1, layer);
          if (nxtJ >= 0) tgtJ = nxtJ;
        }
        const closeTrade = isStop || fixHit || tpHit && nxtJ < 0;
        if (closeTrade) {
          const exitPx = isStop ? close1 : tpLvl;
          const pnl = (exitPx / entryPx - 1) * 100;
          trades.push({ entryT, entryPx, exitT: t, exitPx, reason: isStop ? "stop" : "son_hedef", stopRule: trailingStop ? "trailing-close" : emaExit ? "ema20-below-ema200" : null, hits: hitN, layer, pnl, dk: k - entryK, upDk: upK == null ? null : upK - entryK, mxPct: +((maxH / entryPx - 1) * 100).toFixed(3) });
          if (isStop) ev.stop[k] = 1;
          inPos = false;
          reEntryOK = false;
          layer = 0;
          tgtJ = -1;
          hitN = 0;
          stopPx = null;
          entryPx = null;
          rungPx = null;
        }
      }
      for (let L = 0; L < 8; L++) {
        pE20[L] = curE20[L];
        pE200[L] = curE200[L];
      }
      ev.pos[k] = inPos ? 1 : 0;
    }
    if (inPos) {
      Object.assign(live, {
        entryPx,
        stopPx,
        tgtPx: tgtJ >= 0 ? curE200[tgtJ] : null,
        layer,
        hits: hitN,
        entryT
      });
    }
    for(const t of trades) t.entryQuality=ser[0].s.observe(t.entryT);
    if(inPos){const t=live;live.entryQuality=ser[0].s.observe(t.entryT);}
    return { ev, trades, live: inPos ? live : null, state: { inPos, entryPx, stopPx, tgtJ, layer, hitN, dipArmed } };
  }
  __name(simulate, "simulate");
  module.exports = { simulate, aggregate, mapLookahead };
  return module.exports;
})();

export const indicators=__katmanInd;
export const score=__katmanScore.score;
export const katmanFull=__katmanFull;
export const katmanS=__katmanS;
