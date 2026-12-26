import '@fontsource-variable/sofia-sans';
import '@fontsource-variable/sofia-sans-extra-condensed';
import './style.css';
import { hash, hex, through, decades, KINDS, RIG, RIG_SLOW, bigNumber, duration, distance, lastPassed } from './search.js';
import { createEngine } from './engine.js';
import { createScene, STEP, END } from './scene.js';
import { C } from './models.js';
import * as sound from './sound.js';

const $ = id => document.getElementById(id);
const SIZES = Array.from({ length: 14 }, (_, i) => i + 3);
const LONGEST = 8, PATIENCE = 240;        // the live race stops before a length that would take longer than this (seconds)
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const WORDS = 'maple rocket velvet onion harbor pickle lantern cactus tundra waffle anchor pebble mango turnip violin comet badger ribbon walrus teapot'.split(' ');

// Unbiased random pick from the browser's cryptographic generator
function pick(n) {
  const a = new Uint32Array(1), top = 2 ** 32 - 2 ** 32 % n;
  do crypto.getRandomValues(a); while (a[0] >= top);
  return a[0] % n;
}
const make = (n, from) => Array.from({ length: n }, () => from[pick(from.length)]).join('');
const LOWER = 'abcdefghijklmnopqrstuvwxyz', MIXED = LOWER + LOWER.toUpperCase() + '0123456789';
const FULL = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
const SAMPLE = {
  lower: n => make(n, LOWER), mixed: n => make(n, MIXED), full: n => make(n, FULL.trim()),
  words: n => Array.from({ length: n }, () => WORDS[pick(WORDS.length)]).join(' '), pattern: () => WORDS[pick(WORDS.length)] + (1950 + pick(75)),
};

const deal = () => SIZES.map(n => { const text = make(n, LOWER); return { n, text, print: hash(text) }; });
const fresh = () => ({ passwords: deal(), found: {}, tried: 0, seconds: 0, pulled: 0, kind: 'full', size: 8, sample: SAMPLE.full(8), attacker: 'you', over: false });
let s = fresh(), engine, measured = 0, race = null, shown = 0, follow = false, dirty = true;

await Promise.all(['800 40px "Sofia Sans Extra Condensed Variable"', '600 20px "Sofia Sans Variable"'].map(f => document.fonts.load(f)));
const scene = createScene($('mat'), {
  onPull: d => pull(d),
  onPan: () => { follow = false; },
  onFlop: (force, x) => sound.flop(force, x),
});

// Card faces
const HEAD = '"Sofia Sans Extra Condensed Variable"', BODY = '"Sofia Sans Variable"';
const cards = SIZES.map((n, i) => {
  const card = scene.addCard({ w: 2.7, h: 2.9, z: -0.86, draw(g, w, h) {
    const p = s.passwords[i], open = s.found[n] !== undefined && shown >= s.found[n];
    g.fillStyle = '#fdf8ea'; g.fillRect(0, 0, w, h);
    g.fillStyle = open ? C.red : '#17645a'; g.fillRect(0, 0, w, 26);
    g.fillStyle = C.ink; g.textAlign = 'center';
    g.font = `850 140px ${HEAD}`; const num = g.measureText(n).width;
    g.font = `750 52px ${HEAD}`; const word = g.measureText('letters').width;
    g.textAlign = 'left';
    g.font = `850 140px ${HEAD}`; g.fillText(n, (w - num - word - 12) / 2, 138);
    g.font = `750 52px ${HEAD}`; g.fillText('letters', (w + num - word + 12) / 2, 138);
    g.textAlign = 'center';
    if (open) { g.fillStyle = C.red; g.font = `850 68px ${HEAD}`; g.fillText(p.text, w / 2, 210, w - 30); }
    else { const gap = Math.min(24, (w - 50) / n); for (let k = 0; k < n; k++) { g.beginPath(); g.arc(w / 2 + (k - (n - 1) / 2) * gap, 190, Math.min(8, gap * 0.36), 0, 7); g.fill(); } }
    g.fillStyle = C.ink; g.font = `650 27px ${BODY}`;
    g.fillText(open ? 'cracked' : rate() ? 'all tried in' : '', w / 2, 251);
    if (!open && rate()) { g.font = `800 42px ${HEAD}`; g.fillText(duration(through(n) / rate()), w / 2, 295, w - 24); }
  } });
  card.at = Math.log10(through(n));
  card.place(card.at * STEP, true);
  return card;
});
const mine = scene.addCard({ w: 4.2, h: 2.3, z: -4, legs: 1.5, draw(g, w, h) {
  g.fillStyle = C.pink; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fdf8ea'; g.fillRect(16, 62, w - 32, 106);
  g.fillStyle = C.ink; g.textAlign = 'center';
  g.font = `800 46px ${HEAD}`; g.fillText('Your pink card', w / 2, 48);
  g.font = `800 82px ${HEAD}`; g.fillText(s.sample, w / 2, 143, w - 60);
  if (rate()) { g.font = `800 50px ${HEAD}`; g.fillText(duration(10 ** mine.at / rate()), w / 2, 224, w - 40); }
} });

