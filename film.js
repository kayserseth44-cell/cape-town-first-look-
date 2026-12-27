// The connected first look: one unbroken journey. Placeholder and draft items are listed in "What is real here".
import { createWorld, LOOKS, mixLook, project, ray } from './world.js';
import { createSound } from './sound.js';
const K = {night:{p:[-2183.9,3562.4,112.6],yaw:2.9587,pit:-0.20254,rol:0.00466,f:0.58821,a:0.56244},dawn:{p:[-1020.1,1115.9,30.1],yaw:3.12003,pit:0.07168,rol:0.0174,f:0.88397,a:0.65216},grass:{p:[810.9,-132.9,87.4],yaw:4.91376,pit:-0.15431,rol:-0.01051,f:0.81118,a:0.66585},hp:{p:[8891.9,-7141.0,26.0],yaw:5.06876,pit:0.03265,rol:0.03,f:0.93123,a:0.7502},then:{p:[1933.5,9427.1,3866.1],yaw:3.37029,pit:-0.25925,rol:0.00201,f:1.0973,a:0.74019}};
const $ = id => document.getElementById(id), film = $('film'), qs = new URLSearchParams(location.search), D = Math.PI / 180;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches || qs.has('calm');
const cores = navigator.hardwareConcurrency || 4, mem = navigator.deviceMemory || 4, slowNet = navigator.connection?.saveData || /2g|3g/.test(navigator.connection?.effectiveType || '');
const weak = qs.has('weak') || mem <= 3 || cores <= 4 && /Android/.test(navigator.userAgent), lite = qs.has('weak') || slowNet || mem <= 2;
const base = document.baseURI.replace(/[?#].*$/, '').replace(/[^/]*$/, '');
const sound = createSound();
const el = (t, p = {}, ...k) => { const e = Object.assign(document.createElement(t), p); e.append(...k); return e; };
const ease = k => k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, soft = k => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- state ---------- */
const S = { w: innerWidth, h: innerHeight, time: 0, cam: null, look: LOOKS.night, hx: 0, hy: 0, hr: 0, past: 0, empty: 0, keep: 0, d6: 0, hp: 0, black: 0, ph: {}, roads: 0, roadFade: 0, photos: {} };
let W = null, flat = false, run = 0, tweens = new Set(), scale = 1, still = '';

/* ---------- cameras ---------- */
const frame = (k, { z = 1, x = .5, y = .5 } = {}) => { const a = K[k].a, w = Math.max(S.w, S.h / a) * z, l = clamp(S.w / 2 - x * w, S.w - w, 0), t = clamp(S.h / 2 - y * w * a, S.h - w * a, 0); return { w, l, t }; };
const shot = (k, o) => { const b = frame(k, typeof o === 'function' ? o() : o), q = K[k]; return { p: q.p, yaw: q.yaw, pit: q.pit, rol: q.rol, f: q.f * b.w, x: b.l + b.w / 2, y: b.t + b.w * q.a / 2 }; };
const free = (x, y, z, yaw, pit, f = 1.12, cx = .5) => () => ({ p: [x, y, z], yaw: yaw * D, pit: pit * D, rol: 0, f: f * Math.sqrt(S.w * S.h), x: S.w * (S.w > S.h ? cx : .5), y: S.h * (S.w < S.h && S.h < 640 ? .59 : .5) });
const near = (a, b) => a + ((b - a + Math.PI * 3) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
const cat = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);

/* ---------- time ---------- */
class Cut extends Error {}
const ok = id => { if (id !== run) throw new Cut(); };
function tween(ms, fn, e = soft, id = run) {
  if (qs.has('fast')) ms /= +qs.get('fast') || 6;
  return new Promise((yes, no) => { const t = { id, t0: S.time, ms: ms / 1000, step(now) { const k = t.ms ? Math.min(1, (now - t.t0) / t.ms) : 1; fn(e(k), k); if (k >= 1) { tweens.delete(t); yes(); } }, stop() { tweens.delete(t); no(new Cut()); } }; tweens.add(t); });
}
const wait = ms => tween(ms, () => 0);
const to = (key, v, ms = 1200) => { const a = S[key]; return tween(ms, k => { S[key] = mix(a, v, k); }); };
const quietly = p => p.catch(e => { if (!(e instanceof Cut)) console.error(e); });

// Travel through several camera places without stopping. Reduced motion gets a gentle fade instead.
async function fly(list, ms, { looks = [], at = '', turn = [], e = ease } = {}) {
  const from = S.cam || list[0], first = from(), L0 = S.look, L = [L0, ...looks.map(n => LOOKS[n])], end = list[list.length - 1];
  if (flat || calm) {
    await to('black', 1, 700); S.cam = end; S.look = L[L.length - 1]; if (at) setStill(at); await wait(250); await to('black', 0, 900); return;
  }
  const yaws = [first.yaw]; const P = [from, ...list]; list.forEach((f, i) => { const y = f().yaw; let n = near(yaws[i], y); if (turn[i] > 0 && n < yaws[i]) n += 2 * Math.PI; if (turn[i] < 0 && n > yaws[i]) n -= 2 * Math.PI; yaws.push(n); });
  const fixed = P.map((f, i) => i ? f : () => first), n = list.length; let last = null, lt = 0;
  await tween(ms, (k, raw) => {
    const u = k * n, i = Math.min(n - 1, Math.floor(u)), t = u - i, q = j => fixed[clamp(j, 0, n)](), Y = j => yaws[clamp(j, 0, n)], a = q(i - 1), b = q(i), c = q(i + 1), d = q(i + 2), C = (x, y, z, w) => cat(x, y, z, w, t);
    const p = [0, 1, 2].map(m => C(a.p[m], b.p[m], c.p[m], d.p[m])); if (W) p[2] = Math.max(p[2], W.height(p[0], p[1]) + 24 * Math.min(1, 8 * k * (1 - k)));
    const cam = { p, yaw: C(Y(i - 1), Y(i), Y(i + 1), Y(i + 2)), pit: C(a.pit, b.pit, c.pit, d.pit), rol: mix(b.rol || 0, c.rol || 0, t), f: Math.exp(mix(Math.log(b.f), Math.log(c.f), soft(t))), x: mix(b.x, c.x, soft(t)), y: mix(b.y, c.y, soft(t)) };
    S.cam = () => cam;
    if (looks.length) { const v = raw * (L.length - 1), m = Math.min(L.length - 2, Math.floor(v)); S.look = mixLook(L[m], L[m + 1], soft(v - m)); }
    if (last && S.time > lt) sound.speed(Math.hypot(...p.map((v, j) => v - last[j])) / (S.time - lt) / (900 + p[2] * 1.5) * .5); last = p; lt = S.time;
  }, e);
  S.cam = end; if (looks.length) S.look = L[L.length - 1]; sound.speed(0);
}

/* ---------- photographs ---------- */
function photo(k) {
  if (S.photos[k]) return S.photos[k];
  const small = lite || S.w * Math.min(devicePixelRatio, 2) < 900 && S.h * Math.min(devicePixelRatio, 2) < 900 && k !== 'grass', im = el('img', { alt: '', decoding: 'async' }); im.src = base + k + (small ? '_s' : '') + '.webp'; $('photos').append(im);
  const p = S.photos[k] = { im, op: 0, view: { z: 1, x: .5, y: .5 }, ready: im.decode().catch(() => 0) }; return p;
}
const showPhoto = (k, v, ms = 1800) => { const p = photo(k), a = p.op; return tween(ms, q => { p.op = mix(a, v, q); }); };
const push = (k, view, ms) => { const p = photo(k), a = { ...p.view }; if (calm) return wait(ms); return tween(ms, q => { for (const n in view) p.view[n] = mix(a[n], view[n], q); }, k => k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2); };
const onPhoto = k => () => shot(k, photo(k).view);
function setStill(n) {
  if (!flat || still === n) return; still = n; const box = $('still');
  const o = S.w > S.h ? 'l' : 'p', im = el('img', { className: 'fill', alt: '', src: `${base}still-${n}-${o}.webp` }); box.append(im); im.decode().catch(() => 0).then(() => { im.style.opacity = 1; setTimeout(() => { while (box.firstChild !== im) box.firstChild.remove(); }, 1500); });
}

/* ---------- words ---------- */
const words = $('words');
function clear() { const L = [...words.children].filter(e => !e.classList.contains('out')), B = L.map(e => e.getBoundingClientRect()); L.forEach((e, i) => { e.style.cssText = `position:fixed;top:${B[i].top}px;left:${B[i].left}px;width:${B[i].width + 1}px;margin:0`; e.classList.add('out'); e.classList.remove('in'); setTimeout(() => e.remove(), 950); }); delete film.dataset.shade; }
function say(list, where = '') { clear(); words.className = where; film.dataset.shade = where === 'high' || where === 'mid' ? 'top' : ''; list.forEach(([c, t, delay = 0]) => { const e = el('div', { className: c }); if (c === 'draft') { e.innerHTML = '<b>Draft.</b> '; e.append(t); } else e.textContent = t; words.append(e); e.getBoundingClientRect(); setTimeout(() => e.classList.add('in'), 60 + delay); }); }
const tag = (b, a, c) => { const t = $('tag'); if (!b) { t.className = ''; return; } t.className = 'in'; t.replaceChildren(el('b', { textContent: b }), a, ...(c ? [el('small', { textContent: c })] : [])); };
const credit = t => { const c = $('credit'); if (t) c.textContent = t; c.className = t ? 'in' : ''; };
const room = () => film.style.setProperty('--foot', $('foot').offsetHeight + 'px');
function buttons(list) { $('foot').replaceChildren(...list.map(([t, f, main]) => { const b = el('button', { type: 'button', textContent: t, onclick: f }); if (main) b.className = 'main'; return b; })); room(); }
const press = (label, more = []) => new Promise((yes, no) => { const id = run; buttons([[label, () => { buttons([]); yes(); }, true], ...more]); const t = { id, step() { }, stop() { tweens.delete(t); no(new Cut()); } }; tweens.add(t); });

/* ---------- places ---------- */
const MAP0 = { x: 7200, y: -5700, d: 8600, yaw: 296, pit: -9.4 };
const M = { ...MAP0 }, MF = 1.6;
const mapCam = () => { const pit = (M.pit + clamp((8600 - M.d) / 5600, 0, 1) * -25 + clamp((M.d - 8600) / 15000, 0, 1) * -20) * D, y = M.yaw * D, F = [Math.sin(y) * Math.cos(pit), Math.cos(y) * Math.cos(pit), Math.sin(pit)], p = [M.x - F[0] * M.d, M.y - F[1] * M.d, -F[2] * M.d]; if (W) p[2] = Math.max(p[2], W.height(p[0], p[1]) + 260); return { p, yaw: y, pit, rol: 0, f: MF * Math.sqrt(S.w * S.h), x: S.w / 2, y: S.h * (S.w > S.h ? .5 : .43) }; };
const V46 = { z: 1.02, x: .47, y: .6 };
const cam46 = () => shot('then', V46);
const PLACES = { d6: ['District Six', [120, -120, 90]], hp: ['Hanover Park', [9000, -6900, 60]] };
const ROADS = [['District Six', 120, -120], ['Woodstock', 1500, 330], ['Claremont', 3230, -5650], ['Newlands', 2000, -4980], ['Constantia', 0, -9900], ['Simon’s Town', 200, -28500], ['Parow', 14300, 2700]];
const HOME = [9000, -6900, 30];
function drawRoads() {
  const c = $('roads'), v = S.roads * S.roadFade, on = v > .002 && !flat; if (!on) { if (c.width > 1) c.width = c.height = 1; return; }
  const r = Math.min(devicePixelRatio, 2), g = c.getContext('2d'), cam = S.cam(); c.width = S.w * r; c.height = S.h * r; g.scale(r, r); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  const u = Math.max(1, Math.sqrt(S.w * S.h) / 620), fs = Math.round(clamp(12 * u, 13, 19)); g.font = `700 ${fs}px Archivo, sans-serif`; const boxes = [];
  ROADS.forEach(([name, x, y], i) => {
    const grow = clamp(S.roads * 1.25 - i * .035, 0, 1), e = soft(grow), n = 44, dx = HOME[0] - x, dy = HOME[1] - y, len = Math.hypot(dx, dy), side = (i % 2 ? 1 : -1) * .035; let pts = [];
    for (let j = 0; j <= n * e; j++) { const t = j / n, b = Math.sin(Math.PI * t); const q = project(cam, [x + dx * t - dy * side * b, y + dy * t + dx * side * b, 40 + b * len * .05]); if (q) pts.push(q); }
    if (pts.length > 1) for (const [w, a] of [[9, .05], [4, .13], [1.5, .85]]) { g.strokeStyle = `rgba(255,205,130,${a * S.roadFade})`; g.lineWidth = w * u; g.beginPath(); pts.forEach((p, j) => j ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.stroke(); }
    if (pts.length && e < 1) { const p = pts[pts.length - 1], q = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], 14 * u); q.addColorStop(0, `rgba(255,230,180,${S.roadFade})`); q.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = q; g.fillRect(p[0] - 20 * u, p[1] - 20 * u, 40 * u, 40 * u); }
    const seen = p => p && p[0] > 8 && p[0] < S.w - 8 && p[1] > 60, o0 = project(cam, [x, y, 40]), o = seen(o0) ? o0 : pts.find(seen); if (o && o[0] > -30 && o[0] < S.w + 30 && o[1] > 40) { const w = g.measureText(name).width; let bx = clamp(o[0] - w / 2, 14, S.w - w - 14), by = o[1] - 11 * u; for (let k = 0; k < 6 && boxes.some(b => bx < b[0] + b[2] + 8 && bx + w + 8 > b[0] && Math.abs(by - b[1]) < fs + 5); k++) by -= fs + 6; boxes.push([bx, by, w]); g.globalCompositeOperation = 'source-over'; g.shadowColor = '#000'; g.shadowBlur = 8; g.fillStyle = `rgba(233,227,214,${Math.min(1, S.roads * 4) * S.roadFade})`; g.fillText(name, bx, by); g.shadowBlur = 0; g.globalCompositeOperation = 'lighter'; }
  });
}

/* ---------- the picture, sixty times a second or as fast as the device can ---------- */
const speed = []; let nodraw = false, prev = 0, gaps = [], still2 = 0, slowTimes = 0;
function tick(now) {
  if (!qs.has('step')) requestAnimationFrame(tick); const dt = Math.min(.1, (now - prev) / 1000 || 0); prev = now; if (document.hidden) return; S.time += dt;
  for (const t of [...tweens]) t.id === run ? t.step(S.time) : t.stop();
  const covered = Object.values(S.photos).some(p => p.op >= .999);
  if (W && S.cam && !flat && !covered && S.black < 1) {
    gaps.push(dt); if (gaps.length >= 24 && !qs.has('shot')) { const m = gaps.sort((a, b) => a - b)[12] * 1000; gaps = []; speed.push(1000 / m); const cap = Math.min(devicePixelRatio, weak ? 1.25 : 2) / Math.min(devicePixelRatio, 3), lo = .32; if (m > 24) scale = Math.max(lo, scale * (m > 45 ? .72 : .86)); else if (m < 17.5 && scale < cap) scale = Math.min(cap, scale * 1.06); if (m > 95 && scale <= lo + .01) { if (++slowTimes > 5) goFlat('slow'); } else slowTimes = 0; }
    W.size(S.w, S.h, qs.has('shot') ? +qs.get('shot') || 1 : Math.min(devicePixelRatio, 3) * scale); if (!nodraw) W.draw(S.cam(), S.look, S);
  } else gaps = [];
  if (S.cam && W) drawRoads(); else if ($('roads').width > 1) $('roads').width = 1;
  for (const k in S.photos) { const p = S.photos[k], b = frame(k, p.view); p.im.style.cssText = `width:${b.w}px;height:${b.w * K[k].a}px;transform:translate(${b.l}px,${b.t}px);opacity:${p.op}`; }
  $('black').style.opacity = S.black; flatHold();
  const ring = $('ring'), d = S.hr * 2; ring.style.opacity = S.hr > 3 && S.hr < Math.hypot(S.w, S.h) * .8 && S.past < 1 ? 1 : 0; if (d > 4) { ring.style.width = ring.style.height = d + 'px'; ring.style.transform = `translate(${S.hx - S.hr}px,${S.hy - S.hr}px)`; }
  if (film.dataset.at === 'map') movePins();
}
function goFlat(why) { if (flat) return; flat = true; window.film.flat = why; $('world').hidden = true; setStill(film.dataset.at === 'map' ? 'map' : film.dataset.still || 'map'); }
// Without 3D the hold still works, using two matched still pictures.
let fh = null;
function flatHold() {
  const on = flat && film.dataset.at === 'hold'; if (!on) { if (fh) { fh.box.remove(); fh = null; } return; }
  if (!fh) { fh = { box: el('div') }; fh.a = el('img', { src: base + 'still-now46.webp', alt: '' }); fh.b = el('img', { src: base + 'then_s.webp', alt: '' }); fh.box.append(fh.a, fh.b); $('photos').append(fh.box); fh.a.style.opacity = 1; }
  const b = frame('then', V46); for (const i of [fh.a, fh.b]) { i.style.width = b.w + 'px'; i.style.height = b.w * K.then.a + 'px'; i.style.transform = `translate(${b.l}px,${b.t}px)`; i.style.opacity = 1; }
  fh.b.style.opacity = 1 - S.empty; fh.b.style.clipPath = S.past >= 1 ? 'none' : `circle(${S.past > 0 ? S.past * 3000 : S.hr}px at ${S.hx - b.l}px ${S.hy - b.t}px)`;
}

/* ---------- touch ---------- */
const touch = $('touch'); let hands = null;
touch.addEventListener('contextmenu', e => e.preventDefault());
for (const t of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'wheel']) touch.addEventListener(t, e => { hands?.[t]?.(e); if (t === 'wheel') e.preventDefault(); }, { passive: false });
const useHands = h => { hands = h; touch.hidden = !h; touch.className = h?.cls || ''; };

