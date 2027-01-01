import { own, heard } from '../../core/bycat.js';
import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth, TAU } from '../../core/util.js';
import { Kit, boxGeo } from '../../world/kit.js';
import { buildCreature } from '../../world/creature.js';
import { canvasTexture } from '../../world/textures.js';
import { Granny, STROKE } from '../../entities/granny.js';
import { Dog } from '../../entities/dog.js';
import { befriend, shins } from '../../entities/rub.js';
import { glaze, POTS, potGeos, curve, centred, book } from '../crockery.js';
import { Knock } from '../knock.js';
import { Toy, LapSeat } from '../toy.js';
import { HOUSE } from './cottage.js';
import { TOWER } from './tower.js';
import { PLACES, YARD_Y } from './layout.js';

const V = THREE.Vector3, Q = THREE.Quaternion, tmp = new V(), tmp2 = new V(), rnd = (a, b) => a + (b - a) * Math.random(), H = HOUSE;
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

/** A pair of china spaniels, as found on every mantelpiece. */
const spaniel = () => buildCreature({ cell: 0.0062, k: 0.014, bones: { b: { pos: [0, 0, 0] } }, prims: [{ a: [0, 0.03, -0.012], b: [0, 0.092, 0.006], r: 0.035, r2: 0.027, bone: 'b' }, { a: [0, 0.135, 0.018], r: 0.027, bone: 'b' }, { a: [0, 0.127, 0.032], b: [0, 0.122, 0.05], r: 0.015, r2: 0.012, bone: 'b' }, ...[1, -1].flatMap((s) => [{ a: [s * 0.026, 0.145, 0.012], b: [s * 0.031, 0.105, 0.016], r: 0.0095, r2: 0.013, bone: 'b', k: 0.006 }, { a: [s * 0.017, 0.07, 0.025], b: [s * 0.018, 0.012, 0.036], r: 0.0115, r2: 0.0115, bone: 'b', k: 0.008 }, { a: [s * 0.032, 0.028, -0.014], b: [s * 0.034, 0.012, 0.024], r: 0.02, r2: 0.012, bone: 'b', k: 0.01 }]), { a: [0, 0.006, 0], r: 0.045, bone: 'b', sq: [1, 0.18, 1.05], k: 0.004 }],
  color: (x, y, z) => { if (y < 0.012) return [0.12, 0.3, 0.2]; const ax = Math.abs(x); if (ax > 0.022 && y > 0.095) return [0.42, 0.16, 0.05]; if (y > 0.1 && y < 0.108) return [0.8, 0.55, 0.14]; if (Math.hypot(ax - 0.0105, y - 0.141, z - 0.044) < 0.0052 || (z > 0.055 && y > 0.12)) return [0.02, 0.02, 0.02]; if (Math.hypot(ax - 0.03, y - 0.055, z + 0.02) < 0.017) return [0.42, 0.16, 0.05]; return [0.9, 0.88, 0.82]; } }).geo;

/** Old gold key with a trefoil bow, lying along x. */
function makeKey(M) {
  const g = new THREE.Group(), k = new Kit(null), m = M.key; for (const [x, y] of [[-0.075, 0], [-0.052, 0.019], [-0.052, -0.019]]) k.add(m, new THREE.TorusGeometry(0.0155, 0.0046, 8, 22), x, y, 0); k.add(m, new THREE.CylinderGeometry(0.0055, 0.0055, 0.12, 12), 0.022, 0, 0, 0, 0, Math.PI / 2); for (const x of [-0.028, 0.052]) k.add(m, new THREE.TorusGeometry(0.0072, 0.0026, 6, 16), x, 0, 0, 0, Math.PI / 2); k.add(m, boxGeo(0.012, 0.034, 0.006), 0.074, -0.019, 0); k.add(m, boxGeo(0.009, 0.026, 0.006), 0.058, -0.015, 0); k.finish(g); return g;
}

