import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, rng, smooth, TAU } from '../../core/util.js';
import { makeMouse } from '../../entities/animals.js';
import { Islander } from '../../entities/islander.js';
import { canvasTexture } from '../../world/textures.js';
import { Knock } from '../knock.js';
import { Toy } from '../toy.js';
import { good, papers } from './town/goods.js';
import { ARCH, BACK, BAR, DEEP, FRIDGE, LEVELS, STOOL } from './town/shop.js';
import { BASKET, BELL, BIKE, D, DOOR, F, MID, T, X } from './town/store.js';
import { cyl, join, turn } from './town/whiterooms.js';

// What there is to do in the little store: the woman behind the counter, who would like to be rid of a mouse, the mouse, the beads in the doorway to the back room, loose cans on the shelves,
// and three good places to lie: the top shelf, the floor in front of the refrigerator and the basket of the bicycle outside.
// All places are in the frame of the store, see town/store.js: x to the right seen from the road, z toward the road, and here y counts from the floor.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), HALF = Math.PI / 2, rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
export const STORE_ACTIVITIES = [{ id: 'store', name: 'The little store', hint: 'Behind the house next to Pirates Hideaway, down the far lane', cap: 28, again: true }];

/** What is remembered: she has had her sardine, she knows about the mouse, it is out of the house, and she has been thanked for it. */
const FED = 'sto0', ASKED = 'sto1', OUT = 'sto2', DONE = 'sto3';
/** Points for the store. As long as the mouse is about, some are kept back for it. */
const QUEST = 10, give = (toy, n, label, pos, quest) => { const a = toy.activity, G = toy.game, k = Math.min(n, a.cap - a.got - (quest || G.noted(DONE) ? 0 : QUEST)), at = pos || G.player.pos; if (k > 0) return G.fulfill('store', k, label, at); G.hud.pop(0, label, at); return 0; };
/** The cat, or anything else, as seen from the store. */
const inside = (k, p, out = tmp) => { const dx = p.x - k.o.x, dz = p.z - k.o.z, c = Math.cos(k.yaw), s = Math.sin(k.yaw); return out.set(dx * c - dz * s, p.y - k.o.y - F, dx * s + dz * c); };
const mat = (color, roughness = 0.8, more = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...more });
const mesh = (g, m, to, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.position.set(x, y, z); to?.add(o); return o; };
/** A small silver fish, as long as l. */
const fish = (l) => { const b = new THREE.SphereGeometry(1, 12, 8), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), k = 1 - 0.55 * smooth(0, 1, x); p.setXYZ(i, x * l * 0.42, p.getY(i) * l * 0.085 * k, p.getZ(i) * l * 0.12 * k); } const t = new THREE.ConeGeometry(l * 0.1, l * 0.17, 5).scale(1, 1, 0.3).rotateX(HALF).rotateY(HALF).rotateZ(Math.PI).translate(l * 0.45, 0, 0); b.computeVertexNormals(); return join([b, t]); };

// ---------------------------------------------------------------- places to lie

