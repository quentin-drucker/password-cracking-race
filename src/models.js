// Paper models for the landmarks: folded, rolled and slotted together from colored card.
import * as THREE from 'three';

export const C = { yolk: '#f7cd46', pink: '#f0718f', blue: '#55aed6', white: '#fdf8ea', orange: '#f28c3a', mint: '#a5dcbd', lilac: '#b5a0e2', ink: '#143a36', red: '#d93a4a' };

export function canvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const grain = canvas(256, 256, (g, w, h) => {
  const d = g.createImageData(w, h);
  for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = 130 + Math.random() * 125; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
});
grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
grain.colorSpace = THREE.NoColorSpace;
export const paper = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.95, bumpMap: grain, bumpScale: 0.3, flatShading: true, side: THREE.DoubleSide, ...extra });
const mats = {};
const mat = c => mats[c] ??= paper(C[c]);

function mesh(geo, color, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat(color));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
const group = (...parts) => { const g = new THREE.Group(); g.add(...parts); return g; };
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
function cutout(points, depth = 0.05) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(points.map(p => new THREE.Vector2(...p))), { depth, bevelEnabled: false });
  return g.translate(0, 0, -depth / 2);
}
// A ball made of slotted discs, like a honeycomb party decoration
function ball(r, colors, slices = 16) {
  const g = new THREE.Group(), disc = new THREE.CircleGeometry(r, 40);
  for (let i = 0; i < slices; i++) {
    const m = mesh(disc, colors[i % colors.length]);
    m.rotation.y = i / slices * Math.PI;
    g.add(m);
  }
  return g;
}
const onStick = (thing, y) => { thing.position.y = y; return group(thing, mesh(new THREE.CylinderGeometry(0.04, 0.04, y, 6), 'white', 0, y / 2), mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.1, 12), 'white', 0, 0.05)); };

