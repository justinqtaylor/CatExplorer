import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, damp, dampAngle, rng, smooth } from '../../core/util.js';
import { makeHen } from '../../entities/animals.js';
import { makeChick } from '../../entities/babies.js';
import { Toy } from '../toy.js';

// Under the Brown House three eggs lie in a coil of rope, and the hen is nowhere to be seen. A warm cat will do just as well. Once they have hatched she comes in by the door, and from then on they live down there.

const V = THREE.Vector3, NEED = 16, tmp = new V(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), rnd = (a, b) => a + (b - a) * Math.random();
/** Where the hen walks, from the nest. */
const WALK = [[-0.75, -2.3], [0.4, -1.8], [-0.8, -0.8], [0.6, -0.9], [-0.7, 1.2], [0.5, 1.6], [2.1, -1.2], [2.0, 0.3], [0.7, 0.75]];

/** The way in by the door, from the nest: down the steps, round the heap of salt, between the posts. */
const HOME = [[3.6, 11.75], [3.65, 10.95], [4.2, 10.4], [4.8, 9.9], [4.8, 4.8], [3.2, 4.1], [2.2, 2.8], [1.7, 1.7], [0.28, 0.72]], RUN = 2.7;
/** How high she stands on the steps inside the door, over the dirt. */
const STEP = (z) => (z > 12.36 ? 1.295 : z > 12.17 ? 0.62 : z > 11.87 ? 0.3 : 0);

