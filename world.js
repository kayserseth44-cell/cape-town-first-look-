// One living 3D Cape Town. Real heights, real satellite picture, no outside map service, no library.
export const BASE = [-20000, -28000, 30000, 19000], DET = [-6200, -10200, 12800, 5800];
const D = Math.PI / 180, CURVE = .87 / (2 * 6371000);
const VS = `#version 300 es
precision highp float; layout(location=0) in vec3 p; uniform mat4 M,T; uniform vec3 C,C2; out vec3 w; out vec4 t; out float d;
void main(){ vec3 q=p-C; float r=dot(q.xy,q.xy); q.z-=r*${CURVE.toExponential(6)}; d=length(q); w=p; gl_Position=M*vec4(q,1.);
 vec3 s=p-C2; s.z-=dot(s.xy,s.xy)*${CURVE.toExponential(6)}; t=T*vec4(s,1.); }`;
const LIB = `
float h21(vec2 p){ p=fract(p*vec2(.1031,.1030)); p+=dot(p,p.yx+33.33); return fract((p.x+p.y)*p.x*7.13); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
uniform vec3 uZen,uHor,uGlowC,uSun; uniform float uSpread; uniform float uStars,uTime,uClouds;
vec3 sky(vec3 v){ float e=max(v.z,0.); vec3 c=mix(uHor,uZen,pow(smoothstep(0.,.62,e),uSpread)); float s=max(dot(normalize(v.xy+1e-5),normalize(uSun.xy)),0.);
 c+=uGlowC*(pow(s,5.)*exp(-e*7.)+.35*pow(s,2.)*exp(-e*3.2)); return c; }
vec3 film(vec3 c){ c=max(c,0.); c=c*(1.+c*.12)/(1.+c*.38); return pow(c,vec3(.94)); }`;
const FS = weak => `#version 300 es
precision highp float; in vec3 w; in vec4 t; in float d; out vec4 o;
uniform sampler2D sB,sD,sBl,sDl,sBg,sDg,sT; uniform vec3 C; uniform vec4 bB,bD;
uniform vec3 uAmb,uDawnC,uDuskC,uDay; uniform float uLamps,uFog,uSat; uniform vec4 uKeep;
uniform vec4 uHold; uniform vec2 uRes; uniform float uPast,uEmpty;
${LIB}
void main(){
 vec2 ub=vec2((w.x-bB.x)/(bB.z-bB.x),(bB.w-w.y)/(bB.w-bB.y)), ud=vec2((w.x-bD.x)/(bD.z-bD.x),(bD.w-w.y)/(bD.w-bD.y));
 vec2 e=min(ud,1.-ud); float k=smoothstep(0.,.05,min(e.x,e.y));
 vec3 a=texture(sB,ub).rgb, L=texture(sBl,ub).rgb; vec2 be=min(ub,1.-ub); float g=texture(sBg,ub).r*smoothstep(0.,.03,min(be.x,be.y));
 vec3 a1=texture(sD,ud).rgb, L1=texture(sDl,ud).rgb; float g1=texture(sDg,ud).r;
 float soft_=1.-smoothstep(250.,1500.,d); if(soft_>0.) a1=mix(a1,textureLod(sD,ud,mix(2.,5.5,soft_)).rgb*vec3(.80,.80,.78),soft_); a=mix(a,a1,k); L=mix(L,L1,k); g=mix(g*.9,g1,k); a*=a;
 float wat=smoothstep(.35,.8,L.b); vec3 v=normalize(w-C);
 float near=1.-smoothstep(900.,5200.,d); if(near>0.){ float n=vn(w.xy*.09)*.6+vn(w.xy*.31)*.4; a*=1.+(n-.5)*.5*near*(1.-wat); }
 float lu=dot(a,vec3(.25,.6,.15)); a=mix(vec3(lu),a,uSat);
 vec3 c=a*(uAmb+uDay+uDawnC*L.r+uDuskC*L.g);
 if(wat>.01){ float r1=vn(w.xy*.012+uTime*.12)-.5, r2=vn(w.yx*.045-uTime*.3)-.5; float fall=exp(-d*.00007); vec3 n=normalize(vec3((r1*.05+r2*.05)*fall,(r2*.05-r1*.03)*fall,1.));
  vec3 rf=reflect(v,n); rf.z=abs(rf.z); float fr=.03+.8*pow(1.-max(-v.z,0.),4.); vec3 wc=a*(uAmb+uDay)*.8+sky(rf)*fr; float gl=pow(max(dot(rf,uSun),0.),90.); wc+=uGlowC*gl*1.6; c=mix(c,wc,wat); }
 if(uLamps>0.){ float keep=mix(1.,smoothstep(uKeep.z*1.25,uKeep.z*.75,distance(w.xy,uKeep.xy)),uKeep.w); float q=vn(w.xy/95.); vec3 lc=mix(vec3(1.,.62,.26),vec3(.86,.9,1.),smoothstep(.62,.74,q)); c+=lc*pow(g,1.35)*uLamps*keep*(1.-wat)*(1.+near*.5); }
 float f=1.-exp(-pow(d*uFog,1.25)*mix(1.,.42,smoothstep(0.,1100.,w.z))); f=max(f,smoothstep(20000.,52000.,d)); c=mix(c,sky(vec3(v.xy,max(v.z,.0)+.01)),clamp(f,0.,1.)); c=film(c);
 if(uPast>0.||uHold.z>0.){ vec2 q=t.xy/t.w*.5+.5; q.y=1.-q.y; vec2 b=min(q,1.-q); float in_=smoothstep(.004,.03,min(b.x,b.y))*step(0.,t.w);
  float m=uPast; vec2 px=vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y); float r=distance(px,uHold.xy); m=max(m,1.-smoothstep(uHold.z-uHold.w,uHold.z,r));
  if(uEmpty>0.){ vec2 u=mat2(.94,.34,-.34,.94)*(w.xy-vec2(150.,-190.)); vec2 cc=floor(u/vec2(88.,62.)); float rr=length(u/vec2(840.,445.)); float th=h21(cc+3.7)*.72+.18+smoothstep(.75,1.05,rr)*2.; m*=1.-smoothstep(th-.05,th,uEmpty); }
  float y=texture(sT,q).r; vec3 pc=pow(y,1.06)*vec3(1.,.972,.925); c=mix(c,pc,m*in_); }
 o=vec4(c,1.); }`;