function pencil() {
  const g = group(mesh(new THREE.CylinderGeometry(0.17, 0.17, 1.9, 6), 'orange', 0, 0.4), mesh(new THREE.ConeGeometry(0.17, 0.42, 6), 'white', 0, 1.56), mesh(new THREE.ConeGeometry(0.07, 0.17, 6), 'ink', 0, 1.69),
    mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.2, 6), 'blue', 0, -0.62), mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.24, 6), 'pink', 0, -0.84));
  g.rotation.z = -1.35; g.position.y = 0.19;
  return group(g);
}
function door() {
  const leaf = group(mesh(box(1.1, 2.2, 0.06), 'pink', 0.55, 1.1), mesh(box(0.75, 0.7, 0.05), 'red', 0.55, 1.6, 0.03), mesh(box(0.75, 0.8, 0.05), 'red', 0.55, 0.6, 0.03), mesh(new THREE.IcosahedronGeometry(0.07), 'yolk', 0.98, 1.1, 0.08));
  leaf.position.x = -0.55; leaf.rotation.y = -0.5;
  return group(mesh(box(0.14, 2.4, 0.2), 'white', -0.65, 1.2), mesh(box(0.14, 2.4, 0.2), 'white', 0.65, 1.2), mesh(box(1.44, 0.14, 0.2), 'white', 0, 2.36), leaf);
}
function tower() {
  const side = [[-1.1, 0], [-0.75, 0], [-0.5, 0.75], [0.5, 0.75], [0.75, 0], [1.1, 0], [0.62, 1.15], [0.3, 2.3], [0.1, 3.8], [0, 4.6], [-0.1, 3.8], [-0.3, 2.3], [-0.62, 1.15]];
  const a = mesh(cutout(side), 'orange'), b = a.clone();
  b.rotation.y = Math.PI / 2;
  const g = group(a, b, mesh(box(1.45, 0.1, 1.45), 'yolk', 0, 1.15), mesh(box(0.8, 0.09, 0.8), 'yolk', 0, 2.3), mesh(box(0.34, 0.08, 0.34), 'yolk', 0, 3.7));
  g.rotation.y = 0.5;
  return group(g);
}
function mountain() {
  const g = new THREE.Group();
  for (const [x, z, r, h] of [[0, 0, 1.7, 3.3], [-1.3, 0.3, 1.1, 1.9], [1.3, 0.4, 1.15, 1.6]]) {
    const body = new THREE.ConeGeometry(r, h, 7, 5), p = body.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = Math.sin(p.getX(i) * 9.1 + p.getY(i) * 5.7 + p.getZ(i) * 7.3) * 0.13 * (p.getY(i) < h / 2 - 0.1 ? 1 : 0);
      p.setX(i, p.getX(i) * (1 + k)); p.setZ(i, p.getZ(i) * (1 + k));
    }
    const top = h * 0.34;
    g.add(mesh(body, 'lilac', x, h / 2, z), mesh(new THREE.ConeGeometry(r * 0.38, top, 7), 'white', x, h - top / 2 + 0.04, z));
  }
  return g;
}
function coast() {
  const g = new THREE.Group();
  [[-1.5, 1.5, 'blue'], [-1.1, 2.5, 'white'], [-0.7, 1.8, 'pink'], [-0.3, 1.2, 'blue']].forEach(([x, h, c], i) => g.add(mesh(box(0.36, h, 0.36), c, x, h / 2, (i % 2) * 0.35)));
  g.add(mesh(new THREE.ConeGeometry(0.12, 0.7, 4), 'white', -1.1, 2.85, 0.35));
  [[0.9, 1.9], [1.45, 1.4]].forEach(([x, h]) => {
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.08, h, 5), 'orange', x, h / 2));
    for (let i = 0; i < 6; i++) {
      const leaf = mesh(cutout([[0, 0], [0.3, 0.14], [0.75, -0.18], [0.3, 0]], 0.02), 'mint', x, h);
      leaf.rotation.y = i / 6 * Math.PI * 2;
      g.add(leaf);
    }
  });
  return g;
}
function earth() {
  const g = ball(1.25, ['blue', 'blue', 'mint'], 18);
  const ring = mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.26, 40, 1, true), 'yolk');
  ring.rotation.x = 0.3; ring.rotation.z = 0.2;
  g.add(ring);
  return onStick(g, 2.2);
}
function sun() {
  const g = ball(1.2, ['yolk', 'orange'], 16);
  for (let i = 0; i < 14; i++) {
    const a = i / 14 * Math.PI * 2, ray = mesh(new THREE.ConeGeometry(0.2, 0.7, 4), 'yolk', Math.cos(a) * 1.7, Math.sin(a) * 1.7);
    ray.rotation.z = a - Math.PI / 2;
    g.add(ray);
  }
  return onStick(g, 2.7);
}
function star() {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * Math.PI * 2 + Math.PI / 2, r = i % 2 ? 0.6 : 1.4; return [Math.cos(a) * r, Math.sin(a) * r]; });
  const a = mesh(cutout(pts, 0.06), 'red'), b = mesh(cutout(pts, 0.06), 'orange');
  b.rotation.y = Math.PI / 2; b.scale.setScalar(0.9);
  const g = group(a, b);
  g.rotation.y = 0.45;
  return onStick(g, 2.1);
}
function spiral(colors, r) {
  const g = new THREE.Group();
  for (let arm = 0; arm < 4; arm++) {
    const outer = [], inner = [];
    for (let i = 0; i <= 22; i++) {
      const t = i / 22, a = t * 3.6 + arm * Math.PI / 2, rad = 0.2 + t * r;
      outer.push([Math.cos(a) * rad, Math.sin(a) * rad]);
      inner.unshift([Math.cos(a - 0.5 * (1 - t)) * (rad - 0.06), Math.sin(a - 0.5 * (1 - t)) * (rad - 0.06)]);
    }
    g.add(mesh(cutout([...outer, ...inner], 0.05), colors[arm % colors.length], 0, 0, arm * 0.03));
  }
  g.add(ball(0.42, ['yolk', 'white'], 8));
  g.rotation.x = -0.75; g.rotation.z = 0.2;
  return onStick(group(g), 1.9);
}

export const MODELS = [
  pencil, door, tower, mountain, coast, earth,
  () => onStick(ball(1.05, ['white', 'white', 'lilac'], 18), 2.2),
  sun,
  () => onStick(ball(1.1, ['blue', 'lilac'], 18), 2),
  star,
  () => spiral(['lilac', 'white'], 1.7),
  () => spiral(['pink', 'orange'], 1.6),
  () => onStick(ball(1.9, ['lilac', 'pink', 'blue', 'yolk', 'mint'], 30), 2.5),
];
