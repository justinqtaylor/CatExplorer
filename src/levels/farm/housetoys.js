import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, lerp, rng, smooth, TAU } from '../../core/util.js';
import { Kit, boxGeo } from '../../world/kit.js';
import { buildCreature } from '../../world/creature.js';
import { canvasTexture, softDot } from '../../world/textures.js';
import { Granny, STROKE } from '../../entities/granny.js';
import { Dog } from '../../entities/dog.js';
import { Toy, LapSeat } from '../toy.js';
import { HOUSE } from './cottage.js';
import { TOWER } from './tower.js';
import { PLACES, YARD_Y } from './layout.js';

const V = THREE.Vector3, Q = THREE.Quaternion, UP = new V(0, 1, 0), tmp = new V(), tmp2 = new V(), q0 = new Q(), rnd = (a, b) => a + (b - a) * Math.random(), H = HOUSE;
const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

// ---------------------------------------------------------------- the cottage door

/** Shut when the cat arrives. One good push and there is a whole house behind it. */
export class Doors extends Toy {
  constructor(level) { super(level, 'doors'); const k = level.cottage, x = (H.door[0] + H.door[1]) / 2; this.k = k; this.pos = k.world(x, 0.65, H.d / 2 + 0.05); this.t = -1; }
  markers() { return this.level.found.house ? [] : [{ pos: this.pos, label: 'A closed door' }]; }
  target(p) { return this.t < 0 && p.pos.distanceTo(this.pos) < 1.75 ? { pos: this.pos, label: 'Push the door', range: 1.75, weight: -0.6, act: () => { p.yaw = Math.atan2(this.pos.x - p.pos.x, this.pos.z - p.pos.z); p.swat(); this.open(); } } : null; }
  open() { if (this.t >= 0) return; this.t = 0; this.game.audio.thud(); this.game.audio.tone({ f: 420, f1: 240, t: 0.07, g: 0.12, type: 'square', delay: 0.3 }); [450, 850, 1350].forEach((ms) => setTimeout(() => this.game.audio.creak(), ms)); }
  update(dt) {
    const c = this.cat, k = this.k; if (this.t < 0) { if (c.lunging || c.speed > 6) { const q = this.level.local(k, c.pos); if (Math.abs(q.x - 0.4) < 0.5 && q.z > 2 && q.z < H.d / 2 + 0.3 && q.y < 1) this.open(); } return; } if (this.t > 4) return; this.t += dt; const t = this.t;
    // It gives a little, sticks, then swings right round
    k.leaves.forEach((g, i) => { const u = clamp((t - 0.45 - i * 0.12) / 1.7), e = 1 - (1 - u) ** 3 + Math.sin(u * Math.PI) * 0.05 * u; g.rotation.y = (t < 0.45 ? Math.sin(t * 26) * 0.035 * smooth(0.45, 0.1, t) + 0.03 : 0.03) + e * (g.userData.full - 0.03); });
    if (t > 0.75 && k.doorCol.on) { k.doorCol.on = false; k.doorBeam.visible = true; this.level.found.house = true; this.level.journal(); for (const y of [-0.45, 0.1, 0.7]) this.game.particles.dust(tmp.copy(this.pos).setY(this.pos.y + y), 4, [0.55, 0.47, 0.34]); this.game.hud.banner('Discovered', 'The Cottage', 'Somebody has the fire lit', 4); this.game.audio.gain(2); this.earn(5, 'No door should ever be closed', this.pos); }
  }
}

// ---------------------------------------------------------------- things that live on shelves

/** Glazes. The top fifth of each picture is the plain inside of the pot. */
function glaze(style) {
  return canvasTexture(512, 256, (g) => {
    const R = rng(style.length * 7 + 3), W = 512, y = (v) => 256 - v * 0.8 * 256, band = (v, w, c) => { g.fillStyle = c; g.fillRect(0, y(v) - w / 2, W, w); }, base = { blue: '#f3f1ea', brown: '#d9c4a0', green: '#2f6b52', cream: '#efe4c8', tin: '#7d2430' }[style]; g.fillStyle = base; g.fillRect(0, 0, W, 256);
    if (style === 'blue') { const c = '#2d4f9e'; band(0.1, 5, c); band(0.16, 2, c); band(0.93, 7, c); band(0.86, 2, c); for (let i = 0; i < 8; i++) { const cx = (i + 0.5) * 64, cy = y(0.5); g.strokeStyle = c; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 32, cy + 12); g.quadraticCurveTo(cx, cy - 26, cx + 32, cy + 12); g.stroke(); g.fillStyle = c; for (let p = 0; p < 6; p++) { const a = (p / 6) * TAU; g.beginPath(); g.ellipse(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9 - 4, 6, 3.4, a, 0, TAU); g.fill(); } g.fillStyle = '#d9a93a'; g.beginPath(); g.arc(cx, cy - 4, 3.6, 0, TAU); g.fill(); g.fillStyle = '#5f83c8'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(cx + s * 22, cy + 4, 8, 3, s * 0.7, 0, TAU); g.fill(); } } }
    if (style === 'brown') { g.fillStyle = '#6b3a1c'; g.beginPath(); g.moveTo(0, 0); g.lineTo(W, 0); g.lineTo(W, y(0.52)); for (let x = W; x >= 0; x -= 8) g.lineTo(x, y(0.52) + Math.sin((x / W) * TAU * 5) * 9 + Math.sin((x / W) * TAU * 13) * 5); g.fill(); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '40,20,8' : '255,225,170'},${R() * 0.25})`; g.fillRect(R() * W, R() * 256, 2, 2); } }
    if (style === 'green') { band(0.94, 9, '#d8a93e'); band(0.06, 8, '#d8a93e'); g.strokeStyle = '#d8a93e'; g.lineWidth = 5; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { const cx = (i + 0.5) * (W / 3), cy = y(0.48); for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU - 0.5; g.beginPath(); for (let t = 0; t <= 1; t += 0.05) { const r = 25 * (1 - t), b = t * 4.6; g.lineTo(cx + Math.cos(a) * 25 + Math.cos(a + Math.PI + b) * r, cy + Math.sin(a) * 25 + Math.sin(a + Math.PI + b) * r); } g.stroke(); } } for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${R() < 0.5 ? '10,40,28' : '150,220,180'},${R() * 0.22})`; g.fillRect(R() * W, R() * 256, 2, 3); } }
    if (style === 'cream') { band(0.9, 4, '#7a5a34'); band(0.84, 2, '#7a5a34'); band(0.12, 4, '#7a5a34'); g.fillStyle = '#5d7d3f'; for (let i = 0; i < 6; i++) { const cx = (i + 0.5) * (W / 6), cy = y(0.45); for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + (k - 1) * 1.9; g.beginPath(); g.arc(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9, 8, 0, TAU); g.fill(); } g.fillRect(cx - 1.5, cy + 6, 3, 20); } }
    if (style === 'tin') { band(0.94, 10, '#caa24a'); band(0.06, 10, '#caa24a'); for (let i = 0; i < 2; i++) { const cx = 128 + i * 256, cy = y(0.5); g.fillStyle = '#ead9ae'; g.beginPath(); g.ellipse(cx, cy, 82, 58, 0, 0, TAU); g.fill(); g.strokeStyle = '#caa24a'; g.lineWidth = 5; g.stroke(); g.fillStyle = '#5a1a22'; g.font = '700 50px Georgia'; g.textAlign = 'center'; g.fillText('TEA', cx, cy + 10); g.font = '600 17px Georgia'; g.fillText('FARMHOUSE BLEND', cx, cy + 32); } }
  });
}
const curve = (pts, n = 24) => new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))).getPoints(n), PLAIN = 0.93;
/** Thrown pot: outer wall, rim, and inside. `u0`/`len` cut a wedge out of it, `v0`/`v1` a ring. */
function thrown(pts, { wall = 0.0045, h, u0 = 0, len = TAU, v0 = 0, v1 = 1, seg = 32, inside = true, spout = 0 } = {}) {
  let out = curve(pts).filter((p) => p.y >= h * v0 - 1e-6 && p.y <= h * v1 + 1e-6); const prof = inside ? [new THREE.Vector2(0.0001, out[0].y), ...out, ...out.slice(3).reverse().map((p) => new THREE.Vector2(Math.max(0.001, p.x - wall), Math.max(p.y, h * v0 + wall))), new THREE.Vector2(0.0001, out[0].y + wall * 2)] : out, n = out.length;
  const g = new THREE.LatheGeometry(prof, seg, u0, len), p = g.attributes.position, uv = g.attributes.uv, m = prof.length; for (let i = 0; i < p.count; i++) { const j = i % m, o = !inside || (j > 0 && j <= n), a = Math.atan2(p.getX(i), p.getZ(i)); uv.setXY(i, (u0 + uv.getX(i) * len) / TAU, o ? (p.getY(i) / h) * 0.8 : PLAIN); if (spout) { const k = Math.max(0, 1 - Math.abs(a - Math.PI / 2) / 0.55) * smooth(0.72, 1, p.getY(i) / h); p.setX(i, p.getX(i) * (1 + k * spout)); p.setY(i, p.getY(i) + k * 0.012); } } if (spout) g.computeVertexNormals(); return g;
}
const tube = (pts, r, seg = 20) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new V(...p))), seg, r, 10), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, PLAIN); return g; };
const POTS = {
  cup: { h: 0.074, r: 0.05, pts: [[0.022, 0], [0.032, 0.005], [0.042, 0.034], [0.047, 0.074]], extra: () => tube([[-0.042, 0.06, 0], [-0.068, 0.058, 0], [-0.068, 0.03, 0], [-0.038, 0.022, 0]], 0.0045) },
  jug: { h: 0.235, r: 0.085, spout: 0.4, pts: [[0.045, 0], [0.056, 0.008], [0.079, 0.07], [0.07, 0.135], [0.045, 0.185], [0.049, 0.212], [0.059, 0.235]], extra: () => tube([[-0.054, 0.218, 0], [-0.1, 0.222, 0], [-0.118, 0.16, 0], [-0.074, 0.085, 0]], 0.0085) },
  keyjug: { h: 0.29, r: 0.11, spout: 0.4, pts: [[0.055, 0], [0.07, 0.01], [0.1, 0.09], [0.088, 0.17], [0.055, 0.228], [0.058, 0.26], [0.072, 0.29]], extra: () => tube([[-0.065, 0.27, 0], [-0.122, 0.275, 0], [-0.146, 0.2, 0], [-0.093, 0.11, 0]], 0.0105) },
  bowl: { h: 0.082, r: 0.105, pts: [[0.036, 0], [0.042, 0.008], [0.086, 0.042], [0.108, 0.082]] },
  vase: { h: 0.2, r: 0.055, pts: [[0.034, 0], [0.042, 0.01], [0.053, 0.06], [0.04, 0.12], [0.021, 0.165], [0.033, 0.2]] },
  teapot: { h: 0.128, r: 0.095, pts: [[0.042, 0], [0.056, 0.006], [0.091, 0.058], [0.08, 0.102], [0.044, 0.128]], extra: () => mergeGeometries([tube([[0.078, 0.045, 0], [0.12, 0.06, 0], [0.135, 0.105, 0], [0.16, 0.13, 0]], 0.0125), tube([[-0.07, 0.105, 0], [-0.13, 0.115, 0], [-0.135, 0.05, 0], [-0.082, 0.035, 0]], 0.0075), (() => { const g = new THREE.LatheGeometry(curve([[0.047, 0.126], [0.036, 0.142], [0.012, 0.15], [0.01, 0.158], [0.015, 0.168], [0.0001, 0.176]], 16), 24), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, PLAIN); return g; })()].map((g) => g.toNonIndexed())) },
  tin: { h: 0.14, r: 0.055, metal: true, pts: [[0.05, 0], [0.05, 0.02], [0.05, 0.07], [0.05, 0.12], [0.05, 0.14]], extra: () => { const g = new THREE.LatheGeometry([[0.0001, 0.148], [0.045, 0.148], [0.053, 0.143], [0.053, 0.122], [0.05, 0.12]].map((p) => new THREE.Vector2(...p)).reverse(), 32), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.756); return g; } },
};
const centred = (g, y = 0) => { g.computeBoundingBox(); const c = g.boundingBox.getCenter(new V()); if (!y) g.translate(-c.x, -c.y, -c.z); g.userData = { c }; return g; };
function potGeos(name) {
  const P = POTS[name], o = { h: P.h, spout: P.spout || 0 }, parts = [thrown(P.pts, o).toNonIndexed()], ex = P.extra?.(); if (ex) parts.push(ex.index ? ex.toNonIndexed() : ex); const whole = mergeGeometries(parts); whole.translate(0, -P.h / 2, 0);
  const shards = []; if (!P.metal) { const R = rng(name.length), rows = P.h > 0.15 ? [0, 0.34, 0.67, 1] : [0, 0.5, 1]; for (let r = 0; r < rows.length - 1; r++) { let a = R() * TAU; const n = 4 + (r % 2), end = a + TAU; for (let i = 0; i < n; i++) { const w = i === n - 1 ? end - a : (TAU / n) * R.range(0.75, 1.25); if (w > 0.15) shards.push(centred(thrown(P.pts, { ...o, u0: a % TAU, len: Math.min(w, TAU), v0: rows[r], v1: rows[r + 1], seg: 6, inside: false }))); a += w; } } if (P.extra) shards.push(centred(P.extra())); shards.forEach((s) => { s.userData.c.y -= P.h / 2; }); }
  return { whole, shards, h: P.h, r: P.r };
}