function mapHands() {
  const P = new Map(); let glide = null, v = [0, 0];
  const pan = (dx, dy) => { const k = M.d / (MF * Math.sqrt(S.w * S.h)), y = M.yaw * D, s = .5 + 1.4 * clamp((16000 - M.d) / 16000, 0, 1), fwd = dy * k * (1.6 + s), rt = -dx * k; M.x = clamp(M.x + Math.sin(y) * fwd + Math.cos(y) * rt, -3500, 14500); M.y = clamp(M.y + Math.cos(y) * fwd - Math.sin(y) * rt, -11500, 4000); };
  const zoom = f => { M.d = clamp(M.d * f, 3300, 24000); };
  const cut = () => { if (glide) { tweens.delete(glide); glide = null; } };
  return { cls: 'map',
    pointerdown(e) { try { touch.setPointerCapture(e.pointerId); } catch { /* gone */ } if (words.children.length) clear(); cut(); P.set(e.pointerId, [e.clientX, e.clientY]); v = [0, 0]; },
    pointermove(e) { const a = P.get(e.pointerId); if (!a) return; const b = [e.clientX, e.clientY]; if (P.size === 1) { const d = [b[0] - a[0], b[1] - a[1]]; e.shiftKey ? M.yaw += d[0] * .2 : pan(...d); v = [mix(v[0], d[0], .5), mix(v[1], d[1], .5)]; } else { const o = [...P].find(([i]) => i !== e.pointerId)[1], len = p => Math.hypot(p[0] - o[0], p[1] - o[1]), ang = p => Math.atan2(p[1] - o[1], p[0] - o[0]); zoom(len(a) / Math.max(20, len(b))); let t = ang(b) - ang(a); if (Math.abs(t) < 1) M.yaw -= t / D; pan((b[0] - a[0]) / 2, (b[1] - a[1]) / 2); } P.set(e.pointerId, b); },
    pointerup(e) { P.delete(e.pointerId); if (!P.size && Math.hypot(...v) > 2 && !calm) { let u = [...v]; glide = { id: run, step() { pan(...u); u = u.map(q => q * .93); if (Math.hypot(...u) < .3) cut(); }, stop: cut }; tweens.add(glide); } },
    pointercancel(e) { P.delete(e.pointerId); }, wheel(e) { zoom(Math.exp(clamp(e.deltaY, -120, 120) * .0016)); }, pan, zoom, turn(a) { M.yaw += a; },
  };
}
addEventListener('keydown', e => { if (film.dataset.at !== 'map' || !hands?.pan || $('about').open) return; const k = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key]; if (k) { hands.pan(...k); e.preventDefault(); } else if ('+='.includes(e.key)) hands.zoom(.88); else if (e.key === '-') hands.zoom(1.14); });