/** One of her places. o: { at, face, label, mark, near(c, p), pose(t), out, rim, points, line, hop, secs, view, click, each, exit } */
export class Place extends Toy {
  constructor(level, k, o) { super(level, 'store'); this.k = k; this.o = o; this.exit = o.exit; this.seat = k.world(o.at[0], F + o.at[1], o.at[2]); this.spot = this.seat.clone(); this.spot.y += 0.15; this.last = -99; this.view = o.view; }
  earn(n, label, pos) { return give(this, n, label, pos); }
  markers() { return [{ pos: this.spot, label: this.o.mark }]; }
  target(p) { return !p.host && p.grounded && this.o.near(inside(this.k, p.pos), p) ? { pos: this.spot, label: this.o.label, range: 1.7, weight: 0.15, sight: true, act: () => this.#on(p) } : null; }
  #on(p) { this.t = 0; this.from = p.pos.clone(); this.fresh = this.level.time - this.last > 60; p.attach(this); if (this.o.hop > 0.1) this.game.audio.jump(); if (this.o.hint) this.game.hud.hint(this.o.hint, 4); }
  control(dt, p, input, mv) {
    const o = this.o, t = (this.t += dt), u = smooth(0, o.secs, t); p.pos.lerpVectors(this.from, this.seat, u); p.pos.y += Math.sin(u * Math.PI) * o.hop; p.yaw = dampAngle(p.yaw, this.k.yaw + o.face, 6, dt); p.pose = t < o.secs ? (o.hop > 0.1 ? 'rise' : 'walk') : o.pose(t); p.hostSpeed = u < 1 && o.hop <= 0.1 ? 0.8 : 0; p.grounded = true; p.happy = 1; p.model.purr = damp(p.model.purr || 0, t > 1.6 ? 1 : 0, 2, dt); o.each?.(dt, t, p, this);
    if (this.fresh && t > 2.6) { this.fresh = false; this.last = this.level.time; this.earn(o.points, o.line, tmp.copy(p.pos).setY(p.pos.y + 0.3)); }
    const act = t > 0.9 && input.hit('act'); if (act && o.click) { o.click(p, this); return true; } if (this.up == null && t > 0.9 && (act || mv.mag > 0.4 || input.hit('jump'))) this.up = 0; if (this.up != null) { /* first up over the rim, if there is one */ p.pose = 'rise'; this.up += dt; p.pos.y += (o.rim || 0) * smooth(0, 0.16, this.up); if (o.rim && this.up < 0.16) return true; this.up = null; const [x, y, z] = o.out, c = Math.cos(this.k.yaw), s = Math.sin(this.k.yaw); p.vel.set(x * c + z * s, y, z * c - x * s); p.yaw = Math.atan2(p.vel.x, p.vel.z); if (y > 1) this.game.audio.jump(); return false; } return true;
  }
  released(p) { p.model.purr = 0; this.up = null; }
}
const places = (level, k, S) => {
  const c = Math.cos(BIKE.ry), s = Math.sin(BIKE.ry), out = (x, z) => [BIKE.x + x * c + z * s, BIKE.z - x * s + z * c], [bx, bz] = out(BASKET.x, 0), A = level.game.audio, bell = k.world(...((q) => [q[0], BELL[1], q[1]])(out(BELL[0], BELL[2])));
  return [
    new Place(level, k, { at: [X.side - T - DEEP / 2 - 0.02, LEVELS[3] - F + 0.002, -2.35], face: -0.22, label: 'Lie down up here', mark: 'The top shelf', near: (q) => Math.abs(q.y - LEVELS[3] + F) < 0.12 && q.x > X.side - T - DEEP - 0.12 && q.z < -1.3 && q.z > -3.6, pose: (t) => (t < 9 ? 'loaf' : 'sleep'), out: [-1.9, 1.2, 0.2], points: 3, line: 'Nobody looks up here', hop: 0, secs: 0.7, exit: 'Hop down', view: { yaw: k.yaw - HALF - 0.35, pitch: 0.1, dist: 2.7, look: k.world(X.side - 0.5, LEVELS[3] - 0.05, -2.45) } }),
    new Place(level, k, { at: [FRIDGE.x + FRIDGE.d / 2 + 0.36, 0.002, FRIDGE.z + 0.03], face: 0.25, label: 'Lie down in the cool air', mark: 'The refrigerator', near: (q) => Math.abs(q.y) < 0.2 && Math.abs(q.z - FRIDGE.z) < 0.62 && q.x > FRIDGE.x + FRIDGE.d / 2 - 0.05 && q.x < FRIDGE.x + 1.35, pose: (t) => (t < 4 ? 'loaf' : 'sleep'), out: [1.5, 0, 0.9], points: 2, line: 'The best draft in town', hop: 0, secs: 0.7, exit: 'Get up',
      each: (dt, t, p, me) => { if ((me.hum = (me.hum ?? 0.4) - dt) < 0) { me.hum = 1.7; for (const [f, g] of [[98, 0.022], [196, 0.009]]) A.tone({ f, t: 1.9, g, a: 0.25, type: 'triangle' }); } } }),
    new Place(level, k, { at: [bx, BASKET.y0 - F + 0.012, bz], face: BIKE.ry - 0.9, label: 'Sit in the basket', mark: 'The basket of the bicycle', near: (q) => Math.hypot(q.x - bx, q.z - bz) < 1.05 && q.y < BASKET.y1 + 0.1 && q.y > -F - 0.15 && q.z > 0.1, pose: (t) => (t < 7 ? 'sit' : 'loaf'), rim: 0.3, out: [-2.6, 1.6, 2.2], points: 2, line: 'Just the right size', hop: 0.35, secs: 0.55, exit: 'Hop out', hint: 'Click to ring the bell',
      click: (p, me) => { p.swat(); level.later(0.12, () => { for (const [d, f] of [[0, 2350], [0.13, 2350], [0.3, 2350], [0.43, 2350]]) for (const [m, g] of [[1, 0.05], [2.41, 0.022], [3.9, 0.01]]) A.tone({ f: f * m, t: 0.5 / m, g, delay: d, wet: 0.6, a: 0.002 }); }); me.rung = (me.rung || 0) + 1; if (me.rung === 1) give(me, 1, 'Ring, ring', bell); S.keeper.hears('bell', 1.3); } }),
  ];
};

// ---------------------------------------------------------------- loose cans

class Cans extends Knock {
  constructor(level, k, S) {
    const cx = (X.mid + 0.06 + X.side - T) / 2; super(level, 'store', { o: k.world(cx, F, MID), yaw: k.yaw }, { ix: (X.side - T - X.mid - 0.06) / 2, iz: -D / 2 - T }); this.S = S; const M = papers(level.env), zb = D + T + DEEP / 2 + 0.004, xb = X.side - T - DEEP / 2 - 0.004, h2 = DEEP / 2 + 0.012;
    const back = (lv, a, b) => ({ y: LEVELS[lv] - F, x0: a - cx, x1: b - cx, z0: zb - h2 - MID, z1: zb + h2 - MID, out: [[0, 1]] }), side = (lv, a, b) => ({ y: LEVELS[lv] - F, x0: xb - h2 - cx, x1: xb + h2 - cx, z0: a - MID, z1: b - MID, out: [[-1, 0]] });
    const add = (s, kind, name, x, z, yaw, say) => { const q = good(kind), g = new THREE.Group(); for (const w of ['own', 'was']) if (q[w]) mesh(q[w].clone().translate(0, -q.h / 2, 0), M[w], g).castShadow = false; const o = this.put(s, x - cx, z - MID, { g, h: q.h, r: q.r, metal: true, yaw, size: 0.3, name, say }); o.home = { x: o.x, z: o.z }; return o; };
    const low = back(1, 1.6, 2.14), right = side(1, -3.64, -2.94), top = side(3, -4.4, -1.4); add(low, 'beans', 'can of beans', 1.98, zb + 0.05, 0.4, 'Red beans'); add(low, 'beans', 'can of beans', 2.08, zb + 0.07, 1.2, 'And another one');
    add(right, 'evap', 'can of milk', xb - 0.06, -3.42, -1.3, 'It is only dented'); add(right, 'evap', 'can of milk', xb - 0.04, -3.18, -1.8, 'It rolls well'); for (const [i, z] of [-3.72, -3.9, -4.1].entries()) add(top, 'tomato', 'can of tomatoes', xb - 0.03 - (i % 2) * 0.03, z, -1.5 + i * 0.4, ['A long way down', 'Tomatoes', 'That was loud'][i]);
    this.shade(); const w = this.root.position; level.fades.push({ m: this.root, x: w.x, z: w.z, r: 0, from: 0, to: 30 });
  }
  earn(n, label, pos) { return give(this, this.count > 4 ? 0 : n, label, pos); }
  markers() { return super.markers().map((m) => ({ ...m, label: 'Loose cans' })); }
  target(p) { const t = super.target(p); return t && { ...t, sight: true }; }
  fallen() { this.S.keeper.hears('can', 1); }
  update(dt) {
    super.update(dt); const p = this.cat, d = flat(p.pos, this.root.position); if (d > 22) { if (this.list.some((o) => o.state !== 'up')) { for (const o of this.list) this.back(o, o.home); this.count = 0; } return; } if (d > 8) return;
    // What lies on the floor can be pushed about, and it stops at the walls and at the legs of the counter
    const c = this.local(p.pos, tmp2), ph = this.level.physics; for (const o of this.list) {
      if (o.state !== 'gone' && o.state !== 'roll') continue; const g = o.g.position, dx = g.x - c.x, dz = g.z - c.z, q = Math.hypot(dx, dz);
      if (!p.host && q < o.r + 0.22 && Math.abs(c.y - g.y + o.r) < 0.25 && p.speed > 0.4) { const v = Math.min(3.2, p.speed * 1.15), n = q || 1; if (Math.hypot(o.v.x, o.v.z) < v * 0.8) { o.v.set((dx / n) * v, o.v.y, (dz / n) * v); o.lie = new THREE.Quaternion().setFromUnitVectors(tmp.set(0, 1, 0), new V(o.v.z / v, 0, -o.v.x / v)); o.state = 'roll'; o.t = 0; this.game.audio.tone({ f: rnd(500, 640), f1: 420, t: 0.06, g: 0.04, type: 'triangle' }); } }
      if (o.state === 'roll' && Math.hypot(o.v.x, o.v.z) > 0.05) { const w = this.root.localToWorld(tmp.copy(g)), x = w.x, z = w.z, y = w.y; w.y -= o.r; if (ph.resolve(w, o.r, 0.08, 0.02) && Math.hypot(w.x - x, w.z - z) > 1e-4) { w.y = y; const l = this.root.worldToLocal(w), nx = l.x - g.x, nz = l.z - g.z, m = Math.hypot(nx, nz), into = (o.v.x * nx + o.v.z * nz) / m; if (into < 0) { o.v.x -= (nx / m) * into * 1.4; o.v.z -= (nz / m) * into * 1.4; } g.x = l.x; g.z = l.z; } }
    }
  }
}

// ---------------------------------------------------------------- the beads in the doorway

const ROWS = 12, KNOTS = 8, PER = 38, LONG = 1.86;
/** Strings of wooden beads. Whatever goes through pushes them aside, and they swing and click until they hang still. */
class Beads extends Toy {
  constructor(level, k, S) {
    super(level, 'store'); this.k = k; this.S = S; const R = rng(33); this.top = k.world(X.mid, F + ARCH[2] - 0.02, 0).y; this.z = Array.from({ length: ROWS }, (_, i) => lerp(ARCH[0] + 0.06, ARCH[1] - 0.06, i / (ROWS - 1))); this.n = Array.from({ length: ROWS * (KNOTS + 1) }, () => ({ x: 0, z: 0, u: 0, w: 0 })); this.s = LONG / KNOTS; this.awake = 1; this.click = 0; this.hits = 0;
    const l = LONG / PER, g = turn([[0.0015, l / 2], [0.0062, l * 0.36], [0.0092, 0], [0.0062, -l * 0.36], [0.0015, -l / 2]], 7); this.m = new THREE.InstancedMesh(g, mat(0xffffff, 0.55, { envMap: level.env, envMapIntensity: 0.4 }), ROWS * PER); this.m.castShadow = this.m.receiveShadow = true; this.m.frustumCulled = false; const c = new THREE.Color(), tones = [0x6b4326, 0xa9794a, 0xd8c49a, 0x35767c, 0x54321c];
    for (let i = 0; i < ROWS; i++) for (let j = 0; j < PER; j++) { const q = (j + (i % 2) * 3) % 13; this.m.setColorAt(i * PER + j, c.setHex(q === 0 ? tones[3] : q === 1 || q === 12 ? tones[2] : tones[(j >> 1) % 2 ? 0 : j % 5 === 0 ? 4 : 1]).multiplyScalar(R.range(0.6, 0.85))); }
    level.scene.add(this.m); this.mid = k.world(X.mid, F + 0.5, (ARCH[0] + ARCH[1]) / 2); level.fades.push({ m: this.m, x: this.mid.x, z: this.mid.z, r: 0, from: 0, to: 26 }); this.#show();
  }
  earn(n, label, pos) { return give(this, n, label, pos); }
  markers() { return [{ pos: this.mid, label: 'Beads' }]; }
  target(p) { const c = inside(this.k, p.pos), d = c.x - X.mid; return !p.host && p.grounded && Math.abs(c.y) < 0.2 && Math.abs(d) > 0.22 && Math.abs(d) < 0.95 && c.z > ARCH[0] + 0.05 && c.z < ARCH[1] - 0.05 ? { pos: this.mid, label: 'Bat at the beads', range: 1.2, weight: 0.4, sight: true, act: () => { p.yaw = this.k.yaw - Math.sign(d) * HALF; p.swat(); this.bat = { t: 0.1, z: c.z, s: -Math.sign(d) }; } } : null; }
  #show() {
    const M = (this.M ||= new THREE.Matrix4()), Q = (this.Q ||= new THREE.Quaternion()), a = (this.a ||= new V()), b = (this.b ||= new V()), d = (this.d ||= new V()), one = (this.one ||= new V(1, 1, 1)), down = (this.down ||= new V(0, -1, 0)), c = Math.cos(this.k.yaw), s = Math.sin(this.k.yaw), at = PER / KNOTS;
    for (let i = 0; i < ROWS; i++) { let y = this.top, j = 0; for (let e = 0; e < KNOTS; e++) { const p = this.n[i * (KNOTS + 1) + e], q = this.n[i * (KNOTS + 1) + e + 1], dx = q.x - p.x, dz = q.z - p.z, h = Math.sqrt(Math.max(0.002, this.s * this.s - dx * dx - dz * dz)), put = (o, n, yy) => { const x = X.mid + n.x, z = this.z[i] + n.z; return o.set(this.k.o.x + x * c + z * s, yy, this.k.o.z + z * c - x * s); }; put(a, p, y); y -= h; put(b, q, y); Q.setFromUnitVectors(down, d.copy(b).sub(a).normalize()); for (; j < (e + 1) * at && j < PER; j++) { M.compose(d.lerpVectors(a, b, (j + 0.5) / at - e), Q, one); this.m.setMatrixAt(i * PER + j, M); } } } this.m.instanceMatrix.needsUpdate = true;
  }
  update(dt) {
    const p = this.cat, near = flat(p.pos, this.mid); if (near > 24) return; const B = this.bat, S = this.S; if (B && (B.t -= dt) < 0) { this.bat = null; for (let i = 0; i < ROWS; i++) { const k = Math.exp(-(((this.z[i] - B.z) / 0.16) ** 2)); if (k > 0.05) for (let e = 1; e <= KNOTS; e++) { const n = this.n[i * (KNOTS + 1) + e], h = e / KNOTS; n.u += B.s * k * 3.2 * smooth(0.45, 0.8, h) * rnd(0.8, 1.2); n.w += rnd(-0.5, 0.5) * k; } } this.awake = 1; this.#clatter(5); if (++this.hits < 3) this.earn(1, ['Click, clack', 'They swing back'][this.hits - 1], this.mid); }
    // Who is in the way: she, from nose to tail, and the mouse
    const c = inside(this.k, p.pos, new V()), L = []; if (Math.abs(c.x - X.mid) < 0.8) { const a = p.yaw - this.k.yaw; for (const e of [-0.2, 0.02, 0.24]) L.push([c.x + Math.sin(a) * e, c.z + Math.cos(a) * e, 0.125, c.y, c.y + 0.42]); } const m = S.mouse; if (m?.group.visible) { const q = inside(this.k, m.pos); if (Math.abs(q.x - X.mid) < 0.4) L.push([q.x, q.z, 0.09, q.y, q.y + 0.2]); }
    if (!L.length && this.awake <= 0) return; let new_ = 0; const h = 1 / 90, steps = Math.min(5, Math.max(1, Math.round(dt / h)));
    for (let r = 0; r < steps; r++) for (let i = 0; i < ROWS; i++) for (let e = 1; e <= KNOTS; e++) {
      const o = i * (KNOTS + 1), n = this.n[o + e], a = this.n[o + e - 1], b = e < KNOTS ? this.n[o + e + 1] : null, g = 9.8 / this.s, up = (KNOTS - e + 1) * g, lo = (KNOTS - e) * g; n.u += (up * (a.x - n.x) + (b ? lo * (b.x - n.x) : 0) - n.u * 1.5) * h; n.w += (up * (a.z - n.z) + (b ? lo * (b.z - n.z) : 0) - n.w * 1.5) * h; n.x += n.u * h; n.z += n.w * h;
      const y = ARCH[2] - 0.02 - (e / KNOTS) * LONG; for (const [bx, bz, br, y0, y1] of L) { if (y > y1 || y < y0 - 0.12) continue; const dx = X.mid + n.x - bx, dz = this.z[i] + n.z - bz, d = Math.hypot(dx, dz) || 1e-3; if (d < br) { const k = br - d; n.x += (dx / d) * k; n.z += (dz / d) * k; n.u += (dx / d) * k * 9; n.w += (dz / d) * k * 9; if (!n.on) { n.on = true; new_++; } } else if (d > br + 0.08) n.on = false; } n.z = clamp(n.z, ARCH[0] + 0.02 - this.z[i], ARCH[1] - 0.02 - this.z[i]); n.u = clamp(n.u, -4, 4); n.w = clamp(n.w, -4, 4);
    }
    let e = 0; for (const n of this.n) e = Math.max(e, Math.abs(n.x) + Math.abs(n.z), (Math.abs(n.u) + Math.abs(n.w)) * 0.3); this.awake = L.length || e > 0.004 ? 1 : 0; if (!this.awake) for (const n of this.n) n.x = n.z = n.u = n.w = 0; this.#show(); this.click -= dt; if (new_ && this.click < 0) { this.click = 0.09; this.#clatter(Math.min(4, 1 + new_)); if (!this.been && !p.host && Math.abs(c.x - X.mid) < 0.3) { this.been = true; this.earn(1, 'Through the beads', this.mid); } } else if (e > 0.05 && Math.random() < dt * 9 * e) this.#clatter(1);
  }
  #clatter(n) { const g = clamp(5 / (3 + flat(this.cat.pos, this.mid))); for (let i = 0; i < n; i++) this.game.audio.tone({ f: rnd(900, 1900), f1: 700, t: 0.022, g: 0.03 * g, type: 'triangle', delay: i * rnd(0.018, 0.045), a: 0.001 }); }
}

// ---------------------------------------------------------------- the mouse

/** Its places in the back room: where it looks out, where it cannot be seen, what a cat can do about it there, and the way to the next one. The last way goes through the beads, past two feet and a counter, and out of the door. */
const HOLES = [
  { peek: [-3.5, -6.14], in: [-3.86, -6.27], label: 'Reach behind the flour', way: [[-3.42, -5.7], [-3.05, -4.7], [-3.02, -3.45]] },
  { peek: [-3.2, -3.18], in: [-3.6, -3.17], label: 'Reach behind the crate', way: [[-3.0, -3.7], [-3.0, -5.3], [-2.86, -5.9]] },
  { peek: [-2.76, -6.2], in: [-2.4, -6.29], label: 'Reach behind the carton', way: [[-2.8, -5.7], [-2.3, -4.7], [-1.62, -4.14], [-1.0, -4.1], [-0.55, -3.3], [-0.45, -2.45], [0.05, -2.36], [0.7, -2.32], [1.5, -2.3], [2.5, -1.7], [3.16, -0.7], [3.19, 0.3], [3.5, 1.15], [5.0, 1.3], [6.2, 0.9], [6.75, 0.25]] },
];
class Mouse extends Toy {
  constructor(level, k, S) { super(level, 'store'); this.k = k; this.S = S; const m = makeMouse(); this.tail = m.tail; this.group = m.group; this.group.traverse((o) => { if (o.isMesh) o.castShadow = true; }); level.scene.add(this.group); this.pos = new V(); this.floor = k.world(0, F, 0).y; this.mid = k.world((BACK.x0 + BACK.x1) / 2, F, (BACK.z0 + BACK.z1) / 2); this.scr = 2; this.calm = 9; this.#reset(); }
  get gone() { return this.game.noted(OUT); }
  earn(n, label, pos) { return give(this, n, label, pos, true); }
  #reset() { this.i = 0; this.st = 'home'; this.v = 0; this.yaw = 0; this.out = 0; this.w = 0; this.#at(HOLES[0].in, this.pos); this.pos.y = this.floor; this.group.visible = !this.gone; }
  #at([x, z], o) { const y = o.y; this.k.world(x, F, z).toArray(this.xyz ||= []); return o.set(this.xyz[0], y || this.xyz[1], this.xyz[2]); }
  get hole() { return HOLES[this.i]; }
  markers() { return this.gone || this.st !== 'home' ? [] : [{ pos: this.#at(this.hole.peek, new V()).setY(this.floor + 0.1), label: 'Something is scratching' }]; }
  target(p) {
    if (this.gone || this.st !== 'home' || p.host || !p.grounded || Math.abs(p.pos.y - this.floor) > 0.5) return null; const q = this.#at(this.hole.peek, this.pk ||= new V()).setY(this.floor + 0.08), d = flat(p.pos, q); if (d > 2.6) return null;
    return this.out > 0.7 && d > 0.95 ? { pos: this.pos, label: 'Pounce on the mouse', range: 2.6, pounce: true, weight: -0.5, sight: true } : d < 1.25 ? { pos: q, label: this.hole.label, range: 1.3, weight: -0.4, sight: true, act: () => { p.yaw = toward(p.pos, q); p.swat(); this.poke = 0.16; } } : null;
  }
  /** It has been found, and it runs. */
  #flush() {
    const G = this.game, H = this.hole; this.st = 'run'; this.w = this.poke = 0; this.way = H.way.map((q) => this.#at(q, new V())); if (this.i < 2) this.way.push(this.#at(HOLES[this.i + 1].peek, new V()), this.#at(HOLES[this.i + 1].in, new V())); G.audio.squeak(); G.audio.rustle(0.2); if (!G.noted(ASKED)) { G.note(ASKED); this.level.log.began('store'); } this.earn(1, ['There it is', 'Nearly', 'Now it has had enough'][this.i], this.pos); this.level.log.moved('store');
  }
  update(dt) {
    const p = this.cat, G = this.game; if (this.gone && this.st !== 'run') { this.group.visible = false; return; } const d0 = flat(p.pos, this.mid); if (d0 > 26) { if (this.st !== 'home' || this.i) this.#reset(); this.group.visible = false; return; } this.group.visible = true; const P = this.pos, d = flat(p.pos, P), same = Math.abs(p.pos.y - P.y) < 1; let want = 0, to = null;
    if (this.st === 'home') {
      const H = this.hole; this.calm = same && d < 2 && p.speed > 1.4 && !p.stalking ? 0 : this.calm + dt; const wants = this.calm > 1.6 && !(same && d < 0.55) && Math.sin(this.level.time * 0.55 + this.i) > -0.72 ? 1 : 0; this.out = damp(this.out, wants, wants ? 2.2 : 9, dt); this.#at(H.in, tmp); const x = tmp.x, z = tmp.z; this.#at(H.peek, tmp); P.set(lerp(x, tmp.x, this.out), this.floor, lerp(z, tmp.z, this.out)); this.yaw = dampAngle(this.yaw, Math.atan2(tmp.x - x, tmp.z - z), 12, dt);
      if (d0 < 9 && this.level.room(p.pos) > 0.4) G.audio.hark(smooth(5, 9, d0)); if ((this.scr -= dt) < 0 && d0 < 8 && G.state === 'play') { this.scr = rnd(2.2, 4.5); const g = clamp(3 / (2 + d)) * 0.09; G.audio.from(P, () => { for (let i = 0; i < 4; i++) G.audio.hiss({ f0: rnd(2200, 3200), f1: 1800, t: 0.05, g, q: 2.5, delay: i * 0.09 }); }); }
      const hit = (p.lunging || p.swatT > 0) && same && p.front(tmp2).distanceTo(tmp.copy(P).setY(P.y + 0.1)) < 0.7; if (this.poke && (this.poke -= dt) <= 0) { this.poke = 0; this.#flush(); } else if (hit && this.out > 0.4) this.#flush();
    } else {
      to = this.way[this.w]; const last = this.i === 2, l = flat(P, to); want = last ? (d < 3.2 ? 3.5 : 2.3) : 3.3; if (l < 0.14 || (this.w && l < 0.3 && this.w < this.way.length - 1)) { if (++this.w >= this.way.length) { if (last) this.#gone(); else { this.i++; this.st = 'home'; this.calm = 0; this.out = 0; } return; } to = this.way[this.w]; }
      if (last && !this.gone && inside(this.k, P).z > 0.05) { G.note(OUT); this.earn(3, 'Out it goes', tmp.copy(P).setY(P.y + 0.3)); this.level.log.moved('store'); this.S.keeper.saw = true; }
      this.yaw = dampAngle(this.yaw, toward(P, to), 14, dt); this.v = damp(this.v, want, 10, dt); const s = Math.min(this.v * dt, l); P.x += ((to.x - P.x) / (l || 1)) * s; P.z += ((to.z - P.z) / (l || 1)) * s; P.y = damp(P.y, this.level.physics.ground(P.x, P.z, P.y + 0.26).y, 22, dt); if ((this.sq = (this.sq || 0) - dt) < 0) { this.sq = rnd(0.7, 1.4); if (d < 7) G.audio.squeak(); }
    }
    const T = this.level.time, run = this.st === 'run' ? 1 : 0, g = this.group; g.position.copy(P); g.position.y += Math.abs(Math.sin(T * 22)) * 0.02 * run; g.rotation.set(run ? 0 : -0.16 - 0.1 * Math.sin(T * 9) * this.out, this.yaw, 0, 'YXZ'); this.tail.rotation.y = Math.sin(T * (run ? 16 : 2)) * (run ? 0.25 : 0.12);
  }
  /** In among the stones of the wall. */
  #gone() { this.st = 'home'; this.group.visible = false; this.game.audio.squeak(); if (this.game.state === 'play') this.game.hud.hint('It is gone. The woman at the counter would like to know', 6); }
}

// ---------------------------------------------------------------- behind the counter

const WHO = 'The woman at the counter', LOOK = { who: 'keeper', woman: true, tone: 'deep', old: 0.45, stout: 1.06, hair: { tint: [0.03, 0.026, 0.024], cut: 0.2, bun: 0.04, fringe: 0.03 }, rings: true, trim: '#efe6cc', top: { color: '#2c6b4f', print: 'flowers' }, size: 1.05 };
const FEED = 'feed', THANK = 'thank', SAY = {
  call: ['Good day, cat. Come in, it is cooler in here.', 'You again. Good.'], missing: 'Did you hear that? In the back room. That is my mouse.',
  can: ['I heard that. They all have a dent on one side, and now I know why.', 'Leave it there. It is not going anywhere.', 'That was a can. It is always a can.'], bell: ['Is somebody at my bicycle?', 'I can hear you out there.'], fled: 'There it goes! Out, out, out!',
  tell: ['That is my paper you are sitting on.', 'No, stay. It is from last week, and I have read it twice.', 'I opened some sardines for my lunch. One of them can be yours.', FEED], ask: ['Now I will ask you for something. There is a mouse in the back room, behind the flour.', 'I hear it all day long. But by the time I am off this stool, it is gone.', 'You do not have to hurt it. Just show it the door.'],
  none: ['It is still back there. I heard it a minute ago.', 'Behind the beads, where the flour is. Go slowly, and it will look out.'],
  out: ['So that is what it looks like. It ran right past my feet and out of the door.', 'A whole month I have been listening to that mouse. Thank you, cat.', THANK, 'I put a dish outside for you, next to the step. It will not be empty when you come by.'],
  later: ['Nothing in the flour this week but flour.', 'Your dish is outside, next to the step.', 'Sit as long as you like. Nobody else is in a hurry either.'],
};
class Keeper extends Toy {
  exit = 'Hop down';
  constructor(level, k, S) {
    super(level, 'store'); this.k = k; this.S = S; const y = BAR.top, E = level.env; this.g = new Islander(E, LOOK, 'sit'); const s = k.world(STOOL.x, F + STOOL.up, STOOL.z); this.g.group.position.copy(s); this.g.group.rotation.y = this.yaw = k.yaw + HALF; level.scene.add(this.g.group); this.at = k.world(STOOL.x, F, STOOL.z); this.seat = k.world(0.76, y + 0.006, -2.6); this.face = k.world(0.76, y + 0.25, -2.6); this.head = k.world(STOOL.x, F + 1.75, STOOL.z);
    this.view = { yaw: this.yaw - 1.2, pitch: 0.22, dist: 2.15, look: k.world(0.44, y + 0.27, -2.62) }; this.pat = [new V(), new V()]; this.said = {}; this.talk = this.rest = this.deaf = 0; this.out = 99; this.in = 0; this.i0 = 0;
    // On the counter: a newspaper, and an open can of sardines
    const g = (this.things = new THREE.Group()); g.position.copy(k.world(0, y, 0)); g.rotation.y = k.yaw; level.scene.add(g); const paper = new THREE.PlaneGeometry(0.56, 0.4, 14, 8).rotateX(-HALF), P = paper.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, 0.003 + 0.012 * smooth(0.2, 0.28, Math.abs(x)) * (z > 0 ? 1 : 0.3) + 0.0015 * Math.sin(x * 40)); } paper.computeVertexNormals(); mesh(paper, mat(0xffffff, 0.95, { map: news(), side: THREE.DoubleSide }), g, 0.7, 0, -2.6).rotation.y = HALF + 0.12;
    const tin = new THREE.Group(); tin.position.set(0.52, 0, -3.02); tin.rotation.y = 0.4; g.add(tin); const steel = mat(0xb9b7ab, 0.32, { metalness: 0.5, envMap: E, envMapIntensity: 0.8 }), box = turn([[0.0, 0.002], [0.05, 0.002], [0.053, 0.006], [0.053, 0.026], [0.0545, 0.028], [0.051, 0.028], [0.051, 0.008], [0, 0.007]], 28).scale(1, 1, 0.68); mesh(box, steel, tin); mesh(cyl(0.05, 0.004, 26).scale(1, 1, 0.68), mat(0x9c7a3a, 0.2, { envMap: E, envMapIntensity: 0.6 }), tin, 0, 0.018, 0); mesh(cyl(0.008, 0.066, 12).rotateX(HALF), steel, tin, -0.056, 0.033, 0); this.silver = mat(0x9fa9ad, 0.3, { metalness: 0.35, envMap: E, envMapIntensity: 0.8 }); for (let i = 0; i < 3; i++) mesh(fish(0.088), this.silver, tin, 0.002, 0.022, -0.02 + i * 0.019).rotation.y = i % 2 ? Math.PI : 0; this.sardine = mesh(fish(0.088), this.silver, level.scene); this.sardine.visible = false; this.tin = k.world(0.52, y + 0.03, -3.02); level.fades.push({ m: g, x: this.at.x, z: this.at.z, r: 0, from: 0, to: 24 });
    level.log.add({ id: 'store', act: 'store', title: 'A mouse in the flour', from: 'The woman at the counter of the little store', about: 'There is a mouse in the back room of the little store, behind the house next to Pirates Hideaway. Nobody has to hurt it. It only has to find the door.', begun: () => this.game.noted(ASKED), done: () => this.game.noted(DONE), next: () => (this.game.noted(OUT) ? 'It is out. Go and tell the woman at the counter' : ['Go through the beads to the back room, and look behind the flour', 'It ran behind the wooden crate. Look there', 'Now it is behind the cartons. Look there'][S.mouse.i]), marks: () => { const o = this.game.noted(OUT) ? this.at : S.mouse.mid; return [{ x: o.x, z: o.z, near: 5, label: 'The little store' }]; } });
  }
  earn(n, label, pos, quest) { return give(this, n, label, pos, quest); }
  speak(text, next) { const G = this.game; this.talk = Math.max(1.3, G.audio.murmur(text, 176, true) || 0); if (!G.audio.ctx) this.talk = 2; return G.hud.say(WHO, text, this.talk + 2.3, { portrait: CAMEO, next }); }
  pick(k) { const L = SAY[k], n = (this.said[k] = (this.said[k] ?? -1) + 1); return L[n % L.length]; }
  /** Something she can hear from her stool. She does not answer everything. */
  hears(what, wait) { if (this.deaf > 0 || this.cat.host === this) return; this.deaf = 14; this.level.later(wait, () => { if (this.game.state === 'play' && this.cat.host !== this && this.talk <= 0 && this.near < 16) { this.speak(this.pick(what)); this.look = 3; } }); }
  markers() { return [{ pos: this.head, label: WHO }]; }
  target(p) { const c = inside(this.k, p.pos), up = Math.abs(c.y - BAR.top + F) < 0.15; return this.rest > 0 || p.host || !p.grounded || c.x < BAR.x0 - 0.3 || flat(p.pos, this.seat) > (up ? 2.4 : 1.7) || c.y > 1.6 ? null : { pos: this.face, label: this.game.noted(FED) && !this.owed ? 'Sit on her paper' : this.owed ? 'Tell her' : 'Hop up to her', range: 2.5, weight: -0.2, act: () => this.#sit(p) }; }
  /** The mouse is out, and she has not been thanked yet. */
  get owed() { return this.game.noted(OUT) && !this.game.noted(DONE); }
  #sit(p) { this.from = p.pos.clone(); this.t = 0; this.began = false; this.paid = false; p.attach(this); this.game.audio.jump(); this.game.hud.hush(); (this.g.real || this.g).stroke = 0; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), S = this.play, u = smooth(0, 0.5, t), eat = this.eat; p.pos.lerpVectors(this.from, this.seat, u); p.pos.y += Math.sin(u * Math.PI) * 0.32; p.yaw = dampAngle(p.yaw, this.k.yaw - HALF + (eat ? -0.75 : 0.55), u < 1 ? 7 : 4, dt); p.hostSpeed = 0; p.grounded = true; p.happy = 1; p.pose = t < 0.5 ? 'rise' : eat && eat > 1.2 ? 'stalk' : t < 0.9 ? 'stand' : t < 2.4 ? 'sit' : 'loaf'; p.model.purr = damp(p.model.purr || 0, t > 1.6 ? 1 : 0, 2, dt); p.gaze = this.work ? this.sardine.position : eat ? null : t > 0.9 ? this.g.facing(tmp2) : null; if (t >= 0.5 && t - dt < 0.5) this.game.audio.rustle(0.16);
    // Her hand: between the ears and down the neck
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw); if (!this.work) { this.pat[0].set(p.pos.x + s * 0.15, p.pos.y + 0.4, p.pos.z + c * 0.15); this.pat[1].set(p.pos.x - s * 0.02, p.pos.y + 0.29, p.pos.z - c * 0.02); } if (!this.paid && (this.g.real || this.g).stroke > 1.7 && !this.work) { this.paid = true; this.game.particles.hearts?.(tmp.copy(p.pos).setY(p.pos.y + 0.6), 3); if (this.level.time - (this.last ?? -99) > 60) { this.last = this.level.time; this.earn(2, 'Right behind the ears', tmp); } }
    if (!this.began && t > 1.1) { this.began = true; this.#begin(); } this.#tell(dt, p);
    if (t > 0.6 && input.hit('act')) { if (S?.line) { this.#next(); return true; } if (!this.play && this.began && t > 1.6) return this.#off(p); } return t > 0.8 && (mv.mag > 0.4 || input.hit('jump')) ? this.#off(p) : true;
  }
  #off(p) { const a = this.k.yaw + HALF; p.yaw = a; p.vel.set(Math.sin(a) * 3.4, 2.4, Math.cos(a) * 3.4); return false; }
  /** What she says when a cat sits down. Two of the lines are something she does. */
  #begin() { const G = this.game, l = this.owed ? [...SAY.out] : G.noted(DONE) ? [this.pick('later')] : [...(G.noted(FED) ? [] : SAY.tell), ...(G.noted(ASKED) ? [this.pick('none')] : SAY.ask)]; this.play = { l, i: 0, wait: 0.3 }; }
  #tell(dt, p) {
    const S = this.play; if (!S) return; if (S.line) { S.age += dt; return; } if ((S.wait -= dt) > 0) return; if (S.i >= S.l.length) { this.play = null; return; } const now = S.l[S.i];
    if (now === FEED) { if (this.#feed(dt, p)) { S.i++; S.wait = 0.2; } return; } if (now === THANK) { this.#thank(); S.i++; S.wait = 1.4; return; }
    if (now === SAY.ask[0] && !this.game.noted(ASKED)) { this.game.note(ASKED); this.level.log.began('store'); } S.i++; S.full = this.speak(now, S.i < S.l.length ? 'Continue' : 'Done'); S.line = true; S.age = 0;
  }
  #shut(more) { const S = this.play; if (S) { S.line = false; S.wait = more ? 0 : 0.3; } this.talk = 0; this.game.audio.hushSpeech(); if (more) this.game.hud.linger(); else this.game.hud.hush(); }
  #next() { const S = this.play; if (!S?.line) return; if (S.age < S.full) { S.age = S.full; this.game.hud.sayAll(); return; } this.#shut(S.i < S.l.length && S.l[S.i] !== FEED && S.l[S.i] !== THANK); }
  /** One sardine goes from the can to the paper, and then it is gone. */
  #feed(dt, p) {
    const t = (this.eat = (this.eat || 0) + dt), G = this.game, o = this.sardine, to = this.k.world(0.55, BAR.top + 0.018, -2.8); this.work = t < 1.5; if (t < 1.5) { const u = smooth(0.25, 1.05, t); this.pat[0].copy(this.tin).setY(this.tin.y + 0.03); this.pat[1].copy(to).setY(to.y + 0.04); (this.g.real || this.g).stroke = 0.62 * u + 0.3 * smooth(1.05, 1.5, t); o.visible = t > 0.25; o.scale.setScalar(1); o.position.lerpVectors(this.tin, to, u); o.position.y += Math.sin(u * Math.PI) * 0.07; o.rotation.set(0, this.k.yaw + 0.5, 0); if (t - dt < 0.25 && t >= 0.25) G.audio.lap(); return false; }
    if ((this.tick = (this.tick || 0) - dt) < 0) { this.tick = 0.27; G.audio.lap(); this.dip = !this.dip; } p.model.lookT.pitch = 0.45 + (this.dip ? 0.15 : 0); p.model.lookT.yaw = 0; o.scale.setScalar(1 - 0.85 * smooth(1.8, 3.2, t)); if (t < 3.3) return false; o.visible = false; this.eat = 0; this.work = false; G.note(FED); this.earn(3, 'A sardine', tmp.copy(p.pos).setY(p.pos.y + 0.4)); return true;
  }
  #thank() { const G = this.game; if (G.noted(DONE)) return; G.note(DONE); this.earn(5, 'No more mouse', this.face, true); G.audio.gain(8); G.particles.sparkle(tmp.copy(this.face).setY(this.face.y + 0.35), 24); this.cat.happy = 4; this.level.log.ended('store'); this.S.dish.fill(); }
  /** What she has not said yet she says next time. But a thank you is a thank you, even if somebody is in a hurry. */
  released(p) { p.gaze = null; p.model.purr = 0; this.rest = 0.8; const S = this.play; if (S?.line) this.#shut(false); if (S && S.l.includes(THANK) && S.i > 0) this.#thank(); this.play = null; this.work = false; this.eat = 0; this.sardine.visible = false; }

  update(dt) {
    const p = this.cat, G = this.game, d = (this.near = flat(p.pos, this.at)), on = p.host === this, live = G.state === 'play'; this.rest -= dt; this.talk -= dt; this.deaf -= dt; this.look = Math.max(0, (this.look || 0) - dt); this.g.group.visible = d < 34; if (d > 26) this.out += dt; if (d > 34) return;
    const c = inside(this.k, p.pos), here = c.x > X.mid && c.x < X.side && c.z > D && c.z < -0.3 && c.y > -0.3 && c.y < 3; this.in = here ? this.in + dt : 0; if (live && !p.host && this.in > 0.7 && this.out > 20 && this.talk <= 0) { this.out = 0; this.deaf = 6; this.speak(this.owed || G.noted(DONE) || G.noted(FED) ? SAY.call[1] : SAY.call[0]); }
    // Once in a while there is a noise from the back
    if (live && !p.host && this.in > 16 && !this.told && !G.noted(ASKED) && this.talk <= 0 && this.deaf < 0) { this.told = true; this.speak(SAY.missing); } if (this.saw) { this.saw = false; if (live && !on) { G.audio.hushSpeech(); this.speak(SAY.fled); this.deaf = 8; } }
    const m = this.S.mouse, seen = m.group.visible && m.st === 'run' && inside(this.k, m.pos, tmp2).x > X.mid, mood = on && this.t > 0.9 ? 'pet' : 'sit', s = { mood, talk: this.talk > 0 ? 1 : 0, cat: seen ? m.pos : here || on || d < 5 ? tmp.copy(p.pos).setY(p.pos.y + 0.3).clone() : null, pat: on ? this.pat : null }; if (d < 16) this.g.update(dt, s); else if ((this.lag = (this.lag || 0) + dt) > 0.1) { this.g.update(this.lag, s); this.lag = 0; }
  }
}
/** A page of a newspaper: columns of gray lines and a picture of a boat. Nothing on it can be read. */
const news = () => canvasTexture(384, 272, (g) => {
  const R = rng(19); g.fillStyle = '#b9b3a2'; g.fillRect(0, 0, 384, 272); g.fillStyle = '#4a4741'; for (const [x, w] of [[14, 172], [200, 170]]) { for (let i = 0, q = x; q < x + w - 14; i++) { const l = 8 + R() * 22; g.fillRect(q, 14, Math.min(l, x + w - q), 15); q += l + 6; } } g.strokeStyle = 'rgba(60,56,50,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(192, 8); g.lineTo(192, 264); g.stroke();
  g.fillStyle = 'rgba(74,71,65,.62)'; for (let c = 0; c < 6; c++) { const x = 14 + c * 61 + (c > 2 ? 4 : 0); for (let y = 40; y < 262; y += 5) { if (c < 2 && y > 60 && y < 150) continue; if (R() < 0.05) continue; let q = x; while (q < x + 50) { const l = 3 + R() * 9; g.fillRect(q, y, Math.min(l, x + 52 - q), 1.9); q += l + 2; } } }
  g.fillStyle = '#8f8c82'; g.fillRect(14, 62, 113, 86); g.fillStyle = '#6d6c66'; g.fillRect(14, 116, 113, 32); g.fillStyle = '#d5d0c2'; g.beginPath(); g.moveTo(66, 70); g.lineTo(66, 112); g.lineTo(96, 112); g.fill(); g.beginPath(); g.moveTo(62, 74); g.lineTo(62, 112); g.lineTo(40, 112); g.fill(); g.fillStyle = '#35332e'; g.beginPath(); g.moveTo(36, 114); g.lineTo(100, 114); g.lineTo(92, 124); g.lineTo(44, 124); g.fill();
});

// ---------------------------------------------------------------- the dish by the step

/** It is there from the day on which the mouse has left, and it is full again whenever she comes back. */
class Dish extends Toy {
  exit = 'Stop';
  constructor(level, k) {
    super(level, 'store'); const E = level.env, w = k.world(2.3, 0, 0.3), g = (this.g = new THREE.Group()); w.y = level.physics.ground(w.x, w.z, k.o.y + 0.5).y; this.at = w; g.position.copy(w).y += 0.004; g.rotation.y = k.yaw + 0.3; const near = new THREE.Group(); near.add(g); level.scene.add(near); level.fades.push({ m: near, x: w.x, z: w.z, r: 0, from: 0, to: 60 }); mesh(turn([[0, 0.008], [0.07, 0.008], [0.092, 0.03], [0.101, 0.032], [0.1, 0.036], [0.09, 0.0345], [0.072, 0.0], [0, 0.0]], 30), mat(0x2f62a4, 0.3, { envMap: E, envMapIntensity: 0.6, side: THREE.DoubleSide }), g); const silver = mat(0x9fa9ad, 0.35, { metalness: 0.3, envMap: E, envMapIntensity: 0.7 }), R = rng(3);
    this.food = new THREE.Group(); g.add(this.food); for (let i = 0; i < 5; i++) { const o = mesh(fish(R.range(0.075, 0.095)), silver, this.food, R.range(-0.022, 0.022), 0.016 + i * 0.0045, R.range(-0.022, 0.022)); o.rotation.set(0, i * 1.35 + R(), 0); } this.view = { yaw: k.yaw - 0.5, pitch: 0.34, dist: 2.1, look: w.clone().setY(w.y + 0.2) }; this.full = true; this.#on(this.game.noted(DONE));
  }
  #on(v) { this.show = v; this.g.visible = v; this.food.visible = this.full; }
  fill() { this.full = true; this.#on(true); }
  earn(n, label, pos) { return give(this, n, label, pos); }
  markers() { return this.show && this.full ? [{ pos: this.at, label: 'Your dish' }] : []; }
  target(p) { return this.show && this.full && !p.host && p.grounded && flat(p.pos, this.at) < 1.1 && Math.abs(p.pos.y - this.at.y) < 0.4 ? { pos: this.at, label: 'Eat', range: 1.2, sight: true, act: () => { this.t = 0; this.from = p.pos.clone(); this.a = toward(p.pos, this.at); p.attach(this); } } : null; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.4, t), a = this.a; p.yaw = dampAngle(p.yaw, a, 9, dt); p.pos.set(lerp(this.from.x, this.at.x - Math.sin(a) * 0.36, u), 0, lerp(this.from.z, this.at.z - Math.cos(a) * 0.36, u)); p.pos.y = this.level.physics.ground(p.pos.x, p.pos.z, this.at.y + 0.3).y; p.hostSpeed = 0; p.grounded = true; p.pose = 'stalk'; p.happy = 1; p.gaze = null; p.model.purr = 0.6; p.model.lookT.yaw = 0; p.model.lookT.pitch = 0.4 + (this.dip ? 0.16 : 0); if (t > 0.5 && (this.tick = (this.tick || 0) - dt) < 0) { this.tick = 0.27; this.dip = !this.dip; this.game.audio.lap(); }
    const n = this.food.children, left = Math.ceil(5 * (1 - smooth(0.7, 3.6, t))); n.forEach((o, i) => { o.visible = i < left; }); if (t > 3.7) { this.full = false; this.food.visible = false; this.earn(2, 'Lunch', tmp.copy(p.pos).setY(p.pos.y + 0.4)); return false; } return !(t > 0.7 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act')));
  }
  released(p) { p.model.purr = 0; if (this.full) for (const o of this.food.children) o.visible = true; }
  update() { if (!this.show || this.full) return; if (flat(this.cat.pos, this.at) > 28) { for (const o of this.food.children) o.visible = true; this.fill(); } }
}

/** All of it, for the list in index.js. */
export function storeToys(level, store) {
  if (!store) return []; const k = store.k, S = {}; S.keeper = new Keeper(level, k, S); S.mouse = new Mouse(level, k, S); S.dish = new Dish(level, k); const cans = new Cans(level, k, S); store.in.late.push(cans.root); return [S.keeper, S.mouse, new Beads(level, k, S), cans, ...places(level, k, S), S.dish];
}

/** Her portrait for what she says: the cream boards behind her with a shelf on them, black hair pinned up, gold rings, and the green dress. */
const CAMEO = `<svg class="cameo" viewBox="0 0 100 120" aria-hidden="true"><defs><clipPath id="kc"><ellipse cx="50" cy="60" rx="41" ry="51"/></clipPath><linearGradient id="kw" x2="0" y2="1"><stop offset="0" stop-color="#efe4c2"/><stop offset="1" stop-color="#d6c79c"/></linearGradient><linearGradient id="ks" x2="1"><stop offset="0" stop-color="#8a5a3f"/><stop offset=".45" stop-color="#744931"/><stop offset="1" stop-color="#4f3021"/></linearGradient></defs>
  <ellipse cx="50" cy="60" rx="41" ry="51" fill="url(#kw)"/><g clip-path="url(#kc)"><path d="M22 6v110M79 6v110" stroke="#c4b383" stroke-width="1"/><path d="M4 40h92v4H4z" fill="#f6f1e2"/><path d="M4 44h92v2H4z" fill="#a8976b" opacity=".6"/><g><path d="M10 24h9v16h-9z" fill="#c23a2c"/><path d="M10 29h9v5h-9z" fill="#f3ead2"/><path d="M21 24h7v16h-7z" fill="#2f62a4"/><path d="M21 29h7v5h-7z" fill="#f3ead2"/><path d="M75 21h8v19h-8z" fill="#e0b13a"/><path d="M75 21h8v3h-8z" fill="#2f4f94"/><path d="M85 21h8v19h-8z" fill="#e0b13a"/><path d="M85 21h8v3h-8z" fill="#2f4f94"/></g>
  <path d="M6 126c0-21 15-29 27-31 7 4 27 4 34 0 12 2 27 10 27 31z" fill="#2c6b4f"/><path d="M24 102c-3 7-4 14-4 22M76 102c3 7 4 14 4 22" stroke="#1c4a36" stroke-width="1.6" fill="none"/><g fill="#efe6cc"><circle cx="17" cy="110" r="2.2"/><circle cx="30" cy="103" r="2"/><circle cx="35" cy="114" r="2.3"/><circle cx="50" cy="112" r="2.1"/><circle cx="64" cy="115" r="2.2"/><circle cx="71" cy="103" r="2"/><circle cx="83" cy="111" r="2.2"/></g><g fill="#d79a2c"><circle cx="17" cy="110" r=".8"/><circle cx="30" cy="103" r=".7"/><circle cx="35" cy="114" r=".8"/><circle cx="50" cy="112" r=".8"/><circle cx="64" cy="115" r=".8"/><circle cx="71" cy="103" r=".7"/><circle cx="83" cy="111" r=".8"/></g>
  <path d="M41 78h18v13c-2 9-16 9-18 0z" fill="#4d2f20"/><path d="M36.5 93.5q13.5 11 27 0" stroke="#efe6cc" stroke-width="3" fill="none" stroke-linecap="round"/>
  <ellipse cx="50" cy="19" rx="11" ry="8.5" fill="#1b1614"/><path d="M43 17q7-5 14 0M42 21q8-4 16 0" stroke="#3c332e" stroke-width="1" fill="none"/><path d="M26.5 60c-4-22 4-38 23.5-38s27.500 16 23.500 38l-5-6V42H31.500v12z" fill="#1b1614"/>
  <path d="M29 51.500c-4-2-6 1-5.200 5.500.8 4 3 6.500 5.700 6.500zM71 51.500c4-2 6 1 5.200 5.500-.8 4-3 6.500-5.700 6.500z" fill="#5d3a28"/><g fill="none" stroke="#e8b63c" stroke-width="1.700"><circle cx="26.500" cy="66.500" r="2.800"/><circle cx="73.500" cy="66.500" r="2.800"/></g>
  <path d="M50 29c13.500 0 21 8 21 21 0 8.500-1.300 15.500-4.800 22C62.800 78.500 57 83.500 50 83.500S37.200 78.500 33.800 72C30.300 65.500 29 58.500 29 50c0-13 7.500-21 21-21z" fill="url(#ks)"/><path d="M29.200 48c0-14 7-22 20.800-22s20.800 8 20.800 22c-2-8-6-12.500-10-14-6 2.500-16 2.500-22 0-4 1.500-7.600 6-9.600 14z" fill="#1b1614"/><path d="M33 38q7-9 17-9M67 38q-6-8-15-9" stroke="#4a403a" stroke-width=".9" fill="none"/>
  <path d="M41.500 65q-3 3-3.400 6.500M58.500 65q3 3 3.400 6.500M43 42.500q7-1.400 14 0" stroke="#3d2418" stroke-width="1" fill="none" stroke-linecap="round" opacity=".6"/><path d="M34 63.500q3.500-3 7.500-.8M66 63.500q-3.500-3-7.500-.8" stroke="#a3694c" stroke-width="2.600" fill="none" stroke-linecap="round" opacity=".5"/>
  <path d="M50 49c-1.200 5-5.600 7.500-5.600 11.200 0 3.100 2.500 4.200 5.600 4.200s5.600-1.100 5.600-4.200C55.600 56.500 51.200 54 50 49z" fill="#8a5a41"/><path d="M45.600 62.400q4.400 3.300 8.800 0" stroke="#3d2418" stroke-width="1.300" fill="none" stroke-linecap="round"/>
  <path d="M40.500 71q4.800-2.600 9.500-1.300 4.700-1.300 9.500 1.300-3.500 6.500-9.500 6.500T40.500 71z" fill="#9c4a42"/><path d="M42 71.300q8 3.600 16 0-3 3.800-8 3.800t-8-3.800z" fill="#f3ebdf"/>
  <g fill="#f1e8da"><path d="M35 53.500q4.800-4.800 9.600 0-4.800 3.200-9.600 0zM55.400 53.500q4.800-4.800 9.600 0-4.800 3.200-9.600 0z"/></g><g fill="#24120a"><circle cx="40" cy="53" r="2.300"/><circle cx="60" cy="53" r="2.300"/></g><g fill="#fff"><circle cx="39.300" cy="52.200" r=".7"/><circle cx="59.300" cy="52.200" r=".7"/></g><path d="M34.300 54q5.300-5.700 10.800-.5M54.900 53.500q5.500-5.200 10.800.5" stroke="#24120a" stroke-width="1.700" fill="none" stroke-linecap="round"/><path d="M36.500 57.200q3.600 1.800 7.200.2M56.300 57.400q3.600 1.600 7.200-.2" stroke="#3d2418" stroke-width=".9" fill="none" stroke-linecap="round" opacity=".6"/><path d="M34.500 47q5-3.400 10.300-1.400M55.200 45.600q5.300-2 10.300 1.400" stroke="#1f1714" stroke-width="1.900" fill="none" stroke-linecap="round"/></g>
  <g fill="none"><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#5a3614" stroke-width="7"/><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#e2b45a" stroke-width="4.500"/><ellipse cx="50" cy="60" rx="43" ry="53" stroke="#fff0c0" stroke-width="1.200" stroke-dasharray="1 5" stroke-linecap="round"/></g></svg>`;