/** A pair of china spaniels, as found on every mantelpiece. */
const spaniel = () => buildCreature({ cell: 0.0062, k: 0.014, bones: { b: { pos: [0, 0, 0] } }, prims: [{ a: [0, 0.03, -0.012], b: [0, 0.092, 0.006], r: 0.035, r2: 0.027, bone: 'b' }, { a: [0, 0.135, 0.018], r: 0.027, bone: 'b' }, { a: [0, 0.127, 0.032], b: [0, 0.122, 0.05], r: 0.015, r2: 0.012, bone: 'b' }, ...[1, -1].flatMap((s) => [{ a: [s * 0.026, 0.145, 0.012], b: [s * 0.031, 0.105, 0.016], r: 0.0095, r2: 0.013, bone: 'b', k: 0.006 }, { a: [s * 0.017, 0.07, 0.025], b: [s * 0.018, 0.012, 0.036], r: 0.0115, r2: 0.0115, bone: 'b', k: 0.008 }, { a: [s * 0.032, 0.028, -0.014], b: [s * 0.034, 0.012, 0.024], r: 0.02, r2: 0.012, bone: 'b', k: 0.01 }]), { a: [0, 0.006, 0], r: 0.045, bone: 'b', sq: [1, 0.18, 1.05], k: 0.004 }],
  color: (x, y, z) => { if (y < 0.012) return [0.12, 0.3, 0.2]; const ax = Math.abs(x); if (ax > 0.022 && y > 0.095) return [0.42, 0.16, 0.05]; if (y > 0.1 && y < 0.108) return [0.8, 0.55, 0.14]; if (Math.hypot(ax - 0.0105, y - 0.141, z - 0.044) < 0.0052 || (z > 0.055 && y > 0.12)) return [0.02, 0.02, 0.02]; if (Math.hypot(ax - 0.03, y - 0.055, z + 0.02) < 0.017) return [0.42, 0.16, 0.05]; return [0.9, 0.88, 0.82]; } }).geo;

const book = (color, w, h, d) => {
  const spine = canvasTexture(64, 256, (g) => { g.fillStyle = color; g.fillRect(0, 0, 64, 256); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(0, 0, 7, 256); g.fillRect(57, 0, 7, 256); g.fillStyle = '#d9b45a'; for (const y of [18, 26, 78, 210, 232]) g.fillRect(8, y, 48, 3); g.save(); g.translate(32, 145); g.rotate(-Math.PI / 2); for (let i = -2; i < 3; i++) g.fillRect(i * 20 - 7, -5, 14, 9); g.restore(); }), page = canvasTexture(32, 32, (g) => { g.fillStyle = '#e8dcbc'; g.fillRect(0, 0, 32, 32); g.fillStyle = 'rgba(110,80,40,.28)'; for (let x = 0; x < 32; x += 3) g.fillRect(x, 0, 1, 32); });
  const S = (o) => new THREE.MeshStandardMaterial({ roughness: 0.75, envMapIntensity: 0.4, ...o }), c = S({ color }), p = S({ map: page }), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [c, c, p, p, S({ map: spine }), p]); return m;
};

/** Old gold key with a trefoil bow, lying along x. */
function makeKey(M) {
  const g = new THREE.Group(), k = new Kit(null), m = M.key; for (const [x, y] of [[-0.075, 0], [-0.052, 0.019], [-0.052, -0.019]]) k.add(m, new THREE.TorusGeometry(0.0155, 0.0046, 8, 22), x, y, 0); k.add(m, new THREE.CylinderGeometry(0.0055, 0.0055, 0.12, 12), 0.022, 0, 0, 0, 0, Math.PI / 2); for (const x of [-0.028, 0.052]) k.add(m, new THREE.TorusGeometry(0.0072, 0.0026, 6, 16), x, 0, 0, 0, Math.PI / 2); k.add(m, boxGeo(0.012, 0.034, 0.006), 0.074, -0.019, 0); k.add(m, boxGeo(0.009, 0.026, 0.006), 0.058, -0.015, 0); k.finish(g); return g;
}