function movePins() { const c = mapCam(); for (const b of $('pins').children) { const q = !flat && project(c, PLACES[b.value][1]); const off = flat || !q || q[0] < -20 || q[0] > S.w + 20 || q[1] < 60 || q[1] > S.h - 60; b.classList.toggle('off', off); if (!off) { const w = b.offsetWidth; b.style.transform = `translate(${clamp(q[0] - w / 2, 4, S.w - w - 4)}px,${q[1] - b.offsetHeight + 18}px)`; } } }

/* ---------- the scenes ---------- */
const at = (n, stillName) => { film.dataset.at = n; if (stillName) film.dataset.still = stillName; };
async function opening() {
  at('film'); sound.mix('night', 4); S.look = LOOKS.night; Object.assign(S, { past: 0, empty: 0, hr: 0, keep: 0, d6: 0, hp: 0, roads: 0, roadFade: 0 }); $('skip').hidden = false; tag();
  const n = photo('night'); photo('dawn'); n.op = 1; credit('Photograph: Awie Vorster, 2015');
  quietly(push('night', { z: 1.13, y: .42 }, 9500));
  await wait(1700); say([['big', 'How much of the past is still visible in the present?']], 'low'); await wait(5600); clear(); await wait(900);
  if (!W && !flat) { $('credit').textContent = 'Loading the ground…'; } await ground; credit();
  S.cam = onPhoto('night'); setStill('night'); await wait(60); await showPhoto('night', 0, 2300);
  sound.mix('dawn', 7);
  photo('dawn').view = { z: 1.12, x: S.w > S.h ? .5 : .66, y: .46 };
  const go = fly([free(-900, 3100, 520, 172, -7, 1.0), onPhoto('dawn')], 10200, { looks: ['night', 'first', 'dawn'], at: 'night', e: soft });
  quietly((async () => { await wait(calm || flat ? 600 : 7500); await photo('dawn').ready; await showPhoto('dawn', 1, 2500); })());
  await go; await wait(calm || flat ? 2400 : 400); credit('Photograph: Daniel Case, 2018'); sound.note(146.83);
  quietly(push('dawn', { z: 1.02 }, 8200)); say([['big', 'If we can see the inequality, why do we accept it as normal?']], 'low'); await wait(6400); clear(); credit(); await wait(700);
  S.cam = onPhoto('dawn'); S.look = LOOKS.dawn; Object.assign(M, MAP0);
  quietly(showPhoto('dawn', 0, 2800)); await wait(500); sound.mix('high', 4);
  await fly([free(1500, 2600, 900, 200, -4, 1.05), free(8200, 700, 2300, 246, -10, 1.15), mapCam], 14000, { looks: ['morning'], at: 'map', e: soft });
}
async function map(first) {
  at('map', 'map'); $('skip').hidden = true; clear(); tag(); credit(); buttons([]); Object.assign(S, { past: 0, empty: 0, hr: 0, keep: 0, roads: 0, roadFade: 0 }); sound.mix('map', 3); setStill('map');
  quietly(to('d6', .0, 500)); quietly(to('hp', .0, 500));
  $('pins').replaceChildren(...Object.entries(PLACES).map(([k, [n]]) => el('button', { type: 'button', value: k, onclick: () => goPlace(k) }, n, el('i')))); movePins(); requestAnimationFrame(() => $('pins').className = 'in');
  useHands(flat ? null : mapHands());
  say([['big', first ? 'Choose a light.' : 'Where next?'], ['say', flat ? 'Two places are open in this first look.' : S.w > 900 ? 'Drag to move. Scroll to come closer. Two places are open in this first look.' : 'Drag to move. Pinch to come closer. Two places are open in this first look.', 500]], ''); if (!flat) quietly((async () => { await wait(S.h < 700 ? 5000 : 9000); if (film.dataset.at === 'map') clear(); })());
  buttons([['District Six', () => goPlace('d6')], ['Hanover Park', () => goPlace('hp')], ['Play the opening', () => start(async () => { await fade(); photo('night').view = { z: 1, x: .5, y: .5 }; await opening(); await map(true); })], ['What is real here', about]]);
}
function leaveMap() { useHands(null); $('pins').className = ''; clear(); buttons([]); $('skip').hidden = false; }
const fade = async () => { leaveMap(); await to('black', 1, 800); for (const k in S.photos) S.photos[k].op = 0; await photo('night').ready; photo('night').op = 1; quietly(to('black', 0, 1200)); };
const goPlace = k => start(async () => { leaveMap(); if (k === 'd6') { await districtSix(); await flats(); await hanoverPark(); await roads(); } else { await toHanover(); await hanoverPark(); await roads(); } await map(); });