const D = H.dresser, SURF = {
  shelf: { y: H.shelf.y, x0: H.shelf.x0, x1: H.shelf.x1, z0: -H.iz, z1: -H.iz + H.shelf.d, out: [[0, 1]] }, counter: { y: 0.96, x0: D.x - D.w / 2 - 0.04, x1: D.x + D.w / 2 + 0.04, z0: -H.iz, z1: -H.iz + 0.56, out: [[0, 1]] },
  low: { y: 1.35, x0: D.x - D.w / 2 + 0.05, x1: D.x + D.w / 2 - 0.05, z0: -H.iz, z1: -H.iz + 0.27, out: [[0, 1]] }, high: { y: 1.73, x0: D.x - D.w / 2 + 0.05, x1: D.x + D.w / 2 - 0.05, z0: -H.iz, z1: -H.iz + 0.27, out: [[0, 1]] },
  mantel: { y: 1.56, x0: -H.ix + 0.8, x1: -H.ix + 1.15, z0: -1.25, z1: 1.25, out: [[1, 0]] }, table: { y: H.table.y + 0.008, x0: H.table.x - 0.675, x1: H.table.x + 0.675, z0: H.table.z - 0.425, z1: H.table.z + 0.425, out: [[1, 0], [-1, 0], [0, 1], [0, -1]] },
};