const D = H.dresser, SURF = {
  shelf: { y: H.shelf.y, x0: H.shelf.x0, x1: H.shelf.x1, z0: -H.iz, z1: -H.iz + H.shelf.d, out: [[0, 1]] }, counter: { y: 0.96, x0: D.x - D.w / 2 - 0.04, x1: D.x + D.w / 2 + 0.04, z0: -H.iz, z1: -H.iz + 0.56, out: [[0, 1]] },
  low: { y: 1.35, x0: D.x - D.w / 2 + 0.05, x1: D.x + D.w / 2 - 0.05, z0: -H.iz, z1: -H.iz + 0.27, out: [[0, 1]] }, high: { y: 1.73, x0: D.x - D.w / 2 + 0.05, x1: D.x + D.w / 2 - 0.05, z0: -H.iz, z1: -H.iz + 0.27, out: [[0, 1]] },
  mantel: { y: 1.56, x0: -H.ix + 0.8, x1: -H.ix + 1.15, z0: -1.25, z1: 1.25, out: [[1, 0]] }, table: { y: H.table.y + 0.008, x0: H.table.x - 0.675, x1: H.table.x + 0.675, z0: H.table.z - 0.425, z1: H.table.z + 0.425, out: [[1, 0], [-1, 0], [0, 1], [0, -1]] },
};