const SV = `#version 300 es
precision highp float; layout(location=0) in vec2 p; out vec2 s; void main(){ s=p; gl_Position=vec4(p,.99999,1.); }`;
const SF = weak => `#version 300 es
precision highp float; in vec2 s; out vec4 o; uniform vec3 X,Y,Z; uniform vec4 P; uniform sampler2D sT; uniform mat4 T; uniform vec4 uHold; uniform vec2 uRes; uniform float uPast;
${LIB}
void main(){ vec2 px=(s*vec2(.5,-.5)+.5)*P.zw; vec3 v=normalize(Z+X*(px.x-P.x)+Y*(px.y-P.y)); vec3 c=sky(v);
 ${weak ? '' : `if(uClouds>0.&&v.z>.015){ vec2 u=v.xy/(v.z+.09)*1.5+uTime*.004; float n=vn(u)*.5+vn(u*2.1+4.)*.27+vn(u*4.3)*.15+vn(u*8.7)*.08; float k=smoothstep(.5,.82,n)*smoothstep(.015,.13,v.z)*uClouds; c=mix(c,mix(uHor*1.05,uGlowC*.5+uHor,.35)+.04,k*.6); }`}
 if(uStars>0.&&v.z>.05){ vec2 u=v.xy/(1.+v.z)*190.; vec2 i=floor(u); float r=h21(i); if(r>.985){ float q=length(fract(u)-.5); c+=vec3(.8,.85,1.)*smoothstep(.16,.0,q)*uStars*(r-.985)*60.*smoothstep(.05,.35,v.z); } }
 c=film(c);
 if(uPast>0.||uHold.z>0.){ vec4 t=T*vec4(v*50000.,1.); vec2 q=t.xy/t.w*.5+.5; q.y=1.-q.y; vec2 b=min(q,1.-q); float m=max(uPast,1.-smoothstep(uHold.z-uHold.w,uHold.z,distance(vec2(gl_FragCoord.x,uRes.y-gl_FragCoord.y),uHold.xy)));
  float y=texture(sT,clamp(q,.006,.994)).r; c=mix(c,pow(y,1.06)*vec3(1.,.972,.925),m*step(0.,t.w)); }
 c+=(h21(gl_FragCoord.xy+fract(uTime))-.5)*.014; o=vec4(c,1.); }`;
const LV = `#version 300 es
precision highp float; layout(location=0) in vec3 p; uniform mat4 M; uniform vec3 C; uniform vec2 K; out float a; void main(){ vec3 q=p-C; q.z-=dot(q.xy,q.xy)*${CURVE.toExponential(6)}; float d=length(q); gl_Position=M*vec4(q,1.); gl_Position.z-=.0004*gl_Position.w; gl_PointSize=clamp(K.x*24000./d,2.2*K.x,26.*K.x); a=K.y*clamp(5200./d,.5,1.); }`;
const LF = `#version 300 es
precision mediump float; in float a; out vec4 o; void main(){ float r=length(gl_PointCoord-.5)*2.; float g=exp(-r*r*5.)+.9*smoothstep(.34,.1,r); o=vec4(vec3(1.,.7,.36)*g*a*(1.-smoothstep(.85,1.,r)),1.); }`;