/** Everything that stands about in the cottage, see knock.js. The green jug has the key in it. */
export class Shelves extends Knock {
  constructor(level) {
    super(level, 'shelves', level.cottage, H); const M = level.M, k = this.k; this.rattle = 3;
    const mats = Object.fromEntries(['blue', 'brown', 'green', 'cream', 'tin'].map((s) => [s, new THREE.MeshStandardMaterial({ map: glaze(s), roughness: s === 'tin' ? 0.38 : 0.2, metalness: s === 'tin' ? 0.45 : 0, envMap: level.env, envMapIntensity: 0.6 })])), geos = {}, dogM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.16, envMap: level.env, envMapIntensity: 0.6 });
    const add = (surf, x, z, o) => this.put(SURF[surf], x, z, o);
    const pot = (surf, x, z, kind, style, yaw = 0, o = {}) => { const G = (geos[kind] ||= potGeos(kind)), g = new THREE.Group(); g.add(new THREE.Mesh(G.whole, mats[style])); return add(surf, x, z, { g, h: G.h, r: G.r, yaw, kind, shards: G.shards, mat: mats[style], size: clamp(G.h * 3.6), metal: POTS[kind].metal, wet: kind === 'vase' || kind === 'teapot', name: { keyjug: 'jug' }[kind], ...o }); };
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
    this.shade();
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
  markers() {
    const m = []; if (this.keyState === 'jug') m.push({ pos: this.root.localToWorld(tmp.set(this.keyjug.x, this.keyjug.y, this.keyjug.z)).clone(), label: 'This jug rattles' }); if (this.keyState === 'floor') return [{ pos: this.root.localToWorld(tmp.copy(this.kp)).clone(), label: 'A gold key!' }];
    return super.markers().concat(m);
  }
  target(p) {
    if (this.keyState === 'floor') { const w = this.root.localToWorld(tmp.copy(this.kp)).clone(); if (p.pos.distanceTo(w) < 1.3) return { pos: w, label: 'Pick up the gold key', range: 1.3, weight: -1, act: () => this.#take() }; }
    return super.target(p);
  }
  nudged(o) { if (o.holds) this.#shake(); }
  /** The key jumps out of its jug. */
  smashed(o, at) { if (!o.holds) return ''; this.keyState = 'drop'; this.kp.copy(at); this.kv.set(o.v.x * 0.5, 2.4, o.v.z * 0.5 + 0.3); this.key.visible = true; return 'Something was inside!'; }
  fallen(o) { if (this.count === this.list.length) this.game.award('shelves'); this.level.lap?.tut(o); }
  #shake() { for (let i = 0; i < 3; i++) this.game.audio.tone({ f: 2300 + i * 240, t: 0.09, g: 0.035, type: 'triangle', delay: i * 0.07 }); }
  #take() { this.keyState = 'mouth'; this.root.remove(this.key); this.key.scale.setScalar(1); this.cat.model.carry(this.key); this.level.hasKey = true; this.level.beacon = null; this.game.audio.fanfare(); this.game.particles.sparkle(this.cat.pos, 40); this.level.journal(); this.game.found({ icon: 'key', title: 'You found a gold key!', text: 'It was hidden in the jug all along. It might fit the old round tower, out west past the sheep.', then: () => this.game.keep('key') }); }
  more(dt, c, near) {
    if (this.keyState === 'jug' && near && this.keyjug.state === 'up') this.game.audio.hark(smooth(1.5, 3.6, Math.hypot(this.keyjug.x - c.x, this.keyjug.z - c.z)));
    if (this.keyState === 'jug' && near) { this.rattle -= dt; if (this.rattle < 0) { this.rattle = rnd(3.5, 6); const o = this.keyjug; if (o.state === 'up' && Math.hypot(o.x - c.x, o.z - c.z) < 4 && Math.abs(c.z) < H.iz) { this.#shake(); o.wv += 1.1; if (Math.hypot(o.x - c.x, o.z - c.z) < 3.2) this.game.hud.pop(0, 'rattle, rattle', this.root.localToWorld(tmp.set(o.x, o.y - 0.35, o.z))); if (!this.told) { this.told = true; this.game.hud.hint('That green jug is rattling, so there must be something inside it.', 5); } this.game.particles.sparkle(this.root.localToWorld(tmp.set(o.x, o.y + 0.14, o.z)), 3, [2.2, 1.7, 0.6], 0.25); } } }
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

const KIND = ['Good kitty.', 'Ah, you\u2019re a grand wee thing, so you are.', 'Warm yourself there by the fire, pet.', 'Good kitty, aren\u2019t you the great company?'];
const COATS = { cali: 'Would you look at the colors on you, like a wee patchwork quilt.', tabby: 'Would you feel the coat on you, soft as a new lamb.' };
const CROSS = ['Ah now, mind the good china!', 'That was my mother\u2019s, you little rascal.', 'Would you ever get down out of that!', 'Well, I never liked that one anyway.'];

export class Lap extends LapSeat {
  constructor(level) {
    super(level, 'lap'); level.lap = this; const k = level.cottage, C = H.chair, M = level.M; this.g = new Granny(M, level.env); this.g.group.position.copy(k.world(C.x, H.floor, C.z)); this.yaw = k.yaw + C.yaw; this.g.group.rotation.y = this.yaw; level.scene.add(this.g.group); this.g.group.updateMatrixWorld(true); this.g.group.traverse((o) => { if (o.isMesh) o.receiveShadow = true; });
    k.solid(0.66, 0.6, C.x - Math.sin(C.yaw) * 0.12, C.z - Math.cos(C.yaw) * 0.12, 1.5, 0, C.yaw, 'nocam'); this.knees = k.solid(0.42, 0.34, C.x + Math.sin(C.yaw) * 0.36, C.z + Math.cos(C.yaw) * 0.36, 0.76, 0, C.yaw, 'nocam'); this.g.lap(this.pos); this.secs = STROKE; this.words = { first: KIND[0], get more() { const m = own(level.game, 'lap', COATS); return m ? [m, ...KIND.slice(1)] : KIND.slice(1); }, done: 'There now, off you go and mind yourself.' }; this.cross = 0; befriend(this, shins(this.g, k.world(0, H.floor, 0).y, 0.5)); this.view = { yaw: this.yaw + 0.62, pitch: 0.2, dist: 2.35, dip: 0.42, look: k.world(C.x + Math.sin(C.yaw) * 0.2, 1.05, C.z + Math.cos(C.yaw) * 0.2) };
  }
  speak(text) { if (text === COATS[this.game.who]) heard(this.game, 'lap'); this.talk = Math.max(1.4, this.game.audio.murmur(text)); if (!this.game.audio.ctx) this.talk = 2; this.game.hud.say('The Old Lady', text, this.talk + 2.6); this.gap = this.talk + 5; }
  /** She has opinions about the crockery. */
  tut(o) { if (this.gap > 0 || this.cat.host || !o.shards || o.holds) return; this.speak(CROSS[this.cross++ % CROSS.length]); this.gap = 14; }
  markers() { return [{ pos: tmp.copy(this.pos).setY(this.pos.y + 0.3).clone(), label: 'A warm lap' }]; }
  target(p) { return this.wait > 0 || p.pos.distanceTo(this.pos) > 1.75 ? null : { pos: this.pos, label: 'Curl up on her lap', range: 1.75, weight: -0.2, act: () => this.sit(p) }; }
  update(dt) {
    const p = this.cat, d = p.pos.distanceTo(this.pos), k = this.level.cottage, near = d < 26; this.g.group.visible = d < 60; this.talk -= dt; this.gap -= dt; this.wait = Math.max(0, (this.wait || 0) - dt); if (!near) return;
    // Landing on her lap counts as asking for it
    if (!p.host && p.lastLanding?.col === this.knees && !this.wait) this.sit(p); const inn = this.level.room.house > 0.5; if (inn && !this.met && !p.host) { this.met = true; if (this.gap <= 0) this.speak('Well now, who taught you to open doors? Come in to the fire, pet.'); }
    this.g.update(dt, { cat: this.eyes !== undefined ? this.eyes : inn ? tmp.copy(p.pos).setY(p.pos.y + 0.4) : null, lap: !!this.on, back: 0.2, talk: this.talk > 0, work: this.work }); // eyes, work: see wool.js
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
    if (this.state === 'guest') return; // he has a visitor, see visitors.js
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
    const c = (this.collar = new THREE.Group()), t = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 40, 1, true), M.gold.clone()); t.material.side = THREE.DoubleSide; c.add(t); for (const y of [-0.01, 0.01]) { const e = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.0028, 8, 40).rotateX(Math.PI / 2), M.gold); e.position.y = y; c.add(e); } const bell = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 16, 12), M.gold); bell.position.set(0, -0.022, 0.08); c.add(bell); c.position.set(0, h + 0.055, 0.02); c.rotation.x = 0.35; if (this.game.pockets.has('collar')) this.collar = null; else g.add(c);
    k.solid(w, d, Math.cos(a) * r, Math.sin(a) * r, TOWER.floor + h + 0.2, TOWER.floor, g.rotation.y, 'nocam'); this.cp = g.position.clone().setY(g.position.y + 0.35); g.traverse((m) => { m.castShadow = m.receiveShadow = true; });
  }
  markers() { return this.state === 'shut' ? [{ pos: this.door.pos, label: this.level.hasKey ? 'Your key fits here' : 'Locked tower' }] : this.state === 'open' ? [{ pos: this.cp, label: 'Treasure chest' }] : []; }
  target(p) {
    if (this.state === 'shut' && p.pos.distanceTo(this.door.pos) < 1.9) return this.level.hasKey ? { pos: this.door.pos, label: 'Unlock the tower', range: 1.9, weight: -1, act: () => this.#unlock() } : { pos: this.door.pos, label: 'Try the door', range: 1.9, act: () => { p.swat(); this.game.audio.thud(); this.game.audio.clang(); this.game.hud.hint('Locked. The key must be in the house, somewhere it might rattle.', 5); } };
    if (this.state === 'open' && p.grounded && p.pos.distanceTo(this.cp) < 1.35) return { pos: this.cp, label: 'Open the chest', range: 1.35, weight: -1, act: () => this.#treasure() }; return null;
  }
  #unlock() {
    const p = this.cat, key = p.model.held; this.state = 'turning'; this.t = 0; p.yaw = Math.atan2(this.door.pos.x - p.pos.x, this.door.pos.z + 1 - p.pos.z); p.swat(); p.model.carry(null); this.game.lose('key'); this.key = key; if (key) { key.position.set(0.99, 0.79, -0.06); key.rotation.set(0, -Math.PI / 2, 0); this.door.hinge.add(key); } this.game.audio.hiss({ f0: 2600, t: 0.05, g: 0.12 }); this.game.audio.tone({ f: 900, f1: 500, t: 0.09, g: 0.12, type: 'square', delay: 0.55 }); this.level.activities.find((a) => a.id === 'doors') && this.game.fulfill('doors', 5, 'It fits!', this.door.pos);
  }
  #treasure() { this.state = 'lifting'; this.t = 0; this.cat.swat(); this.game.audio.creak(); setTimeout(() => this.game.audio.creak(), 350); }
  update(dt) {
    const p = this.cat, A = this.game.audio, h = this.door.hinge, L = this.level;
    /* With the key in her mouth, a golden mark shows where it belongs */ if (this.state === 'shut' && L.hasKey && !L.beacon) L.beacon = this.flag ||= { pos: this.door.pos.clone().setY(this.door.pos.y + 1), label: 'The round tower' }; else if (this.state !== 'shut' && L.beacon && L.beacon === this.flag) L.beacon = null;
    if (this.state === 'turning') {
      this.t += dt; if (this.key) this.key.rotation.x = smooth(0.3, 0.8, this.t) * -1.6; if (this.t > 0.9 && !this.go) { this.go = true; this.door.col.on = false; A.creak(); setTimeout(() => A.creak(), 500); setTimeout(() => A.creak(), 1000); this.game.particles.dust(this.door.pos, 18, [0.5, 0.47, 0.42]); this.level.towerOpen = this.level.found.tower = true; this.level.journal(); this.game.hud.banner('Unlocked', 'The Round Tower', 'Something is scurrying about in there', 4); }
      this.swing = smooth(0.9, 2.8, this.t); h.rotation.y = this.swing * 1.95; if (this.t > 2.9) this.state = 'open';
    }
    if (this.state === 'open' && Math.random() < dt * 1.3 && p.pos.distanceTo(this.cp) < 7) this.game.particles.sparkle(tmp.copy(this.cp).add(tmp2.set(rnd(-0.25, 0.25), 0, rnd(-0.2, 0.2))), 1, [2.6, 2, 0.7], 0.3);
    // The collar has been found before: there is still the gold to look at
    if (this.state === 'lifting' && !this.collar && this.t > 1.5) { this.state = 'done'; this.level.looted = true; p.happy = 4; this.game.particles.sparkle(this.cp, 40); A.trill(); this.earn(15, 'All that gold!', this.cp); this.level.journal(); this.game.hud.hint(this.game.outfit.on('collar') ? 'You are wearing the best of it already' : 'You already have the best of it', 4); }
    if (this.state === 'lifting') {
      this.t += dt; const t = this.t; this.lidG.rotation.x = -smooth(0.1, 1.1, t) * 1.9; if (t > 0.6 && Math.random() < dt * 30) this.game.particles.sparkle(this.cp, 1, [2.8, 2.1, 0.7], 0.6);
      // The collar rises, turns once in the light, and drops over the cat's head
      if (t > 1 && this.collar) { if (!this.flew) { this.flew = this.chest.localToWorld(this.collar.position.clone()); this.level.scene.attach(this.collar); A.portal(); } const up = smooth(1, 2.1, t), on = smooth(2.3, 3.1, t); p.model.bones.neck.getWorldPosition(tmp2); this.collar.position.copy(this.flew).setY(this.flew.y + up * 0.55).lerp(tmp2, on); this.collar.rotation.set(0.35 * (1 - up), t * 3.2, 0); this.collar.scale.setScalar(1 + up * 0.35); if (t > 3.1) { this.level.scene.remove(this.collar); this.collar = null; this.state = 'done'; this.level.looted = true; this.game.keep('collar'); p.happy = 4; this.game.particles.sparkle(tmp2, 40); A.trill(); A.jingle(); this.earn(15, 'A gold collar!', p.pos); this.level.journal(); this.game.found({ icon: 'collar', title: 'You found a gold collar!', text: 'It has a little bell, and it suits you. Now everyone will hear you coming.' }); } }
    }
  }
}