async function districtSix() {
  at('film', 'now46'); sound.mix('high', 3); const load = past();
  await fly([free(13800, 1500, 4300, 262, -14, 1.2), cam46], 9500, { looks: ['day', 'day'], at: 'now46' }); await load;
  V46.z = 1.02; at('hold'); sound.mix('map', 2);
  const P = K.then, zoomIn = quietly(tween(calm ? 1 : 9000, k => { V46.z = mix(1.02, S.w > S.h ? 1.5 : 1.42, k); V46.x = mix(.47, .455, k); V46.y = mix(.6, .69, k); }));
  tag('2016', 'Satellite picture on real heights'); say([['big', 'Press the ground. Hold on.'], ['say', 'The green gap below the mountain is District Six.', 700]]);
  await holdScene(); clear(); tag('About 1946', 'Aerial photograph', 'Matched to the same viewpoint. Approximate.'); credit('Photograph: Terrance McNally'); buttons([]);
  await wait(1500); say([['big', 'The mountain has not moved.']]); await wait(4200); clear(); await wait(900);
  // Silence. Before the streets go, we see who is living in them.
  sound.mix('silence', 1.4); credit(); tag(); const pr = $('print'); pr.replaceChildren(el('img', { src: base + 'godfrey.webp', alt: 'Two girls playing on the corner of Godfrey Street, District Six, 1968' }));
  await to('black', .9, 1500); $('black').after(pr); pr.className = 'in'; await wait(900); credit('Photograph: George Hallett, 1968'); say([['say', 'Godfrey Street, 1968.']], 'low'); await wait(6200); clear(); credit(); pr.className = ''; await wait(1500); V46.x = .457; V46.y = .676; V46.z = 2.0; await to('black', 0, 1500);
  say([['say', 'On 11 February 1966, the government declared most of District Six an area for white people only.'], ['draft', 'Wording still to be checked against the Government Gazette.', 500]]); await wait(6200); clear(); await wait(500);
  const z0 = V46.z; quietly(tween(calm ? 1 : 16000, k => { V46.z = mix(z0, z0 + .5, k); })); await tween(10500, k => { S.empty = k; }, k => k); await wait(1400);
  say([['big', 'The streets went.']]); sound.mix('grass', 6); await wait(2600); tag('2016', 'Satellite picture on real heights'); await tween(3200, k => { S.past = 1 - k; }); clear(); await wait(500); tag();
  S.past = 0; S.empty = 0; S.hr = 0; at('film', 'now46');
  const g = photo('grass'); g.view = { z: 1.16, x: S.w > S.h ? .5 : .36, y: .3 };
  const go = fly([free(2500, 2900, 1250, 214, -22, 1.2), free(1350, 250, 330, 262, -12, 1.05), onPhoto('grass')], 10500, { looks: ['day', 'noon'], at: 'now46', e: soft });
  quietly((async () => { await wait(calm || flat ? 700 : 7700); await g.ready; await showPhoto('grass', 1, 2600); })()); await go; await wait(calm || flat ? 1800 : 200);
  credit('Photograph: Derek Keats, 2007'); quietly(push('grass', { y: .82, z: 1.04 }, 9000)); await wait(1500); say([['big', 'Look at the ground.']], 'high'); await wait(6500); clear(); credit(); await wait(500); await push('grass', { y: .3, z: 1.1 }, 2600);
}
let pastReady = null; const past = () => pastReady ||= (W ? W.loadPast(`then${lite || weak ? '_s' : ''}.webp`, K.then) : Promise.resolve());
function holdScene() {
  return new Promise((yes, no) => {
    const id = run, big = () => Math.min(S.w, S.h) * .3, full = () => Math.hypot(S.w, S.h); let held = null, r = 0, sum = 0, done = false, was = false, auto = false;
    const place = e => { S.hx = e.clientX; S.hy = e.clientY - (e.pointerType === 'touch' ? 52 : 0); };
    const start = () => { if (!was) { was = true; clear(); navigator.vibrate?.(12); } tag('About 1946', 'Aerial photograph', 'Matched to the same viewpoint. Approximate.'); };
    const end = () => { if (done) return; held = null; tag('2016', 'Satellite picture on real heights'); if (sum < 2.6) say([['big', 'Hold on.'], ['say', 'Keep your finger down, and move it across the city.', 300]]); };
    useHands({ cls: 'hold', pointerdown(e) { if (held !== null || auto) return; held = e.pointerId; try { touch.setPointerCapture(held); } catch { /* gone */ } place(e); start(); }, pointermove(e) { if (e.pointerId === held) place(e); }, pointerup(e) { if (e.pointerId === held) end(); }, pointercancel(e) { if (e.pointerId === held) end(); } });
    touch.tabIndex = 0;
    buttons([['Hold it for me', () => { auto = true; held = -1; S.hx = S.w * .5; S.hy = S.h * .5; start(); buttons([]); }]]);
    let t0 = S.time;
    const t = { id, stop() { tweens.delete(t); useHands(null); no(new Cut()); }, step(now) {
      const dt = now - t0; t0 = now; if (held !== null) sum += dt; if (auto) { S.hx = S.w * (.5 + .22 * Math.sin(sum * .9)); S.hy = S.h * (.5 + .1 * Math.sin(sum * 1.3)); }
      const open = sum > 6.5 ? clamp((sum - 6.5) / 3, 0, 1) : 0, goal = held !== null ? mix(big() * (1 + Math.min(sum, 6) * .05), full(), open ** 2) : 0;
      r += (goal - r) * (1 - Math.exp(-dt * (goal > r ? 9 : 3.2))); S.hr = r < .5 ? 0 : r; sound.past(clamp(r / (big() * 1.6), 0, 1));
      if (open >= 1) { done = true; S.past = 1; S.hr = 0; tweens.delete(t); useHands(null); navigator.vibrate?.(20); yes(); }
    } }; tweens.add(t);
  });
}
async function flats() {
  S.cam = onPhoto('grass'); S.look = LOOKS.noon; at('film', 'flats'); quietly(showPhoto('grass', 0, 2800)); await wait(400); sound.mix('dusk', 8);
  const go = fly([free(500, 300, 620, 380, -6, 1.0), free(2300, -100, 1150, 470, -11, 1.05), free(6800, -2600, 1900, 480, -15, 1.1)], 16500, { looks: ['gold', 'evening', 'evening'], at: 'flats', turn: [1, 1, 1], e: soft });
  await wait(calm || flat ? 2600 : 8600); say([['big', 'The city is bigger than one story.']], 'high'); await go; await wait(2200); clear(); await wait(500);
}
const HPV = () => ({ z: 1.0, x: S.w > S.h ? .5 : .5, y: .5 });
async function arrive(list, ms, looks, turn) {
  const h = photo('hp'); h.view = { z: 1.1, x: S.w > S.h ? .5 : .33, y: S.w > S.h ? .37 : .5 }; const go = fly([...list, onPhoto('hp')], ms, { looks, at: 'flats', turn, e: soft });
  quietly((async () => { await wait(calm || flat ? 700 : ms - 2700); await h.ready; await showPhoto('hp', 1, 2600); })()); await go;
}
async function toHanover() { sound.mix('home', 8); at('film', 'flats'); await arrive([free(12400, -8700, 900, 291, -7, 1.15), free(10000, -7560, 170, 290.6, -2, 1.05)], 9500, ['noon', 'noon']); }
async function hanoverPark() {
  if (photo('hp').op < .5) { sound.mix('home', 12); quietly((async () => { await to('hp', .9, 2600); await wait(3600); await to('hp', 0, 4200); })()); if (!calm && !flat) quietly((async () => { await wait(5200); say([['big', 'Morning.']], 'high'); await wait(3800); clear(); })()); await arrive([free(12600, -5900, 1500, 600, -10, 1.1), free(12300, -8500, 760, 651, -6, 1.1), free(9900, -7520, 160, 650.6, -2, 1.05)], 15500, ['deep', 'first', 'morning', 'noon'], [1, 1, 1, -1]); }
  at('home', 'flats'); S.hp = 0; credit('Photograph: Discott, 2015'); sound.note(196, .16); quietly(push('hp', { z: 1.0 }, 6000)); await wait(calm || flat ? 1600 : 300); say([['big huge', 'Hanover Park']], 'high'); await wait(4200); clear(); await wait(500);
  // Look around: the whole photograph, moved by hand
  const v = photo('hp').view; let x = null; const wide = () => frame('hp', v).w;
  useHands({ cls: 'map', pointerdown(e) { x = e.clientX; try { touch.setPointerCapture(e.pointerId); } catch { /* gone */ } }, pointermove(e) { if (x === null) return; const s = S.w / 2 / wide(); v.x = clamp(clamp(v.x, s, 1 - s) - (e.clientX - x) / wide(), s, 1 - s); x = e.clientX; }, pointerup() { x = null; }, pointercancel() { x = null; } });
    say([['say', 'Someone who lives here speaks first.'], ['draft', 'No one has been recorded or approached yet. The first words belong to a resident.', 500]]);
  await press('Rise above Hanover Park'); useHands(null); clear(); credit(); await push('hp', { z: 1.04 }, 900);
}
async function roads() {
  S.cam = onPhoto('hp'); S.look = LOOKS.noon; at('film', 'roads'); quietly(showPhoto('hp', 0, 2700)); await wait(400); sound.mix('roads', 7); quietly((async () => { await wait(5500); await to('hp', 1, 5000); })());
  const V = () => S.w > S.h ? free(14300, -11600, 5400, 303, -24, 1.15, .68)() : free(15200, -12600, 7600, 303, -27, 1.12)();
  await fly([free(9900, -7540, 420, 292, -8, 1.05), V], 12500, { looks: ['gold', 'evening'], at: 'roads', e: soft });
  S.roadFade = 1; S.roads = 0; say([['big', 'Families came from many places.'], ['draft', 'Places named in two sources, still to be checked. The lines are not routes or numbers.', 900]], 'high');
  await tween(7500, k => { S.roads = k; }, k => k); await wait(3600); clear(); quietly(to('roadFade', 0, 3200)); quietly(to('keep', 1, 5200));
  const L = S.look; quietly(tween(5200, k => { S.look = mixLook(L, LOOKS.deep, k); })); setStill('home'); film.dataset.still = 'home'; await wait(3400); sound.note(196, .2); say([['big', 'Hanover Park is its own story.']], 'high'); await wait(5200); clear(); sound.mix('last', 4);
  const P = () => { const v = V(); return v; }; quietly(fly([free(12600, -9500, 2700, 300, -24, 1.15, .68)], calm || flat ? 900 : 12000, { looks: ['deep'], at: 'home' })); await wait(2200);
  say([['big huge', 'Do we just leave it like that?']], 'mid'); await wait(5600); clear(); await wait(900);
  const L2 = S.look; quietly(to('keep', 0, 4500)); say([['big huge', 'Or are we that arrogant?']], 'mid'); await wait(5800); clear(); await wait(1200);
  sound.mix('map', 5); quietly(to('hp', 0, 4000)); Object.assign(M, MAP0); await fly([mapCam], 7500, { looks: ['first', 'morning'], at: 'map' });
}