const rate = () => s.attacker === 'you' ? measured : s.attacker === 'rig' ? RIG : RIG_SLOW;
const liveAt = () => s.tried ? Math.log10(s.tried) : 0;
const sizeText = () => s.kind === 'pattern' ? s.sample.length + ' characters' : `${s.size} ${KINDS[s.kind].unit}${s.size > 1 ? 's' : ''}`;

function paint() {
  cards.forEach(c => c.paint());
  mine.paint();
  const kind = KINDS[s.kind], letters = decades(s.kind, s.size) / Math.log10(26);
  $('size').textContent = sizeText();
  $('kind').value = s.kind; $('attacker').value = s.attacker;
  $('less').disabled = s.size <= 1; $('more').disabled = s.size >= kind.max;
  $('verdict').textContent = s.kind === 'pattern'
    ? `As weak as ${letters.toFixed(1)} random letters. It is on the thief’s list.`
    : `${kind.choices.toLocaleString('en-US')} choices each.` + (s.kind === 'lower' ? '' : ` Worth ${letters.toFixed(1)} random lowercase letters.`);
  $('speed').textContent = !rate() ? 'Measuring…' : `${bigNumber(rate())} guesses a second${s.attacker === 'you' ? ', measured here' : ''}`;
}
function placeMine(jump) { mine.at = decades(s.kind, s.size); mine.place(mine.at * STEP, jump); }

function edit(change, up) {
  sound.wake(); sound.punch(up);
  Object.assign(s, change);
  s.sample = SAMPLE[s.kind](s.size);
  placeMine(calm.matches); dirty = true; follow = false;
  scene.lookAt(mine.at);
}
const more = d => { const size = s.size + d; if (size >= 1 && size <= KINDS[s.kind].max) edit({ size }, d > 0); };
$('more').onclick = () => more(1);
$('less').onclick = () => more(-1);
$('kind').onchange = e => edit({ kind: e.target.value, size: KINDS[e.target.value].start }, true);
$('attacker').onchange = e => { sound.wake(); sound.punch(true); s.attacker = e.target.value; dirty = true; };

function pull(d) {
  if (race) return;
  s.pulled = Math.max(liveAt(), Math.min(END, d));
  if (s.pulled > liveAt() + 0.01) news('Rolled ahead by hand. The pale tape shows what it would take.');
}
$('pull').oninput = e => { pull(+e.target.value); scene.lookAt(s.pulled); };

const news = text => { if ($('news').textContent !== text) $('news').textContent = text; };

// The live race
async function run() {
  if (!engine || !measured) return;
  const me = race = { stop: false };
  Object.assign(s, { passwords: deal(), found: {}, tried: 0, seconds: 0, pulled: 0, attacker: 'you', over: false });
  shown = 0; follow = true; dirty = true;
  news('Trying every lowercase password, shortest first.');
  const began = performance.now();
  try {
    for (let n = 1; n <= LONGEST && !me.stop; n++) {
      if (n > 3 && 26 ** n / measured > PATIENCE) break;
      const p = s.passwords.find(x => x.n === n), t0 = performance.now(), before = s.tried;
      await engine.search(n, p ? p.print : new Array(8).fill(0), (count, hit) => {
        if (me.stop) return false;
        s.tried += count;
        s.seconds = (performance.now() - began) / 1000;
        if (hit >= 0 && p) s.found[n] = Math.log10(s.tried);
      });
      const took = performance.now() - t0;
      if (!me.stop && took > 1500) { measured = (s.tried - before) / took * 1000; dirty = true; }
    }
  } catch (e) { console.error(e); if (race === me) news('The race stopped early: ' + e.message); me.failed = true; }
  if (race !== me) return;
  race = null; s.over = true;
  if (me.failed) return;
  const next = SIZES.find(n => s.found[n] === undefined);
  news(me.stop ? 'Stopped. Start again for a new set of passwords, or drag the roll ahead by hand.'
    : `${next - 1} letters done. Trying all ${next} would take ${duration(through(next) / measured)}. Drag the roll to see what that looks like.`);
}
$('go').onclick = () => { sound.wake(); sound.punch(true); if (race) race.stop = true; else run(); };

