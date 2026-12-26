// ponytail: one core, plain JavaScript. Good for about a million guesses a second; add more workers if browsers without WebGPU matter.
import { hashBlock, toBlock, guess } from './search.js';
onmessage = ({ data: { n, target, from } }) => {
  const count = Math.min(40000, 26 ** n - from);
  let hit = -1;
  for (let i = from; i < from + count; i++) {
    const h = hashBlock(toBlock(guess(n, i)));
    if (h[0] === target[0] && h.every((x, k) => x === target[k])) hit = i;
  }
  postMessage({ from, count, hit });
};
