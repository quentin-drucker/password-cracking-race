// The counting, hashing and wording behind the race. No browser APIs, so node can test it.

export const K = [], H = [];
for (let n = 2; K.length < 64; n++) {
  let prime = true;
  for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break; }
  if (!prime) continue;
  const frac = x => Math.floor((x - Math.floor(x)) * 2 ** 32) >>> 0;
  if (H.length < 8) H.push(frac(Math.sqrt(n)));
  K.push(frac(Math.cbrt(n)));
}

const W = new Uint32Array(64);
// SHA-256 of a single block: 16 big-endian words, already padded. Returns 8 words.
export function hashBlock(block) {
  W.set(block);
  for (let i = 16; i < 64; i++) {
    const a = W[i - 15], b = W[i - 2];
    const s0 = (a >>> 7 | a << 25) ^ (a >>> 18 | a << 14) ^ a >>> 3;
    const s1 = (b >>> 17 | b << 15) ^ (b >>> 19 | b << 13) ^ b >>> 10;
    W[i] = W[i - 16] + s0 + W[i - 7] + s1;
  }
  let [a, b, c, d, e, f, g, h] = H;
  for (let i = 0; i < 64; i++) {
    const s1 = (e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7);
    const t1 = h + s1 + (e & f ^ ~e & g) + K[i] + W[i] | 0;
    const s0 = (a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10);
    const t2 = s0 + (a & b ^ a & c ^ b & c) | 0;
    h = g; g = f; f = e; e = d + t1 | 0; d = c; c = b; b = a; a = t1 + t2 | 0;
  }
  return [a, b, c, d, e, f, g, h].map((x, i) => x + H[i] >>> 0);
}
// Plain text up to 55 characters, padded into one block.
export function toBlock(text) {
  const block = new Uint32Array(16);
  for (let i = 0; i < text.length; i++) block[i >> 2] |= text.charCodeAt(i) << 24 - 8 * (i & 3);
  block[text.length >> 2] |= 0x80 << 24 - 8 * (text.length & 3);
  block[15] = text.length * 8;
  return block;
}
export const hash = text => hashBlock(toBlock(text));
export const hex = words => words.map(w => w.toString(16).padStart(8, '0')).join('');

// Guess number i among the lowercase passwords of length n. The first letter turns fastest.
export function guess(n, i) {
  let s = '';
  for (let p = 0; p < n; p++) { s += String.fromCharCode(97 + i % 26); i = Math.floor(i / 26); }
  return s;
}
export const indexOf = text => [...text].reduceRight((i, c) => i * 26 + c.charCodeAt(0) - 97, 0);

// Guesses used once every lowercase password up to length n has been tried.
export const through = n => (26 ** (n + 1) - 26) / 25;

export const KINDS = {
  lower: { choices: 26, unit: 'letter', max: 20, start: 8 },
  mixed: { choices: 62, unit: 'character', max: 18, start: 8 },
  full: { choices: 95, unit: 'character', max: 16, start: 8 },
  words: { choices: 7776, unit: 'word', max: 8, start: 4 },
  // 100,000 common words times 100 years: a guess list, not a search
  pattern: { choices: 1e7, unit: 'pattern', max: 1, start: 1 },
};
// Power of ten of the guesses needed to try every password of this kind and length
export const decades = (kind, n) => n * Math.log10(KINDS[kind].choices);

// Guesses per second. The rig is eight RTX 4090 cards at published hashcat speeds, rounded:
// 22 billion SHA-256 each, and 180,000 bcrypt each at 32 rounds, scaled to the 1,024 rounds of work factor 10.
export const RIG = 8 * 22e9, RIG_SLOW = 8 * 180e3 * 32 / 1024;

const say = (n, one) => {
  const s = n < 10 && n % 1 >= 0.05 ? n.toFixed(1).replace('.0', '') : Math.round(n).toLocaleString('en-US');
  return `${s} ${one}${s === '1' ? '' : 's'}`;
};
export function bigNumber(n) {
  if (n < 1e6) return Math.round(n).toLocaleString('en-US');
  const names = ['million', 'billion', 'trillion', 'quadrillion', 'quintillion', 'sextillion', 'septillion', 'octillion', 'nonillion', 'decillion', 'undecillion'];
  let i = Math.min(names.length - 1, Math.floor(Math.log10(n) / 3 + 1e-9) - 2);
  const v = n / 1000 ** (i + 2);
  return `${v < 10 ? +v.toFixed(1) : Math.round(v).toLocaleString('en-US')} ${names[i]}`;
}
export function duration(s) {
  if (s < 0.001) return 'an instant';
  if (s < 1) return say(Math.max(1, s * 1000), 'millisecond');
  if (s < 60) return say(s, 'second');
  if (s < 3600) return say(s / 60, 'minute');
  if (s < 86400) return say(s / 3600, 'hour');
  if (s < 86400 * 365.25) return say(s / 86400, 'day');
  const y = s / 86400 / 365.25;
  return y < 1e6 ? say(y, 'year') : `${bigNumber(y)} years`;
}
// One guess is one millimeter of tape.
export function distance(mm) {
  if (mm < 1000) return say(mm, 'millimeter');
  if (mm < 1e6) return say(mm / 1000, 'meter');
  const km = mm / 1e6;
  if (km < 9.46e12) return km < 1e6 ? say(km, 'kilometer') : `${bigNumber(km)} kilometers`;
  const ly = km / 9.46e12;
  return ly < 1e6 ? say(ly, 'light-year') : `${bigNumber(ly)} light-years`;
}

export const LANDMARKS = [
  { mm: 190, name: 'A pencil', past: 'longer than a pencil' },
  { mm: 2030, name: 'A front door', past: 'taller than a front door' },
  { mm: 330e3, name: 'Eiffel Tower', past: 'past the top of the Eiffel Tower' },
  { mm: 8849e3, name: 'Mount Everest', past: 'past the top of Mount Everest' },
  { mm: 3940e6, name: 'New York to Los Angeles', past: 'farther than New York to Los Angeles' },
  { mm: 40075e6, name: 'Around the Earth', past: 'more than once around the Earth' },
  { mm: 384400e6, name: 'The Moon', past: 'past the Moon' },
  { mm: 149.6e12, name: 'The Sun', past: 'past the Sun' },
  { mm: 4.5e15, name: 'Neptune', past: 'past Neptune' },
  { mm: 4.02e19, name: 'The nearest star', past: 'past the nearest star' },
  { mm: 9.46e23, name: 'Across the Milky Way', past: 'wider than the Milky Way' },
  { mm: 2.4e25, name: 'Andromeda galaxy', past: 'past the Andromeda galaxy' },
  { mm: 8.8e29, name: 'Observable universe', past: 'wider than the observable universe' },
];
export const lastPassed = mm => LANDMARKS.findLast(l => l.mm <= mm)?.past ?? '';