// Everything that sets the hour of the day. Mixed smoothly while the camera travels.
export const LOOKS = {
  night:   { zen: [.012,.015,.052], hor: [.155,.085,.165], glow: [.34,.17,.10], sun: [96, -6], amb: [.050,.054,.115], dawn: [0,0,0], dusk: [0,0,0], day: [0,0,0], lamps: 2.5, fog: .000024, sat: .8, stars: 1, clouds: .1, spread: .8 },
  first:   { zen: [.050,.105,.27], hor: [.62,.36,.30], glow: [1.0,.44,.16], sun: [74, 1], amb: [.20,.23,.38], dawn: [.65,.32,.16], dusk: [0,0,0], day: [0,0,0], lamps: .9, fog: .000032, sat: .85, stars: .15, clouds: .5, spread: .7 },
  dawn:    { zen: [.075,.27,.56], hor: [.38,.60,.72], glow: [.75,.42,.16], sun: [66, 7], amb: [.26,.32,.47], dawn: [2.9,1.55,.62], dusk: [0,0,0], day: [.05,.04,.04], lamps: .06, fog: .000022, sat: .9, stars: 0, clouds: .25, spread: .75 },
  morning: { zen: [.17,.38,.70], hor: [1.12,.86,.66], glow: [1.1,.58,.24], sun: [66, 12], amb: [.42,.47,.60], dawn: [2.3,1.40,.72], dusk: [0,0,0], day: [.22,.18,.13], lamps: 0, fog: .000027, sat: .92, stars: 0, clouds: .7, spread: .75 },
  day:     { zen: [.16,.40,.76], hor: [.74,.92,1.08], glow: [.12,.10,.07], sun: [30, 40], amb: [.62,.68,.80], dawn: [.30,.26,.19], dusk: [0,0,0], day: [1.10,1.02,.88], lamps: 0, fog: .0000175, sat: .92, stars: 0, clouds: .5, spread: .75 },
  noon:    { zen: [.12,.32,.78], hor: [.66,.88,1.16], glow: [.08,.08,.07], sun: [20, 60], amb: [.58,.66,.84], dawn: [.24,.21,.16], dusk: [.05,.05,.04], day: [.86,.82,.72], lamps: 0, fog: .000040, sat: .88, stars: 0, clouds: .8, spread: .7 },
  gold:    { zen: [.12,.21,.44], hor: [.88,.56,.40], glow: [1.1,.52,.18], sun: [296, 7], amb: [.30,.32,.45], dawn: [0,0,0], dusk: [2.3,1.16,.52], day: [.12,.08,.05], lamps: .5, fog: .000028, sat: .9, stars: 0, clouds: .7, spread: .7 },
  evening: { zen: [.022,.040,.125], hor: [.235,.150,.215], glow: [.52,.20,.06], sun: [270, 1], amb: [.075,.090,.19], dawn: [0,0,0], dusk: [.10,.05,.03], day: [0,0,0], lamps: 2.3, fog: .000024, sat: .8, stars: .35, clouds: .4, spread: .7 },
  deep:    { zen: [.006,.009,.028], hor: [.050,.040,.085], glow: [.10,.04,.02], sun: [270, -4], amb: [.022,.028,.062], dawn: [0,0,0], dusk: [0,0,0], day: [0,0,0], lamps: 2.2, fog: .000022, sat: .7, stars: .9, clouds: .1, spread: .8 },
};
const mixv = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;
export function mixLook(a, b, k) { const o = {}; for (const n in a) o[n] = mixv(a[n], b[n], k); return o; }
export function axes(c) {        // forward, right and down of the picture, roll included
  const cp = Math.cos(c.pit), sp = Math.sin(c.pit), cy = Math.cos(c.yaw), sy = Math.sin(c.yaw), F = [sy * cp, cy * cp, sp], R = [cy, -sy, 0], U = [-sy * sp, -cy * sp, cp], a = Math.cos(c.rol || 0), b = Math.sin(c.rol || 0);
  return { F, R: R.map((v, i) => v * a + U[i] * b), W: R.map((v, i) => v * b - U[i] * a) };
}
function matrix(c, w, h) {       // off-centre lens, so a photograph can sit anywhere on the screen and still match
  const { F, R, W } = axes(c), n = 4, f = 160000, z = (f + n) / (f - n), zt = -2 * f * n / (f - n), sx = 2 * c.f / w, sy = 2 * c.f / h, ox = 2 * c.x / w - 1, oy = 1 - 2 * c.y / h, m = new Float32Array(16);
  for (let i = 0; i < 3; i++) { m[i * 4] = sx * R[i] + ox * F[i]; m[i * 4 + 1] = -sy * W[i] + oy * F[i]; m[i * 4 + 2] = z * F[i]; m[i * 4 + 3] = F[i]; }
  m[14] = zt; return m;
}
export function project(c, p) {
  const { F, R, W } = axes(c), q = [p[0] - c.p[0], p[1] - c.p[1], p[2] - c.p[2]]; q[2] -= (q[0] ** 2 + q[1] ** 2) * CURVE; const dot = v => v[0] * q[0] + v[1] * q[1] + v[2] * q[2], z = dot(F);
  return z < 20 ? null : [c.x + c.f * dot(R) / z, c.y + c.f * dot(W) / z, z];
}
export function ray(c, x, y) { const { F, R, W } = axes(c); return F.map((v, i) => v * c.f + R[i] * (x - c.x) + W[i] * (y - c.y)); }

