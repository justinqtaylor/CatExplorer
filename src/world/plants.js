import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rng, TAU, lerp } from '../core/util.js';
import { leafTexture } from './textures.js';
import { seeThrough, swayMaterial } from './materials.js';

const V = THREE.Vector3, UP = new V(0, 1, 0);

function limb(a, b, ra, rb, sides, out) {
  // Start a little early so neighbouring segments overlap and no daylight shows at the joints
  a = a.clone().addScaledVector(new V().subVectors(b, a).normalize(), -ra * 0.4);
  const d = new V().subVectors(b, a), q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  const base = out.pos.length / 3, l = d.length(), p = new V(), n = new V();
  for (let j = 0; j < 2; j++) for (let i = 0; i <= sides; i++) {
    const t = (i / sides) * TAU, r = j ? rb : ra;
    n.set(Math.cos(t), 0, Math.sin(t)); p.copy(n).multiplyScalar(r).setY(j * l).applyQuaternion(q).add(a); n.applyQuaternion(q);
    out.pos.push(p.x, p.y, p.z); out.nor.push(n.x, n.y, n.z); out.uv.push((i / sides) * Math.max(1, Math.round(ra * 6)), (a.y + j * l) * 0.45);
  }
  for (let i = 0; i < sides; i++) { const k = base + i, m = k + sides + 1; out.idx.push(k, m, k + 1, k + 1, m, m + 1); }
}
const bag = () => ({ pos: [], nor: [], uv: [], idx: [] });
function geom(o) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(o.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(o.uv, 2));
  g.setIndex(o.idx); return g;
}
/** A card with normals that point out from the middle of the crown, so foliage shades as one soft volume. */
function card(c, size, center, R, out) {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(R.range(-1, 1), R() * TAU, R.range(-0.6, 0.6))), base = out.pos.length / 3, p = new V(), n = new V();
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    p.set(x * size / 2, y * size / 2, 0).applyQuaternion(q).add(c); n.subVectors(p, center).normalize(); n.y += 0.35; n.normalize();
    out.pos.push(p.x, p.y, p.z); out.nor.push(n.x, n.y, n.z); out.uv.push((x + 1) / 2, (y + 1) / 2);
  }
  out.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

/** Recursive tree. Returns wood and leaf geometry separately. */
export function treeGeometry(seed, { h = 7, r = 0.3, spread = 0.75, depth = 4, leafSize = 1.5, lean = 0, first = 0.33, cards = 3, windswept = 0, clear = -99 }) { // `clear`: no leaves on the trunk below this height
  const R = rng(seed), wood = bag(), leaf = bag(), tips = [];
  const grow = (a, dir, len, rad, d) => {
    let p = a.clone(), dr = dir.clone(), segs = d === depth ? 4 : 2, ra = rad;
    for (let i = 0; i < segs; i++) {
      dr.add(new V(R.range(-1, 1) * 0.16 + windswept * 0.07, 0.05, R.range(-1, 1) * 0.16)).normalize();
      const b = p.clone().addScaledVector(dr, len / segs), rb = ra * (d === depth ? 0.86 : 0.76);
      limb(p, b, i === 0 && d === depth ? ra * 1.45 : ra, rb, d > 2 ? 9 : 5, wood); p = b; ra = rb;
      if ((d <= 2 || (d === 3 && i === 1)) && p.y >= clear) tips.push(p.clone());
    }
    if (d <= 0) return;
    const n = d === depth ? 5 : 3;
    for (let i = 0; i < n; i++) {
      const t = (i / n) * TAU + R() * 1.3, out = new V(Math.cos(t), 0, Math.sin(t));
      const nd = dr.clone().multiplyScalar(i === 0 ? 1.1 : R.range(0.25, 0.95)).addScaledVector(out, spread * R.range(0.7, 1.25)); nd.x += windswept * 0.35; nd.normalize();
      grow(p, nd, len * R.range(0.6, 0.82), ra * 0.68, d - 1);
    }
  };
  grow(new V(0, -0.2, 0), new V(lean, 1, 0).normalize(), h * first, r, depth);
  const c = tips.reduce((s, p) => s.add(p), new V()).divideScalar(tips.length); c.y -= h * 0.12;
  tips.forEach((p) => { for (let i = 0; i < cards; i++) card(p.clone().add(new V(R.range(-0.5, 0.5), R.range(-0.4, 0.5), R.range(-0.5, 0.5)).multiplyScalar(leafSize * 0.6)), leafSize * R.range(0.75, 1.2), c, R, leaf); });
  return { wood: geom(wood), leaf: geom(leaf), tips };
}

export function bushGeometry(seed, { w = 1, h = 1, cards = 70, size = 0.7 }) {
  const R = rng(seed), leaf = bag(), c = new V(0, h * 0.25, 0);
  for (let i = 0; i < cards; i++) {
    const t = R() * TAU, u = R(), r = Math.sqrt(1 - u * u * 0.9) * R.range(0.65, 1);
    card(new V(Math.cos(t) * r * w * 0.5, u * h * 0.82 + size * 0.12, Math.sin(t) * r * w * 0.5), size * R.range(0.7, 1.2), c, R, leaf);
  }
  return geom(leaf);
}

export function leafMaterial(tex, key, sway = 0.02, glow = 1.6) {
  return seeThrough(swayMaterial(new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.75 }), sway, key, true, glow));
}