/** `nest`: { x, y, z, floor(x, z), posts: [[x, z, r]] }. y: the dirt under the rope. */
export class Nest extends Toy {
  constructor(level, nest) {
    super(level, 'nest'); this.n = nest; this.pos = new V(nest.x, nest.y + 0.24, nest.z); this.heat = 0; this.state = 'eggs'; this.t = 0; this.told = 0; const g = (this.root = new THREE.Group()), R = rng(77); g.position.set(nest.x, nest.y, nest.z); level.scene.add(g);
    const add = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; }, mat = (o) => new THREE.MeshStandardMaterial({ envMap: level.env, envMapIntensity: 0.6, ...o }), straw = [];
    for (let i = 0; i < 190; i++) { const a = R() * 6.283, r = 0.225 * Math.sqrt(R()), l = 0.09 + R() * 0.13; straw.push(new THREE.BoxGeometry(l, 0.0028, 0.0042).rotateZ((R() - 0.5) * 0.7).rotateY(R() * 3.14).translate(Math.cos(a) * r, 0.075 + r * r * 1.9 + R() * 0.025, Math.sin(a) * r)); } add(mergeGeometries(straw), mat({ color: 0xc9a558, roughness: 0.9 }), 0, 0, 0); add(new THREE.CylinderGeometry(0.23, 0.2, 0.06, 20), mat({ color: 0x7a6233, roughness: 1 }), 0, 0.045, 0);
    const pts = []; for (let i = 0; i <= 18; i++) { const a = (i / 18) * Math.PI, y = -Math.cos(a); pts.push(new THREE.Vector2(Math.sin(a) * 0.0235 * (1 - 0.13 * y), y * 0.031)); } const egg = new THREE.LatheGeometry(pts, 24), half = (lo) => new THREE.LatheGeometry(pts.filter((q) => (lo ? q.y < 0.006 : q.y > 0.002)), 16), low = half(true), top = half(false); for (const h of [low, top]) { const P = h.attributes.position; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - 0.004) < 0.006) P.setY(i, P.getY(i) + (i % 2 ? 0.005 : -0.004)); h.computeVertexNormals(); }
    this.eggs = [[-0.035, 0.02, 0.4], [0.034, 0.012, 1.9], [0.002, -0.044, 3.6]].map(([x, z, a], i) => { const m = mat({ color: [0xe9d3b4, 0xf1e6d2, 0xdcb990][i], roughness: 0.55, side: THREE.DoubleSide }), e = add(egg, m, x, 0.112, z), b = [low, top].map((h) => { const q = add(h, m, x, 0.112, z); q.visible = false; return q; }); e.rotation.set(1.35, a, 0, 'YXZ'); return { e, b, m, x, z, a, wob: 0 }; });
    const hen = (this.hen = makeHen(1)); Object.assign(hen, { pos: new V(nest.x + 0.6, 0, nest.z - 0.9), yaw: 0, want: 0, v: 0, goal: 0, t: 1, ph: 0, next: 0, peck: 0 }); level.scene.add(hen.group); this.chicks = this.eggs.map((e, i) => { const k = makeChick(i % 2); Object.assign(k, { pos: new V(nest.x + e.x, 0, nest.z + e.z), yaw: e.a, v: 0, off: [(i - 1) * 0.24, -0.3 - (i % 2) * 0.15], ph: i * 2, out: 0 }); k.group.visible = false; level.scene.add(k.group); return k; });
  }
  markers() { return this.state === 'eggs' ? [{ pos: this.pos, label: 'Something in the rope' }] : this.home ? [{ pos: this.hen.pos, label: 'Hen' }] : []; }
  target(p) { return this.state === 'eggs' && !p.host && flat(p.pos, this.pos) < 1.3 && Math.abs(p.pos.y - this.pos.y) < 0.8 ? { pos: this.pos, label: 'Keep the eggs warm', range: 1.5, act: () => { this.t0 = 0; this.from = p.pos.clone(); p.attach(this); this.game.audio.jump(); } } : null; }
  control(dt, p, input, mv) {
    const t = (this.t0 += dt), u = smooth(0, 0.5, t), A = this.game.audio, was = this.heat; p.pos.lerpVectors(this.from, tmp.set(this.pos.x, this.pos.y - 0.045, this.pos.z), u); p.pos.y += Math.sin(u * Math.PI) * 0.28; p.yaw = dampAngle(p.yaw, 0.9, 4, dt); p.pose = u < 1 ? 'rise' : t < 1.1 ? 'stand' : 'loaf'; p.happy = 1; p.hostSpeed = 0; p.grounded = true; p.model.purr = damp(p.model.purr || 0, t > 1.4 ? 1 : 0, 2, dt);
    if (t > 1.2) { this.heat += dt; this.game.hud.timer(clamp(1 - this.heat / NEED), Math.max(0, Math.ceil(NEED - this.heat)), 'Keeping the eggs warm'); for (const [at, text] of [[5, 'One of them moved'], [10.5, 'Something is tapping']]) if (was < at && this.heat >= at) { A.peep(0.5); this.earn(2, text, this.pos); } if (this.heat > 5 && Math.random() < dt * 0.35) A.peep(0.35); }
    if (this.heat >= NEED) { this.#hatch(); return this.#off(p); } return t > 0.9 && (mv.mag > 0.4 || input.hit('jump') || input.hit('act')) ? this.#off(p) : true;
  }
  /** Down from the nest on the open side. */
  #off(p) { p.yaw = Math.PI / 2; p.vel.set(3.0, 2.6, 0.5); return false; }
  released(p) { p.model.purr = 0; this.game.hud.timer(null); }
  #hatch() { this.state = 'hatch'; this.t = 0; this.game.note('hatched'); }
  /** They hatched on an earlier visit: no eggs, and hen and chicks are about. */
  #settled() { this.state = 'out'; this.home = true; this.eggs.forEach((q) => { q.e.visible = false; }); this.chicks.forEach((k, i) => { k.out = 1.01; k.free = true; k.lift = 0; k.pos.set(this.n.x + 0.5 + k.off[0], 0, this.n.z - 1.1 + k.off[1]); }); }
  /** The halves are trodden down into the straw. */
  #shells(dt) { this.eggs.forEach((q, i) => { if (q.gone >= 1 || !(this.chicks[i].out > 1)) return; q.gone = Math.min(1, (q.gone ?? -0.6) + dt); const u = smooth(0, 1, q.gone); q.b.forEach((b, j) => { b.position.y = (j ? 0.124 : 0.1) - (j ? 0.084 : 0.06) * u; b.scale.setScalar(1 - 0.4 * u); b.visible = q.gone < 1; }); }); }
  /** One after the other: a wobble, a crack, and there it stands. */
  #open(dt) {
    this.t += dt; this.eggs.forEach((q, i) => { const s = this.t - 0.9 - i * 1.3, k = this.chicks[i], w = smooth(-0.9, -0.1, s) * (s < 0 ? 1 : 0); q.e.rotation.z = Math.sin(this.t * 31) * 0.16 * w; if (s < 0 || k.out > 1) return; if (!k.out) { k.out = 0.001; q.e.visible = false; q.b.forEach((b) => { b.visible = true; }); k.group.visible = true; k.squash(); this.game.audio.hiss({ f0: 3600, f1: 2400, t: 0.05, g: 0.09, q: 1.2 }); this.game.audio.peep(1.2); this.earn(2, ['The first one', 'Another one', 'And the last'][i], this.pos); if (i === 2) this.call = this.t + 0.7; }
      k.out = Math.min(1.01, k.out + dt / 0.6); const u = Math.min(1, k.out), c = Math.cos(q.a), n = Math.sin(q.a); q.b[0].rotation.set(0.25 * u, q.a, 0.1); q.b[0].position.y = 0.1; q.b[1].position.set(q.x + n * 0.085 * u, 0.112 + Math.sin(u * Math.PI) * 0.05 + u * 0.012, q.z + c * 0.085 * u); q.b[1].rotation.set(2.6 * u, q.a, 0.5 * u, 'YXZ'); });
    if (this.t > this.call && !this.home) { const h = this.hen; this.home = true; this.way = 1; h.pos.set(this.n.x + 3.6, 0, this.n.z + 12.75); h.up = 1.295; h.yaw = Math.PI; h.v = RUN; this.game.audio.cluck(); }
  }
  /** Keeps somebody who walks out of the posts, the rope and the walls. */
  #clear(q, r) { for (const [x, z, w] of this.n.posts) { const dx = q.x - x, dz = q.z - z, d = Math.hypot(dx, dz) || 1, k = w + r - d; if (k > 0) { q.x += (dx / d) * k; q.z += (dz / d) * k; } } }
  /** In by the door and straight to the nest. */
  #come() { const h = this.hen, w = HOME[this.way - 1]; if (Math.hypot(h.pos.x - this.n.x - w[0], h.pos.z - this.n.z - w[1]) > 0.22) return tmp.set(this.n.x + w[0], 0, this.n.z + w[1]); if (this.way++ === 5) this.game.audio.cluck(); if (this.way <= HOME.length) return this.#come(); this.way = 0; this.state = 'out'; this.t = 0; this.game.audio.cluck(); this.game.hud.hint('Their mother is back', 3.5); return null; }
  #hen(dt, p) {
    const h = this.hen, d = flat(h.pos, p.pos); h.t -= dt; h.goal = 0; let to = this.way ? this.#come() : null; const run = !!to;
    if (!run && !p.host && d < 0.75 && p.speed > 2.5) { h.want = toward(p.pos, h.pos); h.goal = 2.6; h.yaw = dampAngle(h.yaw, h.want, 9, dt); if (!(h.fuss > 0)) { h.fuss = 2; this.game.audio.cluck(); } }
    else if (!run) { const w = WALK[h.next]; to = tmp.set(this.n.x + w[0], 0, this.n.z + w[1]); if (flat(h.pos, to) < 0.15) { if (!h.peck) { h.peck = 1; h.t = rnd(2, 6); } if (h.t < 0) { h.peck = 0; h.next = (h.next + 1 + ((Math.random() * (WALK.length - 1)) | 0)) % WALK.length; h.t = 9; } to = null; } else if (h.t < 0 && !h.peck) { h.next = (h.next + 1) % WALK.length; h.t = 9; } }
    if (to) { h.peck = 0; h.want = toward(h.pos, to); h.goal = run ? RUN : 0.55; h.yaw = dampAngle(h.yaw, h.want, run ? 12 : 5, dt); } h.fuss = Math.max(0, (h.fuss || 0) - dt); h.v = damp(h.v, h.goal, 8, dt); h.pos.x += Math.sin(h.yaw) * h.v * dt; h.pos.z += Math.cos(h.yaw) * h.v * dt; this.#clear(h.pos, 0.12); h.up = damp(h.up || 0, run ? STEP(h.pos.z - this.n.z) : 0, 11, dt); h.pos.y = this.n.floor(h.pos.x, h.pos.z) + h.up; h.group.position.copy(h.pos); h.group.rotation.y = h.yaw;
    h.ph += dt * (3 + h.v * 9); const b = h.bones, w = Math.min(1, h.v * 1.6), jab = h.peck ? Math.max(0, Math.sin(h.ph * 1.7)) * 1.5 : 0; b.l.rotation.x = Math.sin(h.ph * 2) * 0.6 * w; b.r.rotation.x = -b.l.rotation.x; b.body.rotation.x = jab * 0.35; b.neck.rotation.x = jab * 0.75 + Math.sin(h.ph * 4) * 0.12 * w;
  }
  #young(dt, p) {
    const m = this.hen, rest = !p.host && p.grounded && p.speed < 0.3 && p.idle > 2.5 && flat(p.pos, m.pos) < 4 && flat(p.pos, this.pos) < 4, lead = rest ? p : m, s = Math.sin(lead.yaw), c = Math.cos(lead.yaw); let by = 0;
    for (const [i, k] of this.chicks.entries()) {
      const o = rest ? [[-0.24, 0.05], [0.24, -0.02], [0.05, 0.42]][i] : k.off; tmp.set(lead.pos.x + o[0] * c + o[1] * s, 0, lead.pos.z - o[0] * s + o[1] * c); const l = flat(k.pos, tmp); k.v = damp(k.v, l > 0.1 ? Math.min(2.8, 0.25 + l * 2.4) : 0, 10, dt); if (k.v > 0.06) { k.yaw = dampAngle(k.yaw, toward(k.pos, tmp), 9, dt); k.pos.x += Math.sin(k.yaw) * k.v * dt; k.pos.z += Math.cos(k.yaw) * k.v * dt; } else if (rest) by++; const inNest = Math.hypot(k.pos.x - this.n.x, k.pos.z - this.n.z);
      if (k.free) this.#clear(k.pos, 0.05); else if (inNest > 0.36) k.free = true; k.lift = damp(k.lift ?? 0.1, k.free ? 0 : inNest > 0.17 ? 0.2 : 0.1, 12, dt); k.pos.y = this.n.floor(k.pos.x, k.pos.z) + k.lift; k.ph += dt; k.group.position.copy(k.pos); k.group.rotation.y = k.yaw; k.pose(dt, { v: k.v, peck: !rest && k.v < 0.1 && Math.sin(k.ph * 0.9) > 0.4 ? Math.max(0, Math.sin(k.ph * 9)) : 0, flap: smooth(1.5, 2.6, k.v) });
    }
    if (rest && by === 3 && this.level.time - (this.met ?? -99) > 45) { this.met = this.level.time; this.game.audio.peep(1.1); this.game.particles.hearts(tmp.copy(p.pos).setY(p.pos.y + 0.45), 3); this.earn(2, 'Room for three', p.pos); } if (Math.random() < dt * 0.25) this.game.audio.peep(0.5);
  }
  update(dt) {
    const p = this.cat, d = p.pos.distanceTo(this.pos), near = d < 24; if (!this.known) { this.known = true; if (this.game.noted('hatched') || this.level.activities.find((a) => a.id === this.id)?.got >= 10) this.#settled(); } this.root.visible = near; this.hen.group.visible = near && !!this.home; this.chicks.forEach((k) => { k.group.visible = near && k.out > 0; }); if (!near) return; if (this.home) this.#hen(dt, p); if (this.state !== 'eggs') this.#shells(dt);
    if (this.state === 'eggs') { if (p.host !== this) this.heat = Math.max(0, this.heat - dt * 0.2); const k = smooth(4, NEED, this.heat); this.eggs.forEach((q, i) => { q.e.rotation.z = Math.sin(this.level.time * 27 + i) * 0.09 * k * (Math.sin(this.level.time * 1.7 + i * 2) > 0.3 ? 1 : 0); }); }
    else if (this.state === 'hatch') { this.#open(dt); this.chicks.forEach((k, i) => { if (!k.out) return; k.pos.set(this.n.x + this.eggs[i].x, this.n.floor(this.n.x, this.n.z) + 0.085, this.n.z + this.eggs[i].z); k.group.position.copy(k.pos); k.yaw = dampAngle(k.yaw, this.home ? toward(k.pos, this.hen.pos) : this.eggs[i].a + Math.sin(this.level.time * 1.3 + i * 2) * 0.9, 2, dt); k.group.rotation.y = k.yaw; k.pose(dt, { v: 0, peck: 0, flap: smooth(0.8, 0.2, k.out) * 0.8, tilt: Math.sin(this.level.time * 2 + i) * 0.2 }); }); }
    else this.#young(dt, p);
  }
}
