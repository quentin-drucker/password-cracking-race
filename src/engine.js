// Runs the guesses: on the graphics card through WebGPU, or on one processor core without it.
import { K, H, toBlock } from './search.js';

const INNER = 26 ** 4;          // letters 2 to 5 come from the invocation number, letter 1 from a loop
const SLOTS = 64, STRIDE = 256;
const BATCH_MS = 12;            // short batches keep the page smooth

const u = x => `${x}u`;
function shader() {
  const rr = (x, n) => `((${x} >> ${n}u) | (${x} << ${32 - n}u))`;
  const v = 'abcdefgh'.split('');
  let rounds = '';
  for (let i = 0; i < 64; i++) {
    if (i > 15) {
      const a = `w${(i + 1) % 16}`, b = `w${(i + 14) % 16}`;
      rounds += `w${i % 16} += (${rr(a, 7)} ^ ${rr(a, 18)} ^ (${a} >> 3u)) + w${(i + 9) % 16} + (${rr(b, 17)} ^ ${rr(b, 19)} ^ (${b} >> 10u));\n`;
    }
    const [a, b, c, d, e, f, g, h] = v;
    rounds += `${h} += (${rr(e, 6)} ^ ${rr(e, 11)} ^ ${rr(e, 25)}) + (${g} ^ (${e} & (${f} ^ ${g}))) + ${u(K[i])} + w${i % 16};
${d} += ${h};
${h} += (${rr(a, 2)} ^ ${rr(a, 13)} ^ ${rr(a, 22)}) + ((${a} & ${b}) | (${c} & (${a} | ${b})));\n`;
    v.unshift(v.pop());
  }
  return `
struct Job { lo: vec4u, hi: vec4u, words: vec4u, range: vec4u }
@group(0) @binding(0) var<uniform> job: Job;
@group(0) @binding(1) var<storage, read_write> hit: array<u32, 4>;
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) id: vec3u) {
  let n = job.range.x;
  let at = id.x + job.range.y;
  if (at >= job.range.z) { return; }
  var base0 = job.words.x;
  var base1 = job.words.y;
  if (n > 1u) { base0 |= (97u + at % 26u) << 16u; }
  if (n > 2u) { base0 |= (97u + at / 26u % 26u) << 8u; }
  if (n > 3u) { base0 |= 97u + at / 676u % 26u; }
  if (n > 4u) { base1 |= (97u + at / 17576u) << 24u; }
  for (var first = 0u; first < 26u; first++) {
    var w0 = base0 | ((97u + first) << 24u);
    var w1 = base1;
    var w2 = job.words.z;
    ${Array.from({ length: 12 }, (_, i) => `var w${i + 3} = 0u;`).join(' ')}
    var w15 = n * 8u;
    ${v.map((x, i) => `var ${x} = ${u(H[i])};`).join(' ')}
    ${rounds}
    if (all(vec4u(a, b, c, d) + vec4u(${H.slice(0, 4).map(u)}) == job.lo) &&
        all(vec4u(e, f, g, h) + vec4u(${H.slice(4).map(u)}) == job.hi)) {
      hit[0] = 1u; hit[1] = job.range.w; hit[2] = at; hit[3] = first;
    }
  }
}`;
}

