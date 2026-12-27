// All sound is made live by the phone: no recordings yet. Real places, voices and music must be recorded with people's permission.
export function createSound() {
  let A = null, g = {}, on = false, master;
  const noise = (sec, pink) => { const n = A.sampleRate * sec, b = A.createBuffer(2, n, A.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let a = 0, e = 0, f = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; if (pink) { a = .997 * a + w * .03; e = .96 * e + w * .06; f = .6 * f + w * .1; d[i] = (a + e + f) * 1.6; } else d[i] = w; }
      const x = A.sampleRate * .5 | 0; for (let i = 0; i < x; i++) { const k = i / x; d[i] = d[i] * k + d[n - x + i] * (1 - k); } } const s = A.createBufferSource(); s.buffer = b; s.loop = true; s.loopEnd = sec - .5; s.start(); return s; };
  const node = (t, p = {}) => { const n = A['create' + t](); for (const k in p) n[k] instanceof AudioParam ? n[k].value = p[k] : n[k] = p[k]; return n; };
  const chain = (...n) => { n.reduce((a, b) => (a.connect(b), b)); return n[n.length - 1]; };
  const lfo = (param, hz, amt) => { const o = node('Oscillator', { frequency: hz }), q = node('Gain', { gain: amt }); o.connect(q); q.connect(param); o.start(); };
  const layer = k => (g[k] = node('Gain', { gain: 0 }), g[k].connect(master), g[k]);
  const pad = (out, notes, type, cut) => { const f = node('BiquadFilter', { type: 'lowpass', frequency: cut, Q: .4 }); lfo(f.frequency, .07, cut * .25); f.connect(out); notes.forEach((h, i) => { for (const d of [-4, 5]) { const o = node('Oscillator', { type, frequency: h, detune: d }), v = node('Gain', { gain: .16 / notes.length }), p = node('StereoPanner', { pan: (i % 2 ? .4 : -.4) * (d > 0 ? 1 : .5) }); lfo(v.gain, .05 + i * .023, .05 / notes.length); chain(o, v, p, f); o.start(); } }); };
  function build() {
    A = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* older phones */ }
    master = node('Gain', { gain: 0 }); chain(master, node('DynamicsCompressor', { threshold: -16, ratio: 3, attack: .02, release: .3 }), g.meter = node('Analyser', { fftSize: 8192 }), A.destination);
    const P = noise(9, true);
    { const f = node('BiquadFilter', { type: 'bandpass', frequency: 420, Q: .55 }), v = node('Gain', { gain: .8 }); lfo(f.frequency, .11, 170); lfo(f.frequency, .043, 120); lfo(v.gain, .083, .3); chain(P, f, v, layer('wind')); }
    { const f = node('BiquadFilter', { type: 'lowpass', frequency: 520 }), v = node('Gain', { gain: .5 }); lfo(v.gain, .095, .42); chain(P, f, v, layer('sea')); }
    { const f = node('BiquadFilter', { type: 'lowpass', frequency: 260 }); chain(P, f, layer('air')); g.airF = f; }
    { const f = node('BiquadFilter', { type: 'bandpass', frequency: 190, Q: .8 }), v = node('Gain', { gain: .5 }); lfo(v.gain, .06, .18); chain(P, f, v, layer('city')); }
    pad(layer('low'), [55, 82.41, 110], 'triangle', 320);
    pad(layer('past'), [146.83, 220, 293.66, 349.23], 'sawtooth', 700);
    { const n = noise(5, false), f = node('BiquadFilter', { type: 'highpass', frequency: 5200 }), v = node('Gain', { gain: .012 }); chain(n, f, v, g.past); }
    pad(layer('home'), [98, 196, 246.94, 293.66, 440], 'triangle', 1500);
  }
  const MIX = { off: {}, sea: { wind: .34, sea: .5, low: .34 }, night: { wind: .3, sea: .3, low: .5, city: .3 }, dawn: { wind: .42, low: .5, city: .2, home: .12 }, map: { wind: .4, low: .34, city: .14 }, high: { wind: .62, low: .3 }, silence: {}, grass: { wind: .8 }, dusk: { wind: .3, low: .62, city: .32 }, home: { wind: .14, city: .2, home: .6 }, roads: { wind: .16, low: .55, home: .38 }, last: { wind: .2, low: .4 } };
  let cur = 'off';
  const set = (k, v, s = 1.5) => { if (A && g[k]) g[k].gain.setTargetAtTime(v, A.currentTime, s / 3); };
  return {
    get on() { return on; }, get ctx() { return A; }, get meter() { return g.meter; },
    async toggle(v = !on) { on = v; if (v && !A) build(); if (A) { if (v) await A.resume().catch(() => 0); master.gain.setTargetAtTime(v ? .85 : 0, A.currentTime, .25); if (v) this.mix(cur, 2.5); } return on; },
    mix(n, s = 3) { cur = n; for (const k of ['wind', 'sea', 'city', 'low', 'home']) set(k, MIX[n][k] || 0, s); if (n === 'silence' || n === 'off') { set('past', 0, s); set('air', 0, s); } },
    past(v) { set('past', v * 2.2, v > .02 ? .5 : 1); }, speed(v) { if (A) { set('air', Math.min(.55, v), .5); g.airF?.frequency.setTargetAtTime(180 + v * 900, A.currentTime, .3); } },
    note(f = 146.83, v = .2) { if (!A || !on) return; const t = A.currentTime; for (const [m, a, d] of [[1, 1, 5], [2.01, .35, 3], [3.98, .12, 1.4]]) { const o = node('Oscillator', { frequency: f * m }), q = node('Gain', { gain: 0 }); q.gain.setValueAtTime(0, t); q.gain.linearRampToValueAtTime(v * a, t + .03); q.gain.exponentialRampToValueAtTime(.0001, t + d); chain(o, q, master); o.start(t); o.stop(t + d + .1); } },
    quiet(h) { if (A) h ? A.suspend() : on && A.resume(); },
  };
}