/* ---------- what is real ---------- */
function about() {
  const d = $('about'); d.innerHTML = `<h2>What is real here</h2><p>This is an unfinished first look, not the finished website.</p><p><b>This device:</b> ${flat ? 'still pictures, no 3D' : (weak ? 'lighter 3D' : 'full 3D') + (speed.length > 3 ? ', usually ' + Math.round([...speed].sort((a, b) => a - b)[speed.length >> 1]) + ' pictures a second' : '')}.</p>
<h3>Real</h3><ul><li>The shape of the land, from the Copernicus height model. Heights are not exaggerated.</li><li>The ground, from a satellite picture taken in 2016.</li><li>Every photograph.</li></ul>
<h3>Approximate</h3><ul><li>Where the photographs sit in the 3D city. They were matched by the mountain skyline.</li><li>The 1946 aerial, matched to the same viewpoint. It can be tens of metres out, more at the harbour. Its page gives both 1946 and 1945/1946.</li><li>The order in which the District Six blocks disappear is a visual device, not a record. The area is about the size declared in 1966 (94 hectares), but it is not the official boundary.</li></ul>
<h3>Placeholder</h3><ul><li>All sound is made by your device. No street, voice or music has been recorded.</li><li>City lights are an illustration made from bright spots in the satellite picture. Lamps in the two neighbourhoods follow real streets, but are not real lamp posts.</li><li>No individual homes are drawn yet.</li><li>The resident’s voice in Hanover Park.</li><li>Every caption marked Draft, and the places on the lines of light.</li></ul>
<h3>Photographs</h3><ul><li><a href="https://commons.wikimedia.org/wiki/File:Aerial_photo_of_Cape_Town_by_Night(2).jpg" target="_blank" rel="noopener">Cape Town at night</a>, Awie Vorster, 2015, CC BY-SA 4.0</li><li><a href="https://commons.wikimedia.org/wiki/File:Devil%27s_Peak,_Table_Mountain_and_Cape_Town_cityscape_at_dawn.jpg" target="_blank" rel="noopener">Table Mountain at dawn</a>, Daniel Case, 2018, CC BY-SA 3.0</li><li><a href="https://commons.wikimedia.org/wiki/File:Aerial_photograph_of_Cape_Town_1946.jpg" target="_blank" rel="noopener">Cape Town from the air</a>, Terrance McNally, about 1946. Listed as public domain in South Africa. Other countries still to be checked.</li><li><a href="https://commons.wikimedia.org/wiki/File:Godfrey_Street_District_Six_in1968.jpg" target="_blank" rel="noopener">Godfrey Street</a>, George Hallett, 1968, CC BY-SA 3.0. The girls are not named.</li><li><a href="https://commons.wikimedia.org/wiki/File:District_Six_and_beyond_Cape_Town.jpg" target="_blank" rel="noopener">District Six</a>, Derek Keats, 2007, CC BY 2.0</li><li><a href="https://commons.wikimedia.org/wiki/File:Hanover_Park,_Cape_Town.JPG" target="_blank" rel="noopener">Hanover Park</a>, Discott, 2015, CC BY-SA 4.0</li></ul><p>Photographs are cropped and toned, and the 1946 aerial is sharpened. The CC BY-SA pictures as shown here stay under the same licence.</p>
<h3>Map data</h3><ul><li>Satellite: contains modified Copernicus Sentinel data 2016, processed by Pierre Markuse, <a href="https://creativecommons.org/licenses/by/2.0/" target="_blank" rel="noopener">CC BY 2.0</a>. Recoloured and lit for different times of day.</li><li>Heights: Copernicus GLO-30.</li><li>Street positions: © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors, ODbL.</li></ul><form method="dialog"><button class="main">Close</button></form>`;
  d.showModal(); d.scrollTop = 0;
}