/** Paw things toward the edge until they topple. Whatever is china breaks on the floor, never on the shelf. */
export class Shelves extends Toy {
  constructor(level) {
    super(level, 'shelves'); const M = level.M, k = level.cottage; this.k = k; this.list = []; this.shards = []; this.count = 0; this.rattle = 3;
    this.root = new THREE.Group(); this.root.position.set(k.o.x, k.o.y, k.o.z); this.root.rotation.y = k.yaw; level.scene.add(this.root);
    const mats = Object.fromEntries(['blue', 'brown', 'green', 'cream', 'tin'].map((s) => [s, new THREE.MeshStandardMaterial({ map: glaze(s), roughness: s === 'tin' ? 0.38 : 0.2, metalness: s === 'tin' ? 0.45 : 0, envMap: level.env, envMapIntensity: 0.6 })])), geos = {}, dogM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, envMap: level.env, envMapIntensity: 0.6 });
    const add = (surf, x, z, o) => { const S = SURF[surf], it = { surf: S, x, z, vx: 0, vz: 0, y: S.y + o.h / 2, wob: 0, wv: 0, state: 'up', yaw: 0, base: new Q(), ...o }; it.g.position.set(x, it.y, z); it.g.quaternion.setFromAxisAngle(UP, it.yaw).multiply(it.base); it.g.traverse((m) => { m.receiveShadow = true; }); this.root.add(it.g); this.list.push(it); return it; };
    const pot = (surf, x, z, kind, style, yaw = 0, o = {}) => { const G = (geos[kind] ||= potGeos(kind)), g = new THREE.Group(); g.add(new THREE.Mesh(G.whole, mats[style])); return add(surf, x, z, { g, h: G.h, r: G.r, yaw, kind, shards: G.shards, mat: mats[style], size: clamp(G.h * 3.6), metal: POTS[kind].metal, ...o }); };
    pot('shelf', -1.98, -2.19, 'jug', 'blue', 0.5); pot('shelf', -1.74, -2.17, 'cup', 'blue', 2.4); pot('shelf', -1.6, -2.21, 'cup', 'blue', 0.7); pot('shelf', -1.34, -2.18, 'teapot', 'brown', 0.35);
    [['#6d2b22', 0.036, 0.2, 0.14, -1.06], ['#27463a', 0.03, 0.215, 0.15, -1.018], ['#3a3f63', 0.042, 0.19, 0.135, -0.976]].forEach(([c, w, h, d, x]) => { const g = new THREE.Group(); g.add(book(c, w, h, d)); add('shelf', x, -2.2, { g, h, r: 0.04, soft: true, flatX: true, name: 'book' }); });
    pot('shelf', -0.7, -2.19, 'tin', 'tin', 0.4); pot('shelf', -0.5, -2.2, 'bowl', 'cream', 0.4).name = 'bowl'; pot('shelf', -0.14, -2.18, 'jug', 'brown', -0.4); pot('shelf', 0.1, -2.17, 'cup', 'cream', 1); { const v = pot('shelf', 0.34, -2.19, 'vase', 'cream', 0); this.#posy(v.g, 0.1); } pot('shelf', 0.62, -2.2, 'jug', 'blue', 2.6);
    for (const [x, y] of [[1.27, 2.8], [1.5, 0.3], [2.4, 2.9], [2.64, 0.2]]) pot('low', x, -2.2, 'cup', 'blue', y); pot('low', 1.95, -2.21, 'bowl', 'blue');
    const pp = curve([[0.0001, 0.006], [0.06, 0.005], [0.085, 0.009], [0.12, 0.02]], 14), plate = new THREE.LatheGeometry([...pp, ...pp.slice().reverse().map((p) => new THREE.Vector2(p.x, p.y - 0.006))], 40), planar = (g) => { const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getX(i) / 0.245, 0.5 - p.getZ(i) / 0.245); return g; }; planar(plate).translate(0, -0.01, 0); const pm = M.plate.clone(); pm.side = THREE.DoubleSide;
    const pieces = Array.from({ length: 7 }, (_, i) => { const w = TAU / 7, g = planar(new THREE.LatheGeometry(pp, 5, i * w, w)); centred(g); g.userData.c.y -= 0.01; return g; }), lean = new Q().setFromEuler(new THREE.Euler(Math.PI / 2 - 0.2, 0, 0)); for (const x of [1.24, 1.71, 2.19, 2.66]) { const g = new THREE.Group(); g.add(new THREE.Mesh(plate, pm)); add('high', x, -2.27, { g, h: 0.235, r: 0.05, base: lean, shards: pieces, mat: pm, size: 0.4, name: 'plate' }); }
    this.keyjug = pot('counter', 1.32, -2.0, 'keyjug', 'green', 0.3, { holds: 'key', name: 'rattling jug' }); pot('counter', 2.52, -1.98, 'teapot', 'blue', 2.9); pot('counter', 2.0, -1.99, 'cup', 'cream', 0.5);
    const sg = spaniel(), sh = 0.165; sg.translate(0, -sh / 2, 0); const bits = this.#chips(sg); for (const s of [-1, 1]) { const g = new THREE.Group(); g.add(new THREE.Mesh(sg, dogM)); add('mantel', -4.2, s * 0.62, { g, h: sh, r: 0.045, yaw: Math.PI / 2 + s * 0.35, shards: bits, mat: M.china, size: 0.25, name: 'china dog' }); }
    for (const z of [-1.02, 1.02]) { const g = new THREE.Group(), c = new THREE.LatheGeometry([[0.0001, 0], [0.05, 0.002], [0.045, 0.016], [0.014, 0.03], [0.02, 0.06], [0.011, 0.085], [0.014, 0.12], [0.03, 0.13], [0.018, 0.14], [0.018, 0.155], [0.0001, 0.155]].map((p) => new THREE.Vector2(...p)), 24), cn = new THREE.CylinderGeometry(0.0125, 0.0135, 0.1, 12); c.translate(0, -0.12, 0); cn.translate(0, 0.08, 0); g.add(new THREE.Mesh(c, M.brass), new THREE.Mesh(cn, M.cream)); add('mantel', -4.18, z, { g, h: 0.24, r: 0.045, metal: true, name: 'candlestick' }); }
    pot('mantel', -4.19, 0.32, 'cup', 'cream', 1.8); pot('mantel', -4.19, -0.33, 'tin', 'tin', 1.4); this.#clock(k, M);
    pot('table', 1.72, 1.2, 'cup', 'blue', 0.4); pot('table', 2.28, 1.24, 'cup', 'blue', 2.2); pot('table', 1.98, 0.78, 'jug', 'cream', -0.5); pot('table', 2.4, 0.86, 'bowl', 'brown');
    // One soft shadow under each thing, so nothing looks as if it floats
    this.blob = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softDot(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), this.list.length); this.blob.frustumCulled = false; this.blob.renderOrder = 1; this.root.add(this.blob); this.ob = new THREE.Object3D(); this.#blobs();
    this.key = makeKey(M); this.key.visible = false; this.key.scale.setScalar(1.35); this.root.add(this.key); this.keyState = 'jug'; this.kp = new V(); this.kv = new V();
    // Found on an earlier visit: the cat arrives with it, and the jug is only a jug
    if (this.game.pockets.has('key')) { this.keyState = 'mouth'; this.keyjug.holds = null; this.keyjug.name = 'jug'; this.root.remove(this.key); this.key.scale.setScalar(1); this.key.visible = true; level.hasKey = true; }
  }
  /** The key goes along with whichever cat is playing. */
  arrive(p) { if (this.keyState === 'mouth' && this.game.pockets.has('key')) p.model.carry(this.key); }
  #posy(g, y) { const L = this.level, R = rng(4); for (let i = 0; i < 9; i++) { const a = R() * TAU, r = 0.018 + R() * 0.05, h = 0.07 + R() * 0.07, st = new THREE.Mesh(new THREE.CylinderGeometry(0.0022, 0.0028, h, 4), L.green); st.position.set(Math.cos(a) * r * 0.5, y + h / 2, Math.sin(a) * r * 0.5); st.rotation.set(Math.sin(a) * r * 6, 0, -Math.cos(a) * r * 6); const f = new THREE.Mesh(L.petal, L.petalMats[i % 5]); f.position.set(Math.cos(a) * r, y + h, Math.sin(a) * r); f.rotation.set(Math.sin(a) * 0.8, a, -Math.cos(a) * 0.8); g.add(st, f); } }
  #chips(geo) { geo.computeBoundingBox(); const b = geo.boundingBox, R = rng(2); return Array.from({ length: 9 }, (_, i) => { const g = new THREE.SphereGeometry(0.03, 5, 4, i, 2.2, 0.6, 1.2); g.scale(R.range(0.6, 1.1), R.range(0.6, 1.1), 1); centred(g); g.userData.c.set(R.range(b.min.x, b.max.x) * 0.6, R.range(b.min.y, b.max.y) * 0.8, R.range(b.min.z, b.max.z) * 0.6); return g; }); }
  #clock(k, M) {
    const face = canvasTexture(256, 256, (g) => { g.fillStyle = '#f1e8d2'; g.fillRect(0, 0, 256, 256); g.translate(128, 128); g.fillStyle = '#2a2018'; g.font = '600 27px Georgia'; g.textAlign = 'center'; g.textBaseline = 'middle'; 'XII I II III IIII V VI VII VIII IX X XI'.split(' ').forEach((n, i) => { const a = (i / 12) * TAU; g.fillText(n, Math.sin(a) * 94, -Math.cos(a) * 94); }); g.lineWidth = 3; g.strokeStyle = '#2a2018'; g.beginPath(); g.arc(0, 0, 116, 0, TAU); g.stroke(); for (const [a, l, w] of [[1.9, 52, 7], [4.4, 82, 5]]) { g.save(); g.rotate(a); g.fillRect(-w / 2, -l, w, l + 12); g.restore(); } g.beginPath(); g.arc(0, 0, 7, 0, TAU); g.fill(); }), g = new THREE.Group(), c = new Kit(null);
    c.box(M.woodIn, 0.2, 0.03, 0.14, 0, 0, 0); c.box(M.woodIn, 0.17, 0.16, 0.11, 0, 0.03, 0); c.add(M.woodIn, new THREE.CylinderGeometry(0.085, 0.085, 0.11, 32, 1, false, -Math.PI / 2, Math.PI), 0, 0.19, 0, -Math.PI / 2); c.add(M.brass, new THREE.TorusGeometry(0.066, 0.006, 8, 36), 0, 0.165, 0.056); c.finish(g); const f = new THREE.Mesh(new THREE.CircleGeometry(0.064, 36), new THREE.MeshStandardMaterial({ map: face, roughness: 0.3, envMapIntensity: 0.4 })); f.position.set(0, 0.165, 0.057); g.add(f); g.position.set(-4.22, 1.56, 0); g.rotation.y = Math.PI / 2; this.root.add(g);
  }
  #blobs() { this.list.forEach((o, i) => { const on = o.state === 'up', b = this.ob; b.position.set(o.x, o.surf.y + 0.003, o.z); b.scale.setScalar(on ? o.r * 3.1 : 0); b.updateMatrix(); this.blob.setMatrixAt(i, b.matrix); }); this.blob.instanceMatrix.needsUpdate = true; }

  /** Cat position in the room's own coordinates. */
  local(p, out = tmp) { return out.copy(p).sub(this.root.position).applyAxisAngle(UP, -this.k.yaw); }
  markers() {
    const m = []; if (this.keyState === 'jug') m.push({ pos: this.root.localToWorld(tmp.set(this.keyjug.x, this.keyjug.y, this.keyjug.z)).clone(), label: 'This jug rattles' }); if (this.keyState === 'floor') return [{ pos: this.root.localToWorld(tmp.copy(this.kp)).clone(), label: 'A gold key!' }];
    return this.list.filter((o) => o.state === 'up' && !o.holds).slice(0, 12).map((o) => ({ pos: this.root.localToWorld(tmp.set(o.x, o.y, o.z)).clone(), label: 'Breakables' })).concat(m);
  }
  #reach(p) { const c = this.local(p.pos, tmp2); let best = null, bd = 0.98; if (Math.abs(c.x) > 6 || Math.abs(c.z) > 3.4) return null; const fx = Math.sin(p.yaw - this.k.yaw), fz = Math.cos(p.yaw - this.k.yaw); for (const o of this.list) { if (o.state !== 'up') continue; const up = o.surf.y - c.y; if (up > 0.82 || up < -0.3) continue; const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz), f = d > 0.05 ? (dx * fx + dz * fz) / d : 1, s = d * (1.35 - f * 0.35) + Math.max(0, up) * 0.15; if (d < 0.92 && s < bd) { bd = s; best = o; } } return best; }
  target(p) {
    if (this.keyState === 'floor') { const w = this.root.localToWorld(tmp.copy(this.kp)).clone(); if (p.pos.distanceTo(w) < 1.3) return { pos: w, label: 'Pick up the gold key', range: 1.3, weight: -1, act: () => this.#take() }; }
    const o = this.#reach(p); return o && { pos: this.root.localToWorld(tmp.set(o.x, o.y, o.z)).clone(), label: `Nudge the ${o.name || { keyjug: 'jug' }[o.kind] || o.kind}`, range: 1, act: () => this.nudge(o) };
  }
  /** Which way is off? Down on the floor a paw hooks things toward the cat; up on the shelf it pushes them away. */
  #way(o, c) { const S = o.surf; if (S.out.length === 1) return S.out[0]; const pull = c.y < S.y - 0.3 ? -1 : 1, dx = (o.x - c.x) * pull, dz = (o.z - c.z) * pull; let best = S.out[0], b = -9; for (const w of S.out) { const s = w[0] * dx + w[1] * dz; if (s > b) { b = s; best = w; } } return best; }
  nudge(o) {
    const p = this.cat, c = this.local(p.pos, tmp2), w = this.#way(o, c); p.yaw = Math.atan2(o.x - c.x, o.z - c.z) + this.k.yaw; p.swat(); const v = rnd(0.66, 0.8); o.vx = w[0] * v + rnd(-0.06, 0.06); o.vz = w[1] * v + rnd(-0.06, 0.06); o.way = w; o.wv += rnd(1.6, 2.4); if (o.metal || o.soft) this.game.audio.thud(); else { this.game.audio.tone({ f: rnd(1500, 2100) * (1.2 - o.size * 0.5), t: 0.14, g: 0.05, type: 'triangle' }); this.game.audio.hiss({ f0: 1500, t: 0.16, g: 0.03, q: 2 }); } if (o.holds) this.#shake();
  }
  #shake() { for (let i = 0; i < 3; i++) this.game.audio.tone({ f: 2300 + i * 240, t: 0.09, g: 0.035, type: 'triangle', delay: i * 0.07 }); }
  #take() { this.keyState = 'mouth'; this.root.remove(this.key); this.key.scale.setScalar(1); this.cat.model.carry(this.key); this.level.hasKey = true; this.level.beacon = null; this.game.audio.fanfare(); this.game.particles.sparkle(this.cat.pos, 40); this.level.journal(); this.game.found({ icon: 'key', title: 'You found a gold key!', text: 'It was hidden in the jug all along. It might fit the old round tower, out west past the sheep.', then: () => this.game.keep('key') }); }

  update(dt) {
    const p = this.cat, k = this.k, near = Math.hypot(p.pos.x - k.o.x, p.pos.z - k.o.z) < 14; if (!near && !this.busy) return; this.busy = 0; const c = this.local(p.pos, tmp2).clone(), ph = this.level.physics; let moved = false;
    for (const o of this.list) {
      if (o.state === 'gone') continue;
      if (o.state === 'up') {
        // Walking into something shoves it along
        const dx = o.x - c.x, dz = o.z - c.z, d = Math.hypot(dx, dz), R = o.r + 0.16; if (d < R && Math.abs(c.y - o.surf.y) < 0.22 && !p.host) { const w = this.#way(o, c), s = Math.max(0.35, p.speed * 0.8), nx = d ? dx / d : 1, nz = d ? dz / d : 0; o.x += nx * (R - d) * 0.6; o.z += nz * (R - d) * 0.6; o.vx = Math.max(-1.4, Math.min(1.4, nx * s * 0.6 + w[0] * s * 0.6)); o.vz = Math.max(-1.4, Math.min(1.4, nz * s * 0.6 + w[1] * s * 0.6)); o.wv += dt * 14; o.way = w; }
        const v = Math.hypot(o.vx, o.vz), S = o.surf; if (v > 0.001 || o.wob || o.wv) {
          moved = true; const dec = Math.max(0, v - 2.3 * dt) / (v || 1); o.vx *= dec; o.vz *= dec; o.x += o.vx * dt; o.z += o.vz * dt; o.wv += (-o.wob * 260 - o.wv * 5) * dt; o.wob += o.wv * dt; if (Math.abs(o.wob) < 0.002 && Math.abs(o.wv) < 0.03) o.wob = o.wv = 0;
          const open = (x, z) => S.out.some((w) => w[0] === x && w[1] === z), m = o.r * 0.9; if (!open(-1, 0)) o.x = Math.max(o.x, S.x0 + m); if (!open(1, 0)) o.x = Math.min(o.x, S.x1 - m); if (!open(0, -1)) o.z = Math.max(o.z, S.z0 + m * 0.6);
          const w = S.out.find((q) => (q[0] ? (q[0] > 0 ? o.x > S.x1 - o.r * 0.25 : o.x < S.x0 + o.r * 0.25) : q[1] > 0 ? o.z > S.z1 - o.r * 0.25 : o.z < S.z0 + o.r * 0.25)); if (w) this.#tip(o, w);
          const a = tmp.set(o.way?.[1] || 0, 0, -(o.way?.[0] || 1)); o.g.position.set(o.x, o.y, o.z); o.g.quaternion.setFromAxisAngle(a, o.wob).multiply(q0.setFromAxisAngle(UP, o.yaw)).multiply(o.base);
        } continue;
      }
      this.busy = 1;
      if (o.state === 'tip') {
        o.av += 11 * Math.sin(Math.max(0.12, o.a)) * dt; o.a += o.av * dt; q0.setFromAxisAngle(o.ax, o.a); o.g.position.copy(o.off).applyQuaternion(q0).add(o.edge); o.g.quaternion.copy(q0).multiply(o.q);
        if (o.a > 1.05) { o.state = 'fall'; o.from = o.surf.y; o.v = new V(o.w[0], 0, o.w[1]).multiplyScalar(0.55 + o.av * 0.06).setY(-0.5); o.v.x += rnd(-0.15, 0.15); o.v.z += rnd(-0.15, 0.15); o.g.traverse((m) => { m.castShadow = true; }); } continue;
      }
      if (o.state === 'fall') {
        o.v.y -= 13 * dt; o.g.position.addScaledVector(o.v, dt); q0.setFromAxisAngle(o.ax, o.av * dt); o.g.quaternion.premultiply(q0); const w = this.root.localToWorld(tmp.copy(o.g.position)), g = ph.ground(w.x, w.z, w.y + 0.02).y - k.o.y, low = o.flatX ? 0.03 : o.r * 0.9;
        if (o.g.position.y < g + low) { o.floor = g; if (o.shards) this.#break(o); else this.#bounce(o, g + low); } continue;
      }
      if (o.state === 'roll') { const s = Math.hypot(o.v.x, o.v.z); if (o.lie) { o.g.quaternion.slerp(o.lie, 1 - Math.exp(-11 * dt)); if (!o.flatX) { q0.setFromAxisAngle(tmp.set(o.v.z, 0, -o.v.x).normalize(), (s * dt) / o.r); if (s > 0.02) o.lie.premultiply(q0); } } const f = Math.max(0, s - (o.flatX ? 3 : 0.7) * dt) / (s || 1); o.v.x *= f; o.v.z *= f; o.g.position.x += o.v.x * dt; o.g.position.z += o.v.z * dt; const w = this.root.localToWorld(tmp.copy(o.g.position)), g = ph.ground(w.x, w.z, w.y + 0.05).y - k.o.y; o.v.y -= 13 * dt; o.g.position.y += o.v.y * dt; if (o.g.position.y < g + o.rest) { o.g.position.y = g + o.rest; o.v.y = o.v.y < -0.8 ? -o.v.y * 0.3 : 0; } if (s < 0.01 && (o.t += dt) > 1) o.state = 'gone'; if (Math.abs(o.g.position.x) > H.ix - 0.1 || Math.abs(o.g.position.z) > H.iz - 0.1) { o.v.x *= -0.4; o.v.z *= -0.4; o.g.position.x = clamp(o.g.position.x, -H.ix + 0.1, H.ix - 0.1); o.g.position.z = clamp(o.g.position.z, -H.iz + 0.1, H.iz - 0.1); } }
    }
    if (moved) this.#blobs(); this.#debris(dt, ph); this.#keyUpdate(dt, c, near);
  }
  #tip(o, w) { o.state = 'tip'; o.w = w; const S = o.surf; o.edge = new V(w[0] ? (w[0] > 0 ? S.x1 : S.x0) : o.x, S.y, w[1] ? (w[1] > 0 ? S.z1 : S.z0) : o.z); o.off = new V(o.x, o.y, o.z).sub(o.edge); o.ax = new V(w[1], 0, -w[0]); o.a = 0; o.av = 0.9 + Math.hypot(o.vx, o.vz); o.q = o.g.quaternion.clone(); this.game.audio.hiss({ f0: 1200, f1: 700, t: 0.18, g: 0.04, q: 2 }); }
  #score(o, label) { if (++this.count === this.list.length) this.game.award('shelves'); this.earn(o.shards ? 3 : 2, label, this.root.localToWorld(tmp.copy(o.g.position)).clone()); this.level.lap?.tut(o); }
  #break(o) {
    o.state = 'gone'; this.root.remove(o.g); this.game.audio.crash(o.size); const at = o.g.position, w = this.root.localToWorld(tmp.copy(at)).clone(); this.game.particles.dust(w, 9, [0.75, 0.72, 0.66]); if (o.kind === 'vase' || o.kind === 'teapot') this.game.particles.splash(w, 10);
    const M = (o.mat.userData.shard ||= (() => { const m = o.mat.clone(); m.side = THREE.DoubleSide; return m; })()); for (const g of o.shards) { const m = new THREE.Mesh(g, M), off = g.userData.c.clone().applyQuaternion(o.g.quaternion); m.position.copy(at).add(off); m.quaternion.copy(o.g.quaternion); m.receiveShadow = true; this.root.add(m); this.shards.push({ m, v: new V(o.v.x * 0.35 + off.x * 11 + rnd(-0.5, 0.5), rnd(0.7, 2.1), o.v.z * 0.35 + off.z * 11 + rnd(-0.5, 0.5)), ax: new V(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize(), sp: rnd(6, 16), n: g.userData.c.clone().setY(0).normalize(), t: 0, down: false }); }
    while (this.shards.length > 110) this.root.remove(this.shards.shift().m); if (o.holds) { this.keyState = 'drop'; this.kp.copy(at); this.kv.set(o.v.x * 0.5, 2.4, o.v.z * 0.5 + 0.3); this.key.visible = true; } this.#score(o, o.holds ? 'Something was inside!' : ['Oops. It just fell.', 'It was like that already.', 'Gravity!', 'Nobody saw that.', 'It was in the way.'][this.count % 5]);
  }
  #bounce(o, y) {
    o.state = 'roll'; o.t = 0; o.rest = y - o.floor; o.g.position.y = y; const s = Math.hypot(o.v.x, o.v.z) || 1; if (o.flatX) { o.lie = new Q().setFromUnitVectors(new V(1, 0, 0), UP).premultiply(new Q().setFromAxisAngle(UP, rnd(-0.6, 0.6))); this.game.audio.thud(); } else { o.lie = new Q().setFromUnitVectors(UP, tmp.set(o.v.z / s, 0, -o.v.x / s)); this.game.audio.clang(); } o.v.y = 1.1; o.v.x *= 1.3; o.v.z *= 1.3; this.#score(o, o.flatX ? 'A gripping read' : 'Clang!');
  }
  #debris(dt, ph) {
    for (const s of this.shards) { if (s.t > 3) continue; s.t += dt; this.busy = 1; s.v.y -= 13 * dt; s.m.position.addScaledVector(s.v, dt); if (!s.down) { q0.setFromAxisAngle(s.ax, s.sp * dt); s.m.quaternion.premultiply(q0); } else s.m.quaternion.slerp(s.lie, 1 - Math.exp(-14 * dt)); const w = this.root.localToWorld(tmp.copy(s.m.position)), g = ph.ground(w.x, w.z, w.y + 0.08).y - this.k.o.y + 0.008; if (s.m.position.y < g) { s.m.position.y = g; if (!s.down) { s.down = true; s.lie = new Q().setFromUnitVectors(s.n.lengthSq() ? s.n : UP, tmp.set(0, Math.random() < 0.7 ? 1 : -1, 0)).premultiply(new Q().setFromAxisAngle(UP, rnd(0, TAU))); } s.v.y *= -0.28; if (Math.abs(s.v.y) < 0.3) s.v.y = 0; s.v.x *= 0.55; s.v.z *= 0.55; } s.m.position.x = clamp(s.m.position.x, -H.ix + 0.05, H.ix - 0.05); s.m.position.z = clamp(s.m.position.z, -H.iz + 0.05, H.iz - 0.05); }
  }
  #keyUpdate(dt, c, near) {
    if (this.keyState === 'jug' && near) { this.rattle -= dt; if (this.rattle < 0) { this.rattle = rnd(3.5, 6); const o = this.keyjug; if (o.state === 'up' && Math.hypot(o.x - c.x, o.z - c.z) < 4 && Math.abs(c.z) < H.iz) { this.#shake(); o.wv += 1.1; if (Math.hypot(o.x - c.x, o.z - c.z) < 3.2) this.game.hud.pop(0, 'rattle, rattle', this.root.localToWorld(tmp.set(o.x, o.y - 0.35, o.z))); if (!this.told) { this.told = true; this.game.hud.hint('That green jug is rattling. There is something inside it.', 5); } this.game.particles.sparkle(this.root.localToWorld(tmp.set(o.x, o.y + 0.14, o.z)), 3, [2.2, 1.7, 0.6], 0.25); } } }
    if (this.keyState === 'drop') { this.busy = 1; this.kv.y -= 11 * dt; this.kp.addScaledVector(this.kv, dt); this.key.rotation.x += 9 * dt; this.key.rotation.y += 4 * dt; if (this.kp.y < H.floor + 0.012) { this.kp.y = H.floor + 0.012; if (this.kv.y < -1.2) { this.kv.y *= -0.35; this.kv.x *= 0.5; this.kv.z *= 0.5; this.game.audio.tone({ f: 2500, t: 0.25, g: 0.06, type: 'triangle', wet: 1 }); } else { this.keyState = 'floor'; this.key.rotation.set(Math.PI / 2, 0, 0.4); this.level.beacon = { pos: this.root.localToWorld(tmp.copy(this.kp)).clone(), label: 'A gold key!' }; this.game.audio.gain(4); this.game.hud.hint('Something fell out of the jug. Go and get it!', 5); } } this.key.position.copy(this.kp); }
    if (this.keyState === 'floor') { if (Math.random() < dt * 9) this.game.particles.sparkle(this.root.localToWorld(tmp.copy(this.kp)), 1, [2.6, 2, 0.7], 0.7); if (Math.hypot(c.x - this.kp.x, c.z - this.kp.z) < 0.3 && Math.abs(c.y - this.kp.y) < 0.3) this.#take(); }
  }
}

// ---------------------------------------------------------------- high places

export class Heights extends Toy {
  constructor(level) {
    super(level, 'high'); const k = level.cottage, b = level.barn; this.t = 0; this.done = new Set(); const y = YARD_Y;
    this.spots = [{ n: 'Top beam of the house', p: 6, pos: k.world(0.35, H.beamY, 0), on: (c) => c.surface === H.topBeam }, { n: 'On top of the dresser', p: 4, pos: k.world(D.x, 2.18, -H.iz + 0.2), on: (c) => c.surface === H.dresserTop }, { n: 'The barn rafters', p: 4, pos: b.world(-1, 4.47, 0), on: (c) => c.pos.y > y + 4.2 && c.pos.y < y + 4.7 && Math.abs(level.local(b, c.pos).x) < 6.4 && Math.abs(level.local(b, c.pos).z) < 0.4 }, { n: 'The ridge of the thatch', p: 4, pos: k.world(0, H.ridge + 0.3, 0), on: (c) => c.pos.y > y + H.ridge - 0.1 && Math.abs(level.local(k, c.pos).z) < 0.5 && Math.abs(level.local(k, c.pos).x) < 6 }, { n: 'Top of the tower stair', p: 4, pos: null, on: (c) => level.towerOpen && flat(c.pos, PLACES.tower) < TOWER.r && c.pos.y > level.tower.o.y + TOWER.floor - 0.1 }];
  }
  markers() { return this.spots.filter((s, i) => s.pos && !this.done.has(s) && (i > 1 || this.level.found.house)).map((s) => ({ pos: s.pos, label: 'A high place' })); }
  update(dt) { const c = this.cat; if (!c.grounded || c.host) { this.t = 0; return; } const s = this.spots.find((q) => !this.done.has(q) && q.on(c)); this.t = s ? this.t + dt : 0; if (this.t > 0.35) { this.t = 0; this.done.add(s); c.happy = 2.5; this.game.audio.trill(); this.earn(s.p, s.n, c.pos); } }
}

// ---------------------------------------------------------------- the old lady

const KIND = ['Good kitty.', 'Ah, you\u2019re a grand wee thing, so you are.', 'Warm yourself there by the fire, pet.', 'Good kitty. Aren\u2019t you the great company?'];
const CROSS = ['Ah now! Mind the good china.', 'That was my mother\u2019s, you little rascal.', 'Would you ever get down out of that!', 'Well. I never liked that one anyway.'];

export class Lap extends LapSeat {
  constructor(level) {
    super(level, 'lap'); level.lap = this; const k = level.cottage, C = H.chair, M = level.M; this.g = new Granny(M, level.env); this.g.group.position.copy(k.world(C.x, H.floor, C.z)); this.yaw = k.yaw + C.yaw; this.g.group.rotation.y = this.yaw; level.scene.add(this.g.group); this.g.group.updateMatrixWorld(true); this.g.group.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    k.solid(0.66, 0.6, C.x - Math.sin(C.yaw) * 0.12, C.z - Math.cos(C.yaw) * 0.12, 1.5, 0, C.yaw, 'nocam'); this.knees = k.solid(0.42, 0.34, C.x + Math.sin(C.yaw) * 0.36, C.z + Math.cos(C.yaw) * 0.36, 0.76, 0, C.yaw, 'nocam'); this.g.lap(this.pos); this.secs = STROKE; this.words = { first: KIND[0], more: KIND.slice(1), done: 'There now. Off you go, and mind yourself.' }; this.cross = 0; this.view = { yaw: this.yaw + 0.62, pitch: 0.2, dist: 2.35, dip: 0.42, look: k.world(C.x + Math.sin(C.yaw) * 0.2, 1.05, C.z + Math.cos(C.yaw) * 0.2) };
  }
  speak(text) { this.talk = Math.max(1.4, this.game.audio.murmur(text)); if (!this.game.audio.ctx) this.talk = 2; this.game.hud.say('The Old Lady', text, this.talk + 2.6); this.gap = this.talk + 5; }
  /** She has opinions about the crockery. */
  tut(o) { if (this.gap > 0 || this.cat.host || !o.shards || o.holds) return; this.speak(CROSS[this.cross++ % CROSS.length]); this.gap = 14; }
  markers() { return [{ pos: tmp.copy(this.pos).setY(this.pos.y + 0.3).clone(), label: 'A warm lap' }]; }
  target(p) { return this.wait > 0 || p.pos.distanceTo(this.pos) > 1.75 ? null : { pos: this.pos, label: 'Curl up on her lap', range: 1.75, weight: -0.2, act: () => this.sit(p) }; }
  update(dt) {
    const p = this.cat, d = p.pos.distanceTo(this.pos), k = this.level.cottage, near = d < 26; this.g.group.visible = d < 60; this.talk -= dt; this.gap -= dt; this.wait = Math.max(0, (this.wait || 0) - dt); if (!near) return;
    // Landing on her lap counts as asking for it
    if (!p.host && p.lastLanding?.col === this.knees && !this.wait) this.sit(p); const inn = this.level.room.house > 0.5; if (inn && !this.met && !p.host) { this.met = true; if (this.gap <= 0) this.speak('Well now, who taught you to open doors? Come in to the fire, pet.'); }
    this.g.update(dt, { cat: inn ? tmp.copy(p.pos).setY(p.pos.y + 0.4) : null, lap: !!this.on, back: 0.2, talk: this.talk > 0 });
  }
}

// ---------------------------------------------------------------- the dog

export class DogTail extends Toy {
  constructor(level) {
    super(level, 'dog'); const c = level.cottage, b = level.barn; this.dog = new Dog(); this.pos = new V(); this.v = 0; level.dog = this; level.scene.add(this.dog.group); const hub = [1, 6], xz = (w) => [w.x, w.z], door = [xz(c.world(0.4, 0, 1.0)), xz(c.world(0.4, 0, 3.9))];
    this.spots = [{ at: xz(c.world(-3.4, 0, 4.7)), yaw: c.yaw + 1.9, way: [hub] }, { at: xz(c.world(-2.7, 0, 1.1)), yaw: c.yaw - 1.2, way: [xz(c.world(-1.2, 0, 0.9)), ...door, hub] }, { at: xz(b.world(-0.6, 0, 6.6)), yaw: b.yaw + 1.2, way: [hub] }]; this.i = 0; const s = this.spots[0]; this.pos.set(s.at[0], 0, s.at[1]); this.yaw = s.yaw; this.state = 'sleep'; this.t = 0; this.path = []; this.tip = new V(); this.#ground();
  }
  #ground() { this.pos.y = this.level.physics.ground(this.pos.x, this.pos.z, this.pos.y + 0.6 || 99).y; }
  markers() { return [{ pos: tmp.copy(this.pos).setY(this.pos.y + 0.6).clone(), label: this.state === 'sleep' ? 'Sleeping dog' : 'Dog' }]; }
  target(p) { if (this.state !== 'sleep' || p.pos.distanceTo(this.tip) > 3.2) return null; return { pos: this.tip, label: 'Pounce on the dog\u2019s tail', range: 3.2, pounce: true, weight: -0.3 }; }
  #startle() {
    const s = this.spots[this.i]; this.state = 'leap'; this.t = 0.55; this.vy = 4.4; this.path = [...s.way, [-9, 11.5], [-22, 8.5]]; this.game.audio.yelp(); this.game.particles.dust(this.pos, 16, [0.5, 0.45, 0.35]); this.game.particles.sparkle(this.tip, 14); this.cat.happy = 2; this.game.rig.shake = 0.3; this.earn(8, 'Got the tail! Off goes the dog', this.tip);
  }
  #run(dt, speed) {
    const [x, z] = this.path[0], d = Math.hypot(x - this.pos.x, z - this.pos.z); if (d < 0.7) { this.path.shift(); this.stuck = 0; if (!this.path.length) return true; } const a = Math.atan2(x - this.pos.x, z - this.pos.z) + (this.dodge || 0); this.yaw = dampAngle(this.yaw, a, 9, dt); this.v = damp(this.v, speed, 5, dt); const ox = this.pos.x, oz = this.pos.z; this.pos.x += Math.sin(this.yaw) * this.v * dt; this.pos.z += Math.cos(this.yaw) * this.v * dt; this.level.physics.resolve(this.pos, 0.2, 0.7, 0.35); const went = Math.hypot(this.pos.x - ox, this.pos.z - oz); this.stuck = went < this.v * dt * 0.3 ? (this.stuck || 0) + dt : Math.max(0, (this.stuck || 0) - dt); this.dodge = this.stuck > 0.25 ? (Math.floor(this.stuck * 1.6) % 2 ? 1.1 : -1.1) : 0; if (this.stuck > 5) { this.pos.x = x; this.pos.z = z; this.stuck = 0; } this.#ground(); return false;
  }
  update(dt) {
    const c = this.cat, d = c.pos.distanceTo(this.pos), g = this.dog, A = this.game.audio; if (d > 90 && this.state === 'sleep') return; let pose = 'sleep', look = 0; this.t -= dt; const at = () => { const a = Math.atan2(c.pos.x - this.pos.x, c.pos.z - this.pos.z) - this.yaw; return clamp(Math.atan2(Math.sin(a), Math.cos(a)), -1.2, 1.2); };
    if (this.state === 'sleep') {
      this.v = 0; if (d < 2.4 && c.speed > 6) this.t = 2.5; pose = this.t > 0 ? 'rest' : 'sleep'; if (this.t > 0) look = at() * 0.8; if (Math.random() < dt * 0.35 && d < 12) this.game.particles.emit({ x: this.pos.x + Math.sin(this.yaw) * 0.6, y: this.pos.y + 0.45, z: this.pos.z + Math.cos(this.yaw) * 0.6, vx: 0.1, vy: 0.3, life: 2.4, size: 0.05, grow: 0.03, r: 1.2, gr: 1.2, b: 1.3, a: 0.45 });
      if ((c.lunging || c.swatT > 0) && [0.6, 0.8, 1].some((k) => c.front(tmp).distanceTo(g.tail(tmp2, k)) < 0.52)) this.#startle();
      // The cat walks around the dog, not through it
      if (!c.host && Math.abs(c.pos.y - this.pos.y) < 0.35) for (const o of [0.25, -0.1]) { const x = this.pos.x + Math.sin(this.yaw) * o, z = this.pos.z + Math.cos(this.yaw) * o, q = Math.hypot(c.pos.x - x, c.pos.z - z); if (q < 0.36 && q > 0) { c.pos.x += ((c.pos.x - x) / q) * (0.36 - q); c.pos.z += ((c.pos.z - z) / q) * (0.36 - q); } }
    } else if (this.state === 'leap') { pose = 'leap'; this.vy -= 15 * dt; this.pos.y += this.vy * dt; const y = this.pos.y; this.#ground(); const gy = this.pos.y; if (y > gy) this.pos.y = y; else if (this.t < 0.2) { this.state = 'bolt'; this.t = 14; this.woof = 0.5; } const [x, z] = this.path[0]; this.yaw = dampAngle(this.yaw, Math.atan2(x - this.pos.x, z - this.pos.z), 5, dt); }
    else if (this.state === 'bolt') { pose = 'run'; if (Math.random() < dt * 14 && this.v > 5) this.game.particles.dust(this.pos, 1); if ((this.woof -= dt) < 0) { this.woof = rnd(0.5, 1.1); if (d < 45) A.bark(rnd(0.95, 1.2)); } if (this.#run(dt, 9.2) || this.t < 0) { this.state = 'sulk'; this.t = 11; this.woof = 2; } }
    else if (this.state === 'sulk') { this.v = damp(this.v, 0, 6, dt); pose = this.v > 0.4 ? 'stand' : 'sit'; const a = at(); look = a; if (Math.abs(a) > 0.9) this.yaw += a * dt * 1.5; if ((this.woof -= dt) < 0) { this.woof = 99; if (d < 40) { A.bark(0.85); setTimeout(() => A.bark(0.8), 240); } } if (this.t < 0) { this.i = (this.i + 1) % this.spots.length; if (this.i === 1 && !this.level.found.house) this.i = 2; const s = this.spots[this.i]; this.path = [[-9, 11.5], ...s.way.slice().reverse(), s.at]; this.state = 'trot'; this.t = 60; } }
    else if (this.state === 'trot') { pose = 'stand'; if (this.#run(dt, 2.5) || this.t < 0) { this.state = 'settle'; this.t = 1.6; } }
    else { const s = this.spots[this.i]; this.v = damp(this.v, 0, 8, dt); pose = this.t > 0.7 ? 'stand' : 'sleep'; this.yaw = dampAngle(this.yaw, s.yaw, 3, dt); this.pos.x = damp(this.pos.x, s.at[0], 3, dt); this.pos.z = damp(this.pos.z, s.at[1], 3, dt); this.#ground(); if (this.t < 0) { this.state = 'sleep'; this.t = 0; } }
    g.animate(dt, pose, this.v, look); g.group.position.copy(this.pos); g.group.rotation.y = this.yaw; g.group.updateMatrixWorld(); g.tail(this.tip, 0.8);
  }
}

// ---------------------------------------------------------------- the tower

export class Tower extends Toy {
  constructor(level) {
    super(level, 'tower'); this.door = level.towerDoor; this.swing = 0; this.state = 'shut'; this.lid = 0; const M = level.M, k = level.tower, a = TOWER.chest.a, r = TOWER.chest.r, w = 0.66, d = 0.42, h = 0.3; this.k = k;
    const g = (this.chest = new THREE.Group()), b = new Kit(null); g.position.copy(k.world(Math.cos(a) * r, TOWER.floor, Math.sin(a) * r)); g.rotation.y = Math.atan2(-Math.cos(a), -Math.sin(a)); level.scene.add(g); const o = { solid: false };
    b.box(M.woodIn, w, h, 0.03, 0, 0.03, d / 2 - 0.015, o); b.box(M.woodIn, w, h, 0.03, 0, 0.03, -d / 2 + 0.015, o); for (const s of [-1, 1]) b.box(M.woodIn, 0.03, h, d, s * (w / 2 - 0.015), 0.03, 0, o); b.box(M.woodIn, w, 0.03, d, 0, 0.03, 0, o); for (const x of [-0.24, 0.24]) for (const e of [-1, 1]) b.box(M.brass, 0.05, h + 0.004, 0.012, x, 0.03, e * (d / 2 + 0.002), o); for (const y of [0.03, h - 0.005]) for (const e of [-1, 1]) { b.box(M.brass, w + 0.012, 0.035, 0.026, 0, y, e * (d / 2 - 0.007), o); b.box(M.brass, 0.026, 0.035, d + 0.012, e * (w / 2 - 0.007), y, 0, o); } for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) b.add(M.brass, new THREE.SphereGeometry(0.032, 12, 10), x * 0.96, 0.02, z * 0.96); for (const s of [-1, 1]) b.add(M.black, new THREE.TorusGeometry(0.05, 0.009, 8, 20, Math.PI), s * (w / 2 + 0.016), 0.17, 0, 0, Math.PI / 2, Math.PI); b.finish(g);
    // Red cloth under the treasure
    const lin = new THREE.Mesh(new THREE.BoxGeometry(w - 0.055, 0.02, d - 0.055), M.cushion); lin.position.y = h - 0.07; g.add(lin);
    const L = (this.lidG = new THREE.Group()), l = new Kit(null), R = d / 2; L.position.set(0, h + 0.03, -d / 2); g.add(L); const arch = (rr, ww, m, x = 0) => l.add(m, new THREE.CylinderGeometry(rr, rr, ww, 28, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), x, 0, R); arch(R, w, M.woodIn); for (const x of [-0.24, 0, 0.24]) arch(R + 0.007, 0.05, M.brass, x); l.box(M.woodIn, w, 0.012, d, 0, -0.006, R, o); l.box(M.brass, 0.1, 0.13, 0.02, 0, -0.085, d + 0.006, o); l.add(M.black, new THREE.CylinderGeometry(0.011, 0.011, 0.01, 12), 0, -0.03, d + 0.018, Math.PI / 2); l.finish(L);
    // Coins, cups, and the collar on top
    const N = 150, coin = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.021, 0.021, 0.0045, 18), M.gold, N), ob = new THREE.Object3D(), rr = rng(6); for (let i = 0; i < N; i++) { const x = rr.range(-1, 1) * (w / 2 - 0.06), z = rr.range(-1, 1) * (d / 2 - 0.06), heap = 0.075 * (1 - (x / 0.33) ** 2) * (1 - (z / 0.21) ** 2); ob.position.set(x, h - 0.055 + rr() * heap, z); ob.rotation.set(rr.range(-0.7, 0.7), rr() * TAU, rr.range(-0.7, 0.7)); ob.updateMatrix(); coin.setMatrixAt(i, ob.matrix); } g.add(coin); const gem = [0xc0203a, 0x1d8f5a, 0x2b52c4].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.05, emissive: color, emissiveIntensity: 0.35, envMap: level.env })); for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.016), gem[i % 3]); m.position.set(rr.range(-0.24, 0.24), h + 0.015, rr.range(-0.12, 0.12)); m.rotation.set(rr() * 3, rr() * 3, 0); g.add(m); }
    const c = (this.collar = new THREE.Group()), t = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 40, 1, true), M.gold.clone()); t.material.side = THREE.DoubleSide; c.add(t); for (const y of [-0.01, 0.01]) { const e = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.0028, 8, 40).rotateX(Math.PI / 2), M.gold); e.position.y = y; c.add(e); } const bell = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 16, 12), M.gold); bell.position.set(0, -0.022, 0.08); c.add(bell); c.position.set(0, h + 0.055, 0.02); c.rotation.x = 0.35; if (this.game.collar) this.collar = null; else g.add(c);
    k.solid(w, d, Math.cos(a) * r, Math.sin(a) * r, TOWER.floor + h + 0.2, TOWER.floor, g.rotation.y, 'nocam'); this.cp = g.position.clone().setY(g.position.y + 0.35); g.traverse((m) => { m.castShadow = m.receiveShadow = true; });
  }
  markers() { return this.state === 'shut' ? [{ pos: this.door.pos, label: this.level.hasKey ? 'Your key fits here' : 'Locked tower' }] : this.state === 'open' ? [{ pos: this.cp, label: 'Treasure chest' }] : []; }
  target(p) {
    if (this.state === 'shut' && p.pos.distanceTo(this.door.pos) < 1.9) return this.level.hasKey ? { pos: this.door.pos, label: 'Unlock the tower', range: 1.9, weight: -1, act: () => this.#unlock() } : { pos: this.door.pos, label: 'Try the door', range: 1.9, act: () => { p.swat(); this.game.audio.thud(); this.game.audio.clang(); this.game.hud.hint('Locked. The key must be in the house, somewhere it might rattle.', 5); } };
    if (this.state === 'open' && p.grounded && p.pos.distanceTo(this.cp) < 1.35) return { pos: this.cp, label: 'Open the chest', range: 1.35, weight: -1, act: () => this.#treasure() }; return null;
  }
  #unlock() {
    const p = this.cat, key = p.model.held; this.state = 'turning'; this.t = 0; p.yaw = Math.atan2(this.door.pos.x - p.pos.x, this.door.pos.z + 1 - p.pos.z); p.swat(); p.model.carry(null); this.game.lose('key'); this.key = key; if (key) { key.position.set(1.02, 0.79, -0.13); key.rotation.set(0, -Math.PI / 2, 0); this.door.hinge.add(key); } this.game.audio.hiss({ f0: 2600, t: 0.05, g: 0.12 }); this.game.audio.tone({ f: 900, f1: 500, t: 0.09, g: 0.12, type: 'square', delay: 0.55 }); this.level.activities.find((a) => a.id === 'doors') && this.game.fulfill('doors', 5, 'It fits!', this.door.pos);
  }
  #treasure() { this.state = 'lifting'; this.t = 0; this.cat.swat(); this.game.audio.creak(); setTimeout(() => this.game.audio.creak(), 350); }
  update(dt) {
    const p = this.cat, A = this.game.audio, h = this.door.hinge;
    if (this.state === 'turning') {
      this.t += dt; if (this.key) this.key.rotation.x = smooth(0.3, 0.8, this.t) * -1.6; if (this.t > 0.9 && !this.go) { this.go = true; this.door.col.on = false; A.creak(); setTimeout(() => A.creak(), 500); setTimeout(() => A.creak(), 1000); this.game.particles.dust(this.door.pos, 18, [0.5, 0.47, 0.42]); this.level.towerOpen = this.level.found.tower = true; this.level.journal(); this.game.hud.banner('Unlocked', 'The Round Tower', 'Something is scurrying about in there', 4); }
      this.swing = smooth(0.9, 2.8, this.t); h.rotation.y = this.swing * 1.95; if (this.t > 2.9) this.state = 'open';
    }
    if (this.state === 'open' && Math.random() < dt * 1.3 && p.pos.distanceTo(this.cp) < 7) this.game.particles.sparkle(tmp.copy(this.cp).add(tmp2.set(rnd(-0.25, 0.25), 0, rnd(-0.2, 0.2))), 1, [2.6, 2, 0.7], 0.3);
    // Wearing the collar already: there is still the gold to look at
    if (this.state === 'lifting' && !this.collar && this.t > 1.5) { this.state = 'done'; this.level.looted = true; p.happy = 4; this.game.particles.sparkle(this.cp, 40); A.trill(); this.earn(15, 'All that gold!', this.cp); this.level.journal(); this.game.hud.hint('You are wearing the best of it already', 4); }
    if (this.state === 'lifting') {
      this.t += dt; const t = this.t; this.lidG.rotation.x = -smooth(0.1, 1.1, t) * 1.9; if (t > 0.6 && Math.random() < dt * 30) this.game.particles.sparkle(this.cp, 1, [2.8, 2.1, 0.7], 0.6);
      // The collar rises, turns once in the light, and drops over the cat's head
      if (t > 1 && this.collar) { if (!this.flew) { this.flew = this.chest.localToWorld(this.collar.position.clone()); this.level.scene.attach(this.collar); A.portal(); } const up = smooth(1, 2.1, t), on = smooth(2.3, 3.1, t); p.model.bones.neck.getWorldPosition(tmp2); this.collar.position.copy(this.flew).setY(this.flew.y + up * 0.55).lerp(tmp2, on); this.collar.rotation.set(0.35 * (1 - up), t * 3.2, 0); this.collar.scale.setScalar(1 + up * 0.35); if (t > 3.1) { this.level.scene.remove(this.collar); this.collar = null; this.state = 'done'; this.level.looted = true; this.game.keep('collar'); p.model.wearCollar(this.level.env); p.happy = 4; this.game.particles.sparkle(tmp2, 40); A.trill(); A.jingle(); this.earn(15, 'A gold collar!', p.pos); this.level.journal(); this.game.found({ icon: 'collar', title: 'You found a gold collar!', text: 'It has a little bell, and it suits you. Now everyone will hear you coming.' }); } }
    }
  }
}