export const LEAVES = () => ({
  oak: leafTexture({ hue: 88, sat: 48, light: 30, leaf: 34, narrow: 0.55, count: 95, seed: 3 }),
  ash: leafTexture({ hue: 78, sat: 50, light: 36, leaf: 32, narrow: 0.32, count: 110, seed: 5 }),
  thorn: leafTexture({ hue: 94, sat: 42, light: 27, leaf: 24, narrow: 0.6, count: 120, blossom: '#fff6f2', blossoms: 34, seed: 7 }),
  gorse: leafTexture({ hue: 92, sat: 36, light: 22, leaf: 26, narrow: 0.14, count: 170, blossom: '#ffc400', blossoms: 60, seed: 9 }),
  fuchsia: leafTexture({ hue: 104, sat: 42, light: 25, leaf: 28, narrow: 0.45, count: 110, blossom: '#d3174f', blossoms: 30, seed: 11 }),
  heather: leafTexture({ hue: 90, sat: 26, light: 24, leaf: 18, narrow: 0.2, count: 160, blossom: '#a55aa8', blossoms: 75, seed: 13 }),
  rose: leafTexture({ hue: 108, sat: 40, light: 25, leaf: 28, narrow: 0.5, count: 90, blossom: '#e4567a', blossoms: 26, seed: 15 }),
});

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new V(), e = new THREE.Euler(), p = new V(), col = new THREE.Color();
/** items: [{x,y,z,s,ry,sy?,rx?,rz?,color?}] */
export function scatter(geo, mat, items, { cast = true, receive = true } = {}) {
  const m = new THREE.InstancedMesh(geo, mat, items.length);
  items.forEach((it, i) => {
    q.setFromEuler(e.set(it.rx || 0, it.ry || 0, it.rz || 0)); s.set(it.s * (it.sx || 1), it.s * (it.sy || 1), it.s * (it.sz || 1));
    m.setMatrixAt(i, m4.compose(p.set(it.x, it.y, it.z), q, s));
    if (it.color) m.setColorAt(i, col.set(it.color));
  });
  m.castShadow = cast; m.receiveShadow = receive; m.computeBoundingSphere();
  return m;
}
/** Scatter in map tiles so far-away groups can be culled. */
export function scatterTiled(geo, mat, items, tile, opts) {
  const g = new THREE.Group(), t = new Map();
  for (const it of items) { const k = Math.floor(it.x / tile) + ',' + Math.floor(it.z / tile); if (!t.has(k)) t.set(k, []); t.get(k).push(it); }
  t.forEach((list) => g.add(scatter(geo, mat, list, opts)));
  return g;
}

const paint = (g, c) => {
  const n = g.attributes.position.count, k = new THREE.Color(c), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = k.r; a[i * 3 + 1] = k.g; a[i * 3 + 2] = k.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g;
};
/** Little modelled wildflowers. */
export function flowerGeometries() {
  const stem = (h, c = 0x3f6b26) => { const g = new THREE.CylinderGeometry(0.004, 0.006, h, 4, 1, true); g.translate(0, h / 2, 0); return paint(g, c); };
  const petals = (n, r, w, h, tilt, c) => Array.from({ length: n }, (_, i) => {
    const g = new THREE.CircleGeometry(w, 6); g.scale(1, r / w / 2, 1); g.translate(0, r / 2, 0); g.rotateX(-Math.PI / 2 + tilt); g.rotateY((i / n) * TAU); g.translate(0, h, 0); return paint(g, c);
  });
  const dot = (r, h, c, sy = 0.6) => { const g = new THREE.SphereGeometry(r, 7, 5); g.scale(1, sy, 1); g.translate(0, h, 0); return paint(g, c); };
  const up = (g) => { const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { const v = new V().fromBufferAttribute(n, i).lerp(UP, 0.75).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; };
  const F = {
    daisy: [stem(0.2), ...petals(9, 0.042, 0.011, 0.2, 0.1, 0xffffff), dot(0.014, 0.204, 0xf2b705)],
    buttercup: [stem(0.26), ...petals(5, 0.032, 0.02, 0.26, 0.5, 0xffd21a), dot(0.009, 0.265, 0xd99a00)],
    poppy: [stem(0.3), ...petals(4, 0.055, 0.042, 0.3, 0.45, 0xe03018), dot(0.013, 0.308, 0x1a1210)],
    clover: [stem(0.16), ...petals(9, 0.024, 0.008, 0.155, 0.75, 0xc873b4), ...petals(8, 0.022, 0.007, 0.162, 1.1, 0xd992c8), dot(0.012, 0.17, 0xe6b4dc, 1)],
    foxglove: [stem(0.75, 0x4c7030), ...Array.from({ length: 16 }, (_, i) => {
      const g = new THREE.CylinderGeometry(0.009, 0.024 * lerp(1, 0.45, i / 16), 0.055 * lerp(1, 0.55, i / 16), 6, 1, true);
      g.translate(0, -0.03, 0); g.rotateZ(0.9); g.translate(0.014, 0.3 + i * 0.029, 0); g.rotateY(i * 2.4); return paint(g, i % 3 ? 0xb8479a : 0xcf6db4);
    })],
    cornflower: [stem(0.3), ...petals(8, 0.034, 0.012, 0.3, 0.55, 0x3f66e0), dot(0.01, 0.305, 0x5a3aa0)],
  };
  for (const k in F) F[k] = up(mergeGeometries(F[k]));
  return F;
}