/* ---------- start ---------- */
function start(fn) { run++; for (const t of [...tweens]) if (t.id !== run) t.stop(); buttons([]); useHands(null); fn().catch(e => { if (!(e instanceof Cut)) { console.error(e); window.film.error = String(e.stack || e); } }); }
const toMap = first => start(async () => { clear(); tag(); credit(); $('skip').hidden = true; $('print').className = ''; await to('black', 1, 600); await ground; for (const k in S.photos) S.photos[k].op = 0; Object.assign(S, { past: 0, empty: 0, hr: 0, keep: 0, d6: 0, hp: 0, roads: 0, roadFade: 0, look: LOOKS.morning }); Object.assign(M, MAP0); S.cam = mapCam; still = ''; setStill('map'); quietly(to('black', 0, 1200)); await map(first); });
$('skip').onclick = () => toMap(true);
const label = () => { $('sound').textContent = sound.on ? 'Sound on' : 'Sound off'; $('sound').setAttribute('aria-pressed', String(sound.on)); };
$('sound').onclick = async () => { await sound.toggle(); label(); };
const leaveGate = () => { $('gate').classList.add('out'); setTimeout(() => $('gate').hidden = true, 1500); };
const begin = async loud => { if (loud) sound.toggle(true).then(label); leaveGate(); start(async () => { await opening(); await map(true); }); };
$('begin').onclick = () => begin(true); $('quiet').onclick = () => begin(false); $('explore').onclick = () => { sound.toggle(true).then(label); leaveGate(); toMap(true); };
document.addEventListener('visibilitychange', () => sound.quiet(document.hidden));
addEventListener('resize', () => { room(); S.w = film.clientWidth; S.h = film.clientHeight; }); S.w = film.clientWidth; S.h = film.clientHeight;
photo('night').op = 1; S.cam = null;
const ground = (async () => { try { if (qs.has('no3d')) throw new Error('no 3D asked for'); W = await createWorld($('world'), { lite, weak, base }, () => goFlat('lost')); W.size(S.w, S.h, 1); past().catch(() => 0); } catch (e) { goFlat(String(e.message || e)); } })();
window.film = { async go(s) { const n = Math.ceil(s / .08); for (let i = 0; i < n; i++) { nodraw = i < n - 1; tick(prev + s * 1000 / n); await new Promise(r => setTimeout(r)); } }, S, M, K, V46, LOOKS, shot, free, mapCam, cam46, photo, get W() { return W; }, speed, get scale() { return scale; }, weak, lite, start, scenes: { opening, map, districtSix, flats, toHanover, hanoverPark, roads }, ground, sound };
requestAnimationFrame(tick);