// Reset, with undo
let before, hide;
function restore(state) {
  if (race) { race.stop = true; race = null; }
  s = state; shown = liveAt(); follow = false; dirty = true;
  placeMine(calm.matches);
}
$('reset').onclick = () => {
  sound.wake(); sound.punch(false);
  before = { ...s, over: s.tried > 0 };
  restore(fresh());
  scene.lookAt(HOME);
  news('Every guess is one millimeter of tape. Start the race, or drag the yellow roll.');
  $('toast').hidden = false;
  clearTimeout(hide); hide = setTimeout(() => { $('toast').hidden = true; }, 8000);
};
$('undo').onclick = () => { restore(before); $('toast').hidden = true; scene.lookAt(Math.max(liveAt(), s.pulled)); news('Brought back.'); };

const setMute = on => { sound.mute(on); $('sound').textContent = on ? 'Unmute' : 'Mute'; $('sound').setAttribute('aria-pressed', on); };
$('sound').onclick = () => { const on = $('sound').getAttribute('aria-pressed') !== 'true'; sound.wake(); setMute(on); localStorage.setItem('race-muted', on ? 1 : ''); };
setMute(!!localStorage.getItem('race-muted'));

// Browsers allow sound only after a first touch or key, and that may be a drag
for (const e of ['pointerup', 'keydown']) addEventListener(e, sound.wake, true);
addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') sound.wake(); }, true);

// How it works
let word = make(8, LOWER);
function prints(next) {
  const [a, b] = $('prints').querySelectorAll('p');
  [[a, word], [b, next]].forEach(([p, w]) => { p.children[0].textContent = w; p.children[1].textContent = hex(hash(w)); });
}
$('nudge').onclick = () => {
  const i = pick(8), c = String.fromCharCode(97 + (word.charCodeAt(i) - 97 + 1 + pick(25)) % 26), next = word.slice(0, i) + c + word.slice(i + 1);
  prints(next); word = next;
};
$('how').onclick = () => { $('nudge').click(); $('about').showModal(); };
$('about').onclick = e => { if (e.target === $('about')) $('about').close(); };

addEventListener('keydown', e => {
  if (/INPUT|SELECT|BUTTON/.test(e.target.tagName) || $('about').open) return;
  if (e.key === 'ArrowRight') scene.pan(2.6);
  if (e.key === 'ArrowLeft') scene.pan(-2.6);
});

const HOME = scene.narrow ? 1.5 : 3.1;
placeMine(true);
scene.lookAt(HOME);
paint();

let last = performance.now(), revealed = 0;
requestAnimationFrame(function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
  last = now;
  // The first lengths take microseconds, so the roll catches up at a speed the eye can follow
  const live = liveAt();
  shown = calm.matches ? live : Math.min(live, shown + 2.6 * dt);
  const head = Math.max(shown, s.pulled), ahead = s.pulled > live + 0.01;
  for (const c of [...cards, mine]) c.down = head > 0 && head >= c.at - 0.02;
  const open = Object.keys(s.found).filter(n => shown >= s.found[n]);
  if (open.length !== revealed) {
    if (open.length > revealed) {
      const n = +open.at(-1), p = s.passwords.find(x => x.n === n);
      sound.found(n);
      if (race || shown < live) news(`Found “${p.text}”. ${n} letters are gone.`);
    }
    revealed = open.length; dirty = true;
  }
  if (dirty) { dirty = false; paint(); }
  if (follow) scene.lookAt(head + 0.6);
  sound.rolling(scene.frame(dt, shown, head, calm.matches));

  const guesses = ahead ? 10 ** s.pulled : s.tried;
  $('countName').textContent = ahead ? 'Guesses needed' : 'Guesses made';
  $('count').textContent = bigNumber(guesses);
  $('tape').textContent = distance(guesses).replace(/millimeters?/, 'mm').replace(/kilometers?/, 'km').replace('-', '\u2011');
  $('tape').title = lastPassed(guesses);
  $('clockName').textContent = ahead ? 'Time needed' : 'Time';
  $('clock').textContent = ahead ? rate() ? duration(guesses / rate()) : '…' : duration(s.seconds).replace('an instant', '0 seconds');
  $('go').textContent = race ? 'Stop' : s.over ? 'Race again' : 'Start the race';
  $('go').disabled = !measured;
  $('pull').disabled = !!race;
  if (document.activeElement !== $('pull') || race) $('pull').value = head;
  if (ahead && scene.pulling) news(`The tape would now be ${lastPassed(guesses) || 'a few millimeters long'}.`);
});

// A short timing run, so times on the cards are this computer's own
engine = await createEngine(new URLSearchParams(location.search).has('cpu'));
$('engine').textContent = engine.kind;
async function measure() {
  const t0 = performance.now();
  let count = 0, from = t0, until;
  await engine.search(8, new Array(8).fill(0), c => {
    const now = performance.now();
    if (now - t0 < 350) { from = now; return true; }     // warm-up
    count += c; until = now;
    return now - t0 < 900;
  });
  measured = count / (until - from) * 1000;
  dirty = true;
}
measure().catch(async e => { console.warn(e); engine = await createEngine(true); $('engine').textContent = engine.kind; await measure(); });
