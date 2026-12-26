import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { hash, hex, guess, indexOf, through, decades, duration, distance, bigNumber, lastPassed, LANDMARKS } from '../src/search.js';

test('SHA-256 matches the real one at every one-block length', () => {
  for (let n = 0; n <= 55; n++) {
    const s = 'correcthorsebattery%7'.repeat(3).slice(0, n);
    assert.equal(hex(hash(s)), createHash('sha256').update(s).digest('hex'));
  }
});
test('guess order visits every password once and can be inverted', () => {
  const seen = new Set();
  for (let i = 0; i < 26 ** 3; i++) { const g = guess(3, i); seen.add(g); assert.equal(indexOf(g), i); }
  assert.equal(seen.size, 26 ** 3);
  assert.equal(indexOf(guess(8, 26 ** 8 - 1)), 26 ** 8 - 1);
});
test('counts of guesses', () => {
  assert.equal(through(1), 26);
  assert.equal(through(3), 26 + 676 + 17576);
  // The headline claim: 16 plain letters beat 8 characters from the whole keyboard
  assert.ok(decades('lower', 16) > decades('full', 8) + 6);
});
test('numbers are said the way people say them', () => {
  assert.equal(duration(1), '1 second');
  assert.equal(duration(90), '1.5 minutes');
  assert.equal(duration(86400 * 365.25 * 3e9), '3 billion years');
  assert.equal(distance(330e3), '330 meters');
  assert.equal(distance(9.46e18 * 4), '4 light-years');
  assert.equal(bigNumber(1e6), '1 million');
  assert.equal(bigNumber(1e33), '1 decillion');
  assert.equal(lastPassed(1), '');
  assert.equal(lastPassed(400e3), 'past the top of the Eiffel Tower');
  assert.deepEqual(LANDMARKS.map(l => l.mm), LANDMARKS.map(l => l.mm).sort((a, b) => a - b));
});