export async function createWorld(canvas, { lite, weak, base }, onLost) {
  const gl = canvas.getContext('webgl2', { antialias: !weak, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: /[?&]shot/.test(location.search) });
  if (!gl) throw new Error('no 3D');
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); onLost?.(); });
  const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS) && !gl.isContextLost()) throw new Error(gl.getShaderInfoLog(o)); } gl.linkProgram(p); const u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i).name; u[a] = gl.getUniformLocation(p, a); } return { p, u }; };
  const land = prog(VS, FS(weak)), sky = prog(SV, SF(weak)), lamp = prog(LV, LF);
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const tex = {}, blank = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0])); return t; };
  const load = async (key, file, gray) => { const im = new Image(); im.src = base + file; await im.decode(); if (gl.isContextLost()) return; const t = tex[key] || gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gray ? gl.R8 : gl.RGB8, gray ? gl.RED : gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    if (aniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, weak ? 2 : 8); tex[key] = t; };
  tex.T = blank();
  const s = lite ? '_s' : '', json = n => fetch(base + n).then(r => { if (!r.ok) throw new Error(n); return r.json(); });
  const [g, lamps] = await Promise.all([json('land.json'), json('lamps.json'), load('B', `base${s}.webp`), load('D', `det${s}.webp`), load('Bl', 'base_l.webp'), load('Dl', 'det_l.webp'), load('Bg', 'base_g.webp', true), load('Dg', 'det_g.webp', true)]);
  // heights
  const raw = Uint8Array.from(atob(g.h), c => c.charCodeAt(0)), dv = new DataView(raw.buffer), NX = g.x.length, NY = g.y.length, H = new Float32Array(NX * NY);
  for (let j = 0, i = 0; j < NY; j++) { let a = 0; for (let k = 0; k < NX; k++, i++) { a += dv.getInt16(i * 2, true); H[i] = a / 20; } }
  const st = weak ? 2 : 1, nx = Math.floor((NX - 1) / st) + 1, ny = Math.floor((NY - 1) / st) + 1, pos = new Float32Array(nx * ny * 3), idx = new Uint32Array((nx - 1) * (ny - 1) * 6);
  for (let j = 0, i = 0; j < ny; j++) for (let k = 0; k < nx; k++) { pos[i++] = g.x[k * st]; pos[i++] = g.y[j * st]; pos[i++] = H[j * st * NX + k * st]; }
  for (let j = 0, i = 0; j < ny - 1; j++) for (let k = 0; k < nx - 1; k++) { const a = j * nx + k; idx[i++] = a; idx[i++] = a + 1; idx[i++] = a + nx; idx[i++] = a + 1; idx[i++] = a + nx + 1; idx[i++] = a + nx; }
  const vao = (data, n, ix) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, n, gl.FLOAT, false, 0, 0); if (ix) { gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, ix, gl.STATIC_DRAW); } return v; };
  const vLand = vao(pos, 3, idx), vSky = vao(new Float32Array([-1, -1, 3, -1, -1, 3]), 2), vl = {}; for (const k in lamps) vl[k] = [vao(new Float32Array(lamps[k]), 3), lamps[k].length / 3];
  const find = (a, v) => { let l = 0, h = a.length - 2; while (l < h) { const m = (l + h + 1) >> 1; a[m] <= v ? l = m : h = m - 1; } return l; };
  const height = (x, y) => { const i = find(g.x, x), j = find(g.y, y), u = Math.min(1, Math.max(0, (x - g.x[i]) / (g.x[i + 1] - g.x[i]))), v = Math.min(1, Math.max(0, (y - g.y[j]) / (g.y[j + 1] - g.y[j]))), q = j * NX + i; return (H[q] * (1 - u) + H[q + 1] * u) * (1 - v) + (H[q + NX] * (1 - u) + H[q + NX + 1] * u) * v; };
  let then = null;
  const W = {
    gl, height, async loadPast(file, cam) { await load('T', file, true); then = cam; },
    size(w, h, r) { const a = Math.round(w * r), b = Math.round(h * r); if (canvas.width !== a || canvas.height !== b) { canvas.width = a; canvas.height = b; } },
    draw(c, L, s) {
      if (gl.isContextLost()) return;
      const cw = canvas.width, ch = canvas.height, r = cw / s.w, M = matrix(c, s.w, s.h), T = then ? matrix({ ...then, f: then.f, x: .5, y: then.a / 2 }, 1, then.a) : new Float32Array(16);
      gl.viewport(0, 0, cw, ch); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.clear(gl.DEPTH_BUFFER_BIT); gl.disable(gl.BLEND);
      const sa = L.sun[0] * D, se = L.sun[1] * D, sun = [Math.sin(sa) * Math.cos(se), Math.cos(sa) * Math.cos(se), Math.sin(se)];
      const shared = u => { gl.uniform3fv(u.uZen, L.zen); gl.uniform3fv(u.uHor, L.hor); gl.uniform3fv(u.uGlowC, L.glow); gl.uniform3fv(u.uSun, sun); gl.uniform1f(u.uSpread, L.spread); gl.uniform1f(u.uTime, s.time % 1000); if (u.uStars) gl.uniform1f(u.uStars, L.stars); if (u.uClouds) gl.uniform1f(u.uClouds, L.clouds);
        gl.uniform4f(u.uHold, s.hx * r, s.hy * r, s.hr * r, Math.max(2, s.hr * r * .05)); gl.uniform2f(u.uRes, cw, ch); gl.uniform1f(u.uPast, s.past); gl.uniformMatrix4fv(u.T, false, T); };
      const bind = (u, n, k, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[k]); if (u[n]) gl.uniform1i(u[n], i); };
      gl.useProgram(land.p); let u = land.u; shared(u); [['sB', 'B'], ['sD', 'D'], ['sBl', 'Bl'], ['sDl', 'Dl'], ['sBg', 'Bg'], ['sDg', 'Dg'], ['sT', 'T']].forEach(([n, k], i) => bind(u, n, k, i));
      gl.uniformMatrix4fv(u.M, false, M); gl.uniform3fv(u.C, c.p); gl.uniform3fv(u.C2, then ? then.p : c.p); gl.uniform4fv(u.bB, BASE); gl.uniform4fv(u.bD, DET);
      gl.uniform3fv(u.uAmb, L.amb); gl.uniform3fv(u.uDawnC, L.dawn); gl.uniform3fv(u.uDuskC, L.dusk); gl.uniform3fv(u.uDay, L.day); gl.uniform1f(u.uLamps, L.lamps); gl.uniform1f(u.uFog, L.fog); gl.uniform1f(u.uSat, L.sat); gl.uniform4f(u.uKeep, 9000, -6900, 1050, s.keep); gl.uniform1f(u.uEmpty, s.empty);
      gl.bindVertexArray(vLand); gl.drawElements(gl.TRIANGLES, idx.length, gl.UNSIGNED_INT, 0);
      gl.useProgram(sky.p); u = sky.u; shared(u); bind(u, 'sT', 'T', 6); const A = axes(c), k = v => v.map(q => q / c.f); gl.uniform3fv(u.X, k(A.R)); gl.uniform3fv(u.Y, k(A.W)); gl.uniform3fv(u.Z, A.F); gl.uniform4f(u.P, c.x, c.y, s.w, s.h); gl.bindVertexArray(vSky); gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (s.d6 > .01 || s.hp > .01) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); gl.useProgram(lamp.p); u = lamp.u; gl.uniformMatrix4fv(u.M, false, M); gl.uniform3fv(u.C, c.p); for (const k of ['d6', 'hp']) if (s[k] > .01) { gl.uniform2f(u.K, r, s[k]); gl.bindVertexArray(vl[k][0]); gl.drawArrays(gl.POINTS, 0, vl[k][1]); } gl.depthMask(true); }
    },
  };
  return W;
}