async function gpuEngine() {
  const adapter = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' });
  if (!adapter) return null;
  const device = await adapter.requestDevice();
  const layout = device.createBindGroupLayout({ entries: [
    { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform', hasDynamicOffset: true, minBindingSize: 64 } },
    { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } },
  ] });
  const pipeline = await device.createComputePipelineAsync({
    layout: device.createPipelineLayout({ bindGroupLayouts: [layout] }),
    compute: { module: device.createShaderModule({ code: shader() }), entryPoint: 'main' },
  });
  // Two sets of buffers, so one batch is queued while the other is read
  const lanes = [0, 1].map(() => {
    const jobs = device.createBuffer({ size: SLOTS * STRIDE, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    const hit = device.createBuffer({ size: 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC | GPUBufferUsage.COPY_DST });
    const read = device.createBuffer({ size: 16, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
    const group = device.createBindGroup({ layout, entries: [
      { binding: 0, resource: { buffer: jobs, size: 64 } }, { binding: 1, resource: { buffer: hit } }] });
    return { jobs, hit, read, group };
  });
  let lost = false;
  device.lost.then(() => { lost = true; });
  let size = 4096;              // invocations per batch, tuned while it runs

  async function submit(lane, n, target, from, total) {
    const data = new Uint32Array(SLOTS * STRIDE / 4), groups = [];
    let at = from, left = Math.min(size, total - from);
    while (left > 0 && groups.length < SLOTS) {
      const block = Math.floor(at / INNER), start = at % INNER, count = Math.min(left, INNER - start);
      // Letters 6 and up are the same for the whole job; the first five are left blank
      let rest = block, text = '\0'.repeat(Math.min(n, 5));
      for (let p = 5; p < n; p++) { text += String.fromCharCode(97 + rest % 26); rest = Math.floor(rest / 26); }
      data.set([...target, ...toBlock(text).slice(0, 4), n, start, start + count, groups.length], groups.length * STRIDE / 4);
      groups.push({ n: Math.ceil(count / 64), block });
      at += count; left -= count;
    }
    device.queue.writeBuffer(lane.jobs, 0, data);
    device.queue.writeBuffer(lane.hit, 0, new Uint32Array(4));
    const enc = device.createCommandEncoder(), pass = enc.beginComputePass();
    pass.setPipeline(pipeline);
    groups.forEach((g, i) => { pass.setBindGroup(0, lane.group, [i * STRIDE]); pass.dispatchWorkgroups(g.n); });
    pass.end();
    enc.copyBufferToBuffer(lane.hit, 0, lane.read, 0, 16);
    device.queue.submit([enc.finish()]);
    await lane.read.mapAsync(GPUMapMode.READ);
    const [found, slot, inv, first] = new Uint32Array(lane.read.getMappedRange());
    lane.read.unmap();
    return { count: (at - from) * 26, hit: found ? (groups[slot].block * INNER + inv) * 26 + first : -1 };
  }

  return {
    kind: 'graphics card',
    // Tries every lowercase password of length n. onBatch(count, hitIndex) returns false to stop.
    async search(n, target, onBatch) {
      const total = 26 ** (n - 1), queue = [];
      let from = 0, turn = 0, last = performance.now(), go = true;
      while (go && (from < total || queue.length)) {
        if (lost) throw new Error('The graphics card stopped responding.');
        while (queue.length < 2 && from < total) {
          const count = Math.min(size, total - from);
          queue.push(submit(lanes[turn++ % 2], n, target, from, total));
          from += count;
        }
        const r = await queue.shift(), now = performance.now();
        if (r.count / 26 >= size) size = Math.round(Math.min(SLOTS / 2 * INNER, Math.max(4096, size * Math.min(2, Math.max(0.5, BATCH_MS / (now - last))))));
        last = now;
        go = onBatch(r.count, r.hit) !== false;
      }
      await Promise.all(queue);
    },
  };
}

function cpuEngine() {
  const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  return {
    kind: 'processor',
    search: (n, target, onBatch) => new Promise((done, fail) => {
      const next = from => worker.postMessage({ n, target, from });
      worker.onerror = e => fail(new Error(e.message));
      worker.onmessage = ({ data: { from, count, hit } }) => {
        if (onBatch(count, hit) !== false && from + count < 26 ** n) next(from + count); else done();
      };
      next(0);
    }),
  };
}

export async function createEngine(forceCpu) {
  let engine;
  try { engine = !forceCpu && await gpuEngine(); }
  catch (e) { console.warn('WebGPU is unavailable, using the processor.', e); }
  engine ||= cpuEngine();
  // Searches share buffers, so each one waits for the one before it to wind down
  let previous = Promise.resolve();
  return { kind: engine.kind, search(...args) {
    const run = previous.then(() => engine.search(...args));
    previous = run.catch(() => {});
    return run;
  } };
}
