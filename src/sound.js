// Paper, card and punch sounds, all made from filtered noise and short tones.
let ctx, out, noise, rustle, muted = false;

export function wake() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  ctx = new AudioContext();
  out = ctx.createGain();
  out.gain.value = muted ? 0 : 0.7;
  out.connect(ctx.createDynamicsCompressor()).connect(ctx.destination);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (0.6 + 0.4 * Math.sin(i / 900));
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noise; s.loop = true;
  f.type = 'bandpass'; f.frequency.value = 2600; f.Q.value = 0.7;
  rustle = ctx.createGain(); rustle.gain.value = 0;
  s.connect(f).connect(rustle).connect(out);
  s.start();
}
export function mute(on) { muted = on; if (ctx) out.gain.setTargetAtTime(on ? 0 : 0.7, ctx.currentTime, 0.03); }
export const rolling = speed => { if (ctx) rustle.gain.setTargetAtTime(Math.min(0.07, speed * 0.006), ctx.currentTime, 0.05); };

function puff(hz, q, level, decay, pan = 0) {
  if (!ctx) return;
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
  s.buffer = noise;
  f.type = 'bandpass'; f.frequency.value = hz; f.Q.value = q;
  g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0004, t + decay);
  p.pan.value = Math.max(-0.8, Math.min(0.8, pan / 9));
  s.connect(f).connect(g).connect(p).connect(out);
  s.start(t, Math.random() * 1.5, decay);
}
function tone(hz, level, decay, type = 'sine', wait = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + wait, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz * 0.7, t + decay);
  g.gain.setValueAtTime(level, t); g.gain.exponentialRampToValueAtTime(0.0004, t + decay);
  o.connect(g).connect(out);
  o.start(t); o.stop(t + decay);
}
export const flop = (force, pan) => { puff(420, 0.8, 0.9 * force, 0.16, pan); puff(2400, 0.6, 0.35 * force, 0.05, pan); tone(120, 0.3 * force, 0.12); };
export const punch = up => { puff(3200, 1.5, 0.5, 0.03); tone(up ? 330 : 240, 0.16, 0.07, 'triangle'); };
export const found = n => [0, 4, 7].forEach((s, i) => tone(392 * 2 ** ((s + n - 3) / 12), 0.12, 0.35, 'triangle', i * 0.07));
