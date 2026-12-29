// Pusula'nın ışık taraması (WebGL). Ekran görünmezken ve "hareketi azalt" açıkken durur; WebGL yoksa düz zemin kalır.
const FS = `precision mediump float;uniform vec2 r;uniform float t;uniform float pr;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){vec2 uv=(gl_FragCoord.xy-.5*r)/(min(r.x,r.y)*.5)*(170./160.);float d=length(uv);float a=atan(uv.y,uv.x);
float inside=1.-smoothstep(.985,1.,d);
float s=mod(-t*.9,6.2832);float da=mod(a-s+6.2832,6.2832);float tr=exp(-da*1.6)*(1.-exp(-da*10.))*inside;
float g=abs(fract(d*3.)-.5);float ring=smoothstep(.47,.5,g)*inside;
float sp=(1.-smoothstep(0.,.008,abs(sin(a*2.))))*.3*inside;
vec3 base=mix(vec3(.02,.075,.09),vec3(.05,.2,.22),1.-smoothstep(0.,1.05,d))*inside;
vec3 hot=mix(vec3(1.,.55,.4),vec3(.24,.9,.7),pr);
vec3 c=base+hot*tr*.34+vec3(.1,.35,.33)*ring*.5+vec3(.1,.3,.3)*sp;
c+=vec3(.15,.5,.45)*(1.-smoothstep(0.,.025,abs(d-1.)))*.9;
c+=(h(gl_FragCoord.xy+t)-.5)*.02*inside;
gl_FragColor=vec4(c,1.);}`;

export const SWEEP = 0.9;   // rad/sn, noktaların parlaması için de kullanılır

export function sonar(cv, getP) {
  let gl = null, draw = null, vis = false, raf = 0, last = 0, still = false;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  try {
    gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (gl) {
      const sh = (ty, src) => { const o = gl.createShader(ty); gl.shaderSource(o, src); gl.compileShader(o); return gl.getShaderParameter(o, gl.COMPILE_STATUS) ? o : null; };
      const v = sh(gl.VERTEX_SHADER, 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}'), f = sh(gl.FRAGMENT_SHADER, FS);
      if (v && f) {
        const pg = gl.createProgram(); gl.attachShader(pg, v); gl.attachShader(pg, f); gl.linkProgram(pg);
        if (gl.getProgramParameter(pg, gl.LINK_STATUS)) {
          gl.useProgram(pg);
          const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
          const L = gl.getAttribLocation(pg, 'p'); gl.enableVertexAttribArray(L); gl.vertexAttribPointer(L, 2, gl.FLOAT, false, 0, 0);
          const uR = gl.getUniformLocation(pg, 'r'), uT = gl.getUniformLocation(pg, 't'), uP = gl.getUniformLocation(pg, 'pr');
          draw = t => {
            const k = Math.min(devicePixelRatio || 1, 1.5), w = Math.round(cv.clientWidth * k), hh = Math.round(cv.clientHeight * k);
            if (!w || !hh) return;
            if (cv.width !== w || cv.height !== hh) { cv.width = w; cv.height = hh; gl.viewport(0, 0, w, hh); }
            gl.uniform2f(uR, w, hh); gl.uniform1f(uT, t); gl.uniform1f(uP, getP()); gl.drawArrays(gl.TRIANGLES, 0, 3);
          };
        }
      }
    }
  } catch (e) { draw = null; }
  const t0 = performance.now();
  const io = new IntersectionObserver(e => { vis = e[0].isIntersecting; });
  io.observe(cv);
  const loop = now => {
    raf = requestAnimationFrame(loop);
    if (!draw || !vis || document.hidden) return;
    if (reduce.matches) { if (!still) { draw(2); still = true; } return; }
    still = false;
    if (now - last < 25) return;
    last = now; draw((now - t0) / 1000);
  };
  raf = requestAnimationFrame(loop);
  return { destroy() { cancelAnimationFrame(raf); io.disconnect(); } };
}
