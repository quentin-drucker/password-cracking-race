// The cutting mat, the tape, the roll and everything standing on it.
import * as THREE from 'three';
import { C, MODELS, canvas, paper } from './models.js';
import { LANDMARKS, bigNumber, distance } from './search.js';

export const STEP = 2.6;                 // world units per power of ten
export const END = 34;                   // powers of ten printed on the mat
const LEAD = -5, HALF = 0.75, FAR = END * STEP;
const HEAD = '"Sofia Sans Extra Condensed Variable"', BODY = '"Sofia Sans Variable"';

export function createScene(el, { onPull, onPan, onFlop }) {
  const renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true });
  renderer.shadowMap.enabled = true;
  renderer.localClippingEnabled = true;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#eeb09a');
  const camera = new THREE.PerspectiveCamera(34, 1, 0.5, 120);
  scene.add(new THREE.HemisphereLight('#fff6e6', '#5f8f86', 1.7));
  const lamp = new THREE.DirectionalLight('#fff0d2', 2.6);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(2048, 2048);
  Object.assign(lamp.shadow.camera, { left: -22, right: 22, top: 16, bottom: -16, near: 1, far: 60 });
  lamp.shadow.normalBias = 0.04;
  lamp.shadow.radius = 5;
  const fill = new THREE.DirectionalLight('#fff6e6', 1.3);
  fill.position.set(0, 3, 10);
  scene.add(lamp, lamp.target, fill);

  const flat = (w, h, material, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, y, z);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  };

  // Desk and mat
  flat(400, 200, paper('#eeb09a'), 40, -0.12, 0);
  const matW = FAR + 14, matMid = FAR / 2;
  const grid = canvas(512, 512, (g, w) => {
    g.fillStyle = '#17645a'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#e9e5a5';
    for (let i = 0; i < 10; i++) {
      g.globalAlpha = i ? (i === 5 ? 0.3 : 0.14) : 0.75; g.lineWidth = i ? 2 : 5;
      g.beginPath(); g.moveTo(i * w / 10, 0); g.lineTo(i * w / 10, w); g.moveTo(0, i * w / 10); g.lineTo(w, i * w / 10); g.stroke();
    }
  });
  grid.wrapS = grid.wrapT = THREE.RepeatWrapping;
  grid.repeat.set(matW / STEP, 18 / STEP);
  grid.offset.x = -7 / STEP % 1;
  const slab = new THREE.Mesh(new THREE.BoxGeometry(matW, 0.12, 18), [0, 1, 2, 3, 4, 5].map(i => paper(i === 2 ? '#fff' : '#0f4a43', i === 2 ? { map: grid } : {})));
  slab.position.set(matMid, -0.06, -3.4);
  slab.receiveShadow = true;
  scene.add(slab);

  const print = (w, h, px, draw) => new THREE.MeshStandardMaterial({ map: canvas(w * px, h * px, draw), transparent: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2 });
  for (let d = 0; d <= END; d++) {
    const labels = d % 3 === 0 || d < 3;
    flat(2.5, 1.3, print(2.5, 1.3, 110, (g, w) => {
      g.fillStyle = '#f3efb4'; g.textAlign = 'center';
      if (labels) {
        g.font = `800 66px ${HEAD}`; g.fillText(d ? bigNumber(10 ** d) : '1', w / 2, 62, w);
        g.font = `600 27px ${BODY}`; g.fillText(d ? 'guesses' : 'guess', w / 2, 96);
      } else { g.globalAlpha = 0.65; g.font = `700 40px ${HEAD}`; g.fillText('× 10', w / 2, 56); }
    }), d * STEP, 0.012, 1.75);
  }

  // Landmarks, each with a printed name in front
  LANDMARKS.forEach((l, i) => {
    const m = MODELS[i](), x = Math.log10(l.mm) * STEP;
    m.position.set(x, 0, -9.6);
    m.scale.setScalar(i === 2 ? 0.85 : 1);
    scene.add(m);
    flat(2.5, 1.15, print(2.5, 1.15, 110, (g, w, h) => {
      g.fillStyle = '#fdf8ea'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 10); g.fill();
      g.fillStyle = C.ink; g.textAlign = 'center';
      g.font = `800 52px ${HEAD}`; g.fillText(l.name, w / 2, 58, w - 30);
      g.font = `600 27px ${BODY}`; g.fillText(distance(l.mm).replace('millimeters', 'mm').replace('kilometers', 'km'), w / 2, 98, w - 30);
    }), x, 0.014, -7.2);
  });

  // Tape: one strip that is real, one translucent strip for "what if", each cut off at the roll
  const punched = (color, alpha) => canvas(1024, 192, (g, w, h) => {
    g.fillStyle = color; g.globalAlpha = alpha; g.fillRect(0, 0, w, h); g.globalAlpha = 1;
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 16; i++) for (let row = 0; row < 7; row++) {
      if (row !== 3 && Math.sin(i * 12.9 + row * 78.2) * 43758.5 % 1 > 0.05) continue;
      g.beginPath(); g.arc(32 + i * 64, 24 + row * 24, row === 3 ? 5 : 9, 0, 7); g.fill();
    }
  });
  const tapes = [[1, 0.03], [0.45, 0.024]].map(([alpha, y]) => {
    const map = punched(C.yolk, alpha);
    map.wrapS = THREE.RepeatWrapping;
    map.repeat.x = (FAR - LEAD) / 8;
    const clip = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0);
    const m = flat(FAR - LEAD, HALF * 2, paper('#fff', { map, transparent: true, clippingPlanes: [clip] }), (FAR + LEAD) / 2, y, 0);
    m.renderOrder = y > 0.025 ? 2 : 1;
    return clip;
  });

  const wound = canvas(512, 512, (g, w) => {
    g.fillStyle = '#efc23a'; g.fillRect(0, 0, w, w);
    g.strokeStyle = '#a9781a'; g.lineWidth = 2;
    for (let r = 74; r < 256; r += 7) { g.globalAlpha = 0.35 + 0.3 * Math.sin(r * 3); g.beginPath(); g.arc(w / 2, w / 2, r, 0, 7); g.stroke(); }
    g.globalAlpha = 1; g.fillStyle = C.red; g.beginPath(); g.arc(w / 2, w / 2, 74, 0, 7); g.fill();
    g.fillStyle = '#5d1620'; g.beginPath(); g.arc(w / 2, w / 2, 42, 0, 7); g.fill();
    g.fillStyle = C.red; for (let i = 0; i < 3; i++) { g.save(); g.translate(w / 2, w / 2); g.rotate(i * 2.094); g.fillRect(-7, -46, 14, 46); g.restore(); }
  });
  const side = paper('#fff', { map: wound, flatShading: false });
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, HALF * 2 + 0.15, 48).rotateX(Math.PI / 2), [paper(C.yolk, { flatShading: false }), side, side]);
  roll.castShadow = roll.receiveShadow = true;
  scene.add(roll);

  // Cards hinge on the far edge of the tape and fall away from the viewer
  const cards = [];
  function addCard({ w, h, z, legs = 0, draw }) {
    const hinge = new THREE.Group(), px = 110;
    const face = document.createElement('canvas');
    face.width = w * px; face.height = h * px;
    const map = new THREE.CanvasTexture(face);
    map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
    const card = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.05), [0, 1, 2, 3, 4, 5].map(i => paper(i === 4 ? '#fff' : '#e9e2cc', i === 4 ? { map } : {})));
    card.position.y = legs + h / 2;
    card.castShadow = card.receiveShadow = true;
    hinge.add(card);
    if (legs) for (const x of [-w * 0.3, w * 0.3]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, legs + 0.4, 0.05), paper(C.white));
      leg.position.set(x, (legs + 0.4) / 2, -0.05);
      leg.castShadow = true;
      hinge.add(leg);
    }
    hinge.position.z = z;
    scene.add(hinge);
    const c = { hinge, x: 0, tx: 0, hop: 0, angle: 0, spin: 0, down: false,
      paint(...args) { const g = face.getContext('2d'); g.clearRect(0, 0, face.width, face.height); g.save(); draw(g, face.width, face.height, ...args); g.restore(); map.needsUpdate = true; },
      place(x, jump) { c.tx = x; if (jump) c.x = x; else c.hop = 1; } };
    cards.push(c);
    return c;
  }
  const swing = (c, dt) => {
    if (c.down) {
      if (c.angle < Math.PI / 2 || c.spin < 0) {
        c.spin += (4 + 34 * Math.sin(c.angle)) * dt;
        c.angle += c.spin * dt;
        if (c.angle >= Math.PI / 2 - 0.02) {
          if (c.spin > 1) onFlop(Math.min(1, c.spin / 9), c.x - look.x);
          c.angle = Math.PI / 2 - 0.02;
          c.spin = c.spin > 2 ? -c.spin * 0.24 : 0;
          if (!c.spin) c.angle = Math.PI / 2;
        }
      }
    } else { c.spin = 0; c.angle += -c.angle * Math.min(1, dt * 12); }
    c.hinge.rotation.x = -c.angle;
    c.x += (c.tx - c.x) * Math.min(1, dt * 7);
    c.hop = Math.max(0, c.hop - dt * 2.6);
    c.hinge.position.set(c.x, 0.02 + Math.sin(c.hop * Math.PI) * 0.7, c.hinge.position.z);
  };

  // Camera
  const look = { x: 4, tx: 4 };
  let far = 1, narrow = false;
  const limit = x => Math.max(1, Math.min(FAR - 1, x));
  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setPixelRatio(Math.min(2, devicePixelRatio));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    narrow = w < 720;
    far = narrow ? 1.5 : Math.max(1, 1.45 / camera.aspect);
    camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize);
  resize();

  // Pulling the roll, or sliding the mat
  const ray = new THREE.Raycaster(), hitPoint = new THREE.Vector3(), rollPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -HALF);
  const aim = e => { ray.setFromCamera(new THREE.Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), camera); };
  const onRoll = e => { aim(e); return ray.ray.distanceToPoint(roll.position) < 1.35; };
  let held = null;
  const pullTo = () => { aim(held.e); if (ray.ray.intersectPlane(rollPlane, hitPoint)) onPull((hitPoint.x - held.off) / STEP); };
  el.addEventListener('pointerdown', e => {
    el.setPointerCapture(e.pointerId);
    held = { e, roll: onRoll(e), x: e.clientX, look: look.tx, off: 0 };
    if (held.roll) { ray.ray.intersectPlane(rollPlane, hitPoint); held.off = hitPoint.x - roll.position.x; }
    el.style.cursor = 'grabbing';
  });
  el.addEventListener('pointermove', e => {
    if (!held) { el.style.cursor = onRoll(e) ? 'grab' : ''; return; }
    held.e = e;
    if (held.roll) return;
    look.tx = limit(held.look - (e.clientX - held.x) * perPixel());
    onPan();
  });
  const drop = () => { held = null; el.style.cursor = ''; };
  el.addEventListener('pointerup', drop);
  el.addEventListener('pointercancel', drop);
  el.addEventListener('wheel', e => { e.preventDefault(); look.tx = limit(look.tx + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * 0.012); onPan(); }, { passive: false });
  const perPixel = () => 2 * Math.tan(17 * Math.PI / 180) * 21 * far * camera.aspect / innerWidth;

  let lastX = LEAD;
  return {
    addCard,
    get narrow() { return narrow; },
    get pulling() { return !!held?.roll; },
    lookAt(d) { look.tx = limit(d * STEP); },
    pan(units) { look.tx = limit(look.tx + units); onPan(); },
    // live and head are in powers of ten; returns how fast the roll is moving
    frame(dt, live, head, calm) {
      if (held?.roll) {
        // Holding the roll near the edge of the screen keeps the mat moving
        const e = held.e.clientX / innerWidth * 2 - 1;
        if (Math.abs(e) > 0.72) look.tx = limit(look.tx + Math.sign(e) * (Math.abs(e) - 0.72) * 60 * dt);
        pullTo();
      }
      const x = head * STEP, r = 1.12 - 0.5 * head / END;
      tapes[0].constant = live * STEP;
      tapes[1].constant = x;
      roll.scale.set(r, r, 1);
      roll.position.set(x, r + 0.03, 0);
      roll.rotation.z -= (x - lastX) / r;
      const speed = Math.abs(x - lastX) / dt;
      lastX = x;
      cards.forEach(c => swing(c, dt));
      look.x += (look.tx - look.x) * (calm ? 1 : Math.min(1, dt * (held ? 14 : 5)));
      camera.position.set(look.x, 11.6 * far, 16 * far - 1);
      camera.lookAt(look.x, 0, narrow ? -0.5 : -1.9);
      lamp.position.set(look.x - 9, 17, 9);
      lamp.target.position.set(look.x, 0, -3);
      renderer.render(scene, camera);
      return speed;
    },
  };
}
