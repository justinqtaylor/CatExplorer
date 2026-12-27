import * as THREE from 'three';
import { clamp, damp, dampAngle, rng, smooth } from '../../core/util.js';
import { Toy } from '../toy.js';

// Things to do upstairs in the White House, see town/whiterooms.js: a window board that the sun lies on, a piano that nobody has tuned, a rocking chair and a sea chest.

const V = THREE.Vector3, tmp = new V(), tmp2 = new V(), M = new THREE.Matrix4(), TURN = new THREE.Matrix4();

export const INDOOR_ACTIVITIES = [
  { id: 'sill', name: 'A warm window', hint: 'Upstairs in the White House, on the sunny side', cap: 6, again: true },
  { id: 'piano', name: 'The old piano', hint: 'Nobody has tuned it. Jump on the keys', cap: 8, again: true },
  { id: 'rocker', name: 'The rocking chair', hint: 'In the bedroom of the White House. It is all about timing', cap: 9, again: true },
  { id: 'chest', name: 'The sea chest', hint: 'In the dining room of the White House. The lid is heavy', cap: 9, again: true },
];

/** The board under the bedroom window is deep, and warm most of the day. */
export class Sill extends Toy {
  constructor(level, pos) { super(level, 'sill'); this.pos = pos; }
  markers() { return [{ pos: this.pos, label: 'Sunny window' }]; }
  target(p) { return p.pos.distanceTo(this.pos) < 1.45 && Math.abs(p.pos.y - this.pos.y) < 0.75 ? { pos: this.pos, label: 'Nap in the window', range: 1.5, act: () => { this.t = 0; this.n = 0; this.from = p.pos.clone(); p.attach(this); this.game.audio.jump(); this.game.hud.hint('Warm. Move to get up', 3); } } : null; }
  control(dt, p, input, mv) {
    const t = (this.t += dt), u = smooth(0, 0.6, t); p.pos.lerpVectors(this.from, this.pos, u); p.pos.y += Math.sin(u * Math.PI) * 0.3; p.yaw = dampAngle(p.yaw, -0.35, 5, dt); p.pose = t < 0.6 ? 'rise' : t < 5 ? 'loaf' : 'sleep'; p.happy = 1; p.hostSpeed = 0; p.grounded = true; p.model.purr = damp(p.model.purr || 0, t > 1.2 ? 1 : 0, 2, dt);
    const n = Math.floor((t - 0.6) / 2.4); if (n > this.n) { this.n = n; this.earn(2, ['Just like that', 'Sun on the belly', 'Zzz'][(n - 1) % 3], p.pos); } if (t > 1 && (mv.mag > 0.3 || input.hit('jump') || input.hit('act'))) { p.yaw = Math.PI / 2; p.vel.set(1.7, 2.6, 0); return false; } return true;
  }
  released(p) { p.model.purr = 0; }
}

const WHITE = 52, SHARP = [1, 0, 1, 1, 0, 1, 1], STEP = [0, 2, 3, 5, 7, 8, 10]; // the lowest key is an A
const PAWS = [[0.055, 0.15], [-0.055, 0.17], [0.05, -0.12], [-0.05, -0.15]];

/** Fifty-two white keys and thirty-six black ones. They go down where a paw is, and each of them has lost its pitch in its own way. */
export class Piano extends Toy {
  constructor(level, at) {
    super(level, 'piano'); this.at = at; const R = rng(31), w = (this.kw = at.w / WHITE), l = at.z1 - at.z0; this.down = new Float32Array(WHITE); this.want = new Float32Array(WHITE); this.off = Array.from({ length: WHITE }, () => 1 + (R() - 0.5) * 0.03); this.dead = new Set([9, 30, 44]); this.paw = PAWS.map(() => ({ x: 0, on: false })); this.found = new Set(); this.live = true; this.mid = at.world(0, at.y + 0.1, (at.z0 + at.z1) / 2);
    const mat = (hex, k) => new THREE.MeshStandardMaterial({ color: hex, roughness: k, envMap: at.env, envMapIntensity: 0.7 }); this.white = new THREE.InstancedMesh(new THREE.BoxGeometry(w - 0.0012, 0.018, l).translate(0, -0.009, l / 2), mat(0xffffff, 0.4), WHITE); this.black = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0115, 0.016, l * 0.62).translate(0, 0.005, l * 0.31), mat(0x15120f, 0.35), WHITE); this.sharps = []; const c = new THREE.Color(); for (let i = 0; i < WHITE; i++) { this.white.setColorAt(i, c.set(0xe6dabb).multiplyScalar(0.82 + R() * 0.24)); if (SHARP[i % 7] && i < WHITE - 1) this.sharps.push(i); } this.black.count = this.sharps.length;
    for (const m of [this.white, this.black]) { m.receiveShadow = true; m.castShadow = false; m.position.set(...at.place(0, at.y, at.z0)); m.rotation.y = at.ry; at.group.add(m); } this.#show();
  }
  #show() { this.sharps.forEach((i, j) => { M.makeTranslation((i - WHITE / 2 + 1) * this.kw, 0, 0); this.black.setMatrixAt(j, M); }); for (let i = 0; i < WHITE; i++) { M.makeRotationX(this.down[i] * 0.062).setPosition((i + 0.5 - WHITE / 2) * this.kw, 0, 0); this.white.setMatrixAt(i, M); } this.white.instanceMatrix.needsUpdate = this.black.instanceMatrix.needsUpdate = true; this.white.computeBoundingSphere(); this.black.computeBoundingSphere(); }
  /** One key: three strings that no longer agree, and the knock of the hammer. */
  #note(i, k = 1) {
    this.down[i] = 1; this.live = true; const A = this.game.audio, f = 27.5 * 2 ** (Math.floor(i / 7) + STEP[i % 7] / 12) * this.off[i], long = Math.max(0.35, 2.6 - i * 0.042), g = 0.075 * k * (f < 90 ? 1.25 : 1); A.hiss({ f0: 900, f1: 420, t: 0.035, g: 0.045 * k, q: 0.8 }); if (this.dead.has(i)) { A.tone({ f: 190, f1: 120, t: 0.05, g: 0.06 * k, type: 'triangle' }); return; }
    for (const [m, v, d, type] of [[1, 1, 1, 'triangle'], [1.0065, 0.75, 0.8, 'triangle'], [2.004, 0.4, 0.55, 'sine'], [3.01, 0.22, 0.35, 'sine'], [4.03, 0.1, 0.22, 'sine']]) if (f * m < 7000) A.tone({ f: f * m, t: long * d, g: g * v, type, wet: 0.7, a: 0.003 });
    const zone = Math.floor((i * 8) / WHITE); if (!this.found.has(zone)) { this.found.add(zone); this.earn(1, ['Boom', 'Plunk', 'Plonk', 'Clonk', 'Plink', 'Pling', 'Ding', 'Tink'][zone], this.mid); if (this.found.size === 8) this.found.clear(); }
  }
  #key(x) { return Math.max(0, Math.min(WHITE - 1, Math.floor(x / this.kw + WHITE / 2))); }
  markers() { return [{ pos: this.mid, label: 'Piano' }]; }
  target(p) { const c = this.at.local(p.pos, tmp); return !p.host && Math.abs(c.x) < 0.95 && c.z > 0.15 && c.z < 1.5 && c.y < this.at.y - 0.15 && c.y > -0.2 ? { pos: this.mid, label: 'Press a key', range: 1.6, weight: 0.3, act: () => { const q = this.at.local(p.pos, tmp), to = this.at.world(q.x, 0, 0.4, tmp2); p.yaw = Math.atan2(to.x - p.pos.x, to.z - p.pos.z); p.swat(); this.#note(this.#key(q.x)); } } : null; }
  update(dt) {
    const p = this.cat, c = this.at.local(p.pos, tmp); if (Math.abs(c.x) > 6 || Math.abs(c.z) > 6) return; const on = !p.host && p.grounded && Math.abs(c.y - this.at.y) < 0.09 && c.z > 0.3 && c.z < 0.68 && Math.abs(c.x) < 0.72; if (!on && !this.live) return; this.want.fill(0);
    if (on) { const a = p.yaw - this.at.yaw, s = Math.sin(a), k = Math.cos(a), fell = !this.was; let n = 0; PAWS.forEach(([x, z], i) => { const lx = c.x + x * k + z * s, lz = c.z - x * s + z * k, q = this.paw[i]; if (lz < 0.36 || lz > 0.62 || Math.abs(lx) > this.at.w / 2) { q.on = false; return; } const key = this.#key(lx); this.want[key] = 1; if (!q.on ? fell || n++ < 1 : Math.abs(lx - q.x) > 0.085 + i * 0.012) { q.on = true; q.x = lx; this.#note(key, fell ? 1.1 : 0.55 + Math.min(0.45, p.speed * 0.2)); } }); } else for (const q of this.paw) q.on = false;
    this.was = on; let busy = on; for (let i = 0; i < WHITE; i++) { this.down[i] = this.want[i] > this.down[i] ? damp(this.down[i], 1, 30, dt) : damp(this.down[i], this.want[i], 11, dt); if (this.down[i] > 0.004) busy = true; else this.down[i] = 0; } this.live = busy; this.#show();
  }
}
const PACE = 3.5, FAR = 0.285, CUSHION = 0.5; // how fast it swings, the lean (forward) at which it throws her off, the height of the seat

/** The rocking chair. It rolls on its runners like a wheel on the floor: `th` is how far it leans forward, `om` how fast. A push while it swings back makes it go further, one while it comes forward brakes it. */
export class Rocker extends Toy {
  exit = 'Hop off';
  constructor(level, c) { super(level, 'rocker'); this.c = c; this.th = this.om = this.rest = this.wait = 0; this.seat = new V(); this.#pose(); }
  /** Where a point of the chair is now: y up from the floor, z toward its front. */
  #at(y, z, out) { const { r, at, yaw } = this.c, s = Math.sin(this.th), k = Math.cos(this.th), f = r * this.th + z * k + (y - r) * s; return out.set(at.x + Math.sin(yaw) * f, at.y + r + (y - r) * k - z * s, at.z + Math.cos(yaw) * f); }
  #pose() {
    const { group: g, x, y, z, ry, r, body, shade, dot, spot } = this.c, f = r * (this.th - Math.sin(this.th)), P = this.level.physics; g.position.set(x + Math.sin(ry) * f, y + r * (1 - Math.cos(this.th)), z + Math.cos(ry) * f); g.rotation.x = this.th;
    // What the cat stands on and bumps into goes along, and so does the shade under it
    this.#at(CUSHION, 0, this.seat); const [seat, back] = body, l = 0.24 * Math.sin(this.th); P.move(seat, this.seat.x, this.seat.z); seat.t0 = this.seat.y + l; seat.t1 = this.seat.y - l; this.#at(0.76, -0.33, tmp2); P.move(back, tmp2.x, tmp2.z); const s = r * this.th * 0.3; M.makeScale(spot[2], 1, spot[3]).premultiply(TURN.makeRotationY(spot[4])).setPosition(spot[0] + Math.sin(ry) * s, spot[5] + 0.012 + dot * 0.00015, spot[1] + Math.cos(ry) * s); shade.setMatrixAt(dot, M); shade.instanceMatrix.needsUpdate = true;
  }
  /** How far it swings, counted as the lean at the end of a swing. */
  get wide() { return Math.hypot(this.th, this.om / PACE); }
  #creak(k) { const A = this.game.audio, f = 74 + Math.random() * 16 + (this.om > 0 ? 14 : 0); A.voice({ pitch: [f, f * 1.45, f * 1.15], form1: [620, 900, 720], form2: [1700, 2100, 1800], t: 0.2 + k * 0.7, g: 0.012 + k * 0.12 }); A.hiss({ f0: 420, f1: 260, t: 0.12, g: 0.03 * k, q: 1.2 }); }
  markers() { return [{ pos: tmp.copy(this.c.at).setY(this.c.at.y + 0.6).clone(), label: 'Rocking chair' }]; }
  target(p) { return !p.host && this.rest <= 0 && Math.hypot(p.pos.x - this.seat.x, p.pos.z - this.seat.z) < 1.35 && Math.abs(p.pos.y - this.c.at.y) < 0.7 ? { pos: this.seat, label: 'Hop on', range: 1.7, act: () => this.#on(p, 0) } : null; }
  #on(p, t) { this.t = t; this.n = 0; this.from = p.pos.clone(); this.turn = p.yaw; this.held = true; p.attach(this); p.model.group.rotation.order = 'YXZ'; if (!t) this.game.audio.jump(); this.game.hud.hint('Click as it swings back to go further. Space to hop off', 4); }
  control(dt, p, input, mv) {
    const t0 = this.t, t = (this.t += dt), u = smooth(0, 0.45, t), A = this.game.audio; this.#at(CUSHION, 0.0, tmp); p.pos.lerpVectors(this.from, tmp, u); p.pos.y += Math.sin(u * Math.PI) * 0.28; p.yaw = dampAngle(p.yaw, this.c.yaw, 8, dt); p.pose = t < 0.45 ? 'rise' : 'sit'; p.hostSpeed = 0; p.grounded = true; p.happy = this.wide > 0.12 ? 1 : 0; p.model.group.rotation.x = this.th * u; if (t0 < 0.45 && t >= 0.45) { this.om -= 0.32; this.#creak(0.12); }
    const press = input.hit('act') || (mv.mag > 0.4 && !this.held); this.held = mv.mag > 0.4; this.wait -= dt;
    if (press && t > 0.6 && this.wait <= 0) { this.wait = 0.3; if (this.om < 0.03 || (this.th > 0.03 && this.om < 0.15)) { this.push = true; A.hiss({ f0: 300, f1: 500, t: 0.1, g: 0.05, q: 0.8 }); } else { this.om *= 0.5; A.thud(); } }
    if (this.tip) { this.tip = false; this.earn(3, 'Tipped out', p.pos); A.thud(); p.vel.set(Math.sin(this.c.yaw) * 2.9, 3.9, Math.cos(this.c.yaw) * 2.9); p.flung = true; return false; }
    if (t > 0.6 && input.hit('jump')) { p.vel.set(Math.sin(this.c.yaw) * 2.3, 3.3, Math.cos(this.c.yaw) * 2.3); this.om -= 0.35; A.jump(); return false; } return true;
  }
  released(p) { this.push = false; p.model.group.rotation.x = 0; p.model.group.rotation.order = 'XYZ'; this.rest = 0.9; }
  update(dt) {
    const p = this.cat, on = p.host === this, near = Math.abs(p.pos.x - this.seat.x) + Math.abs(p.pos.z - this.seat.z) < 14; this.rest -= dt; if (!on && !p.host && this.rest <= 0 && p.grounded && p.surface === this.c.body[0]) { this.#on(p, 0.3); this.from.copy(p.pos); } if (!on && !this.om && !this.th) return;
    if (!near) { this.th = this.om = 0; this.#pose(); return; } const was = this.om, n = Math.max(1, Math.ceil(dt / 0.01)), h = dt / n; for (let i = 0; i < n; i++) { this.om -= (PACE * PACE * Math.sin(this.th) + this.om * (on ? 0.16 : 0.42)) * h; if (this.push && this.om < 0) this.om -= 0.38 * h; else if (this.th < 0) this.push = false; this.th += this.om * h; }
    if (this.th < -0.31 || this.th > 0.3) { this.th = clamp(this.th, -0.31, 0.3); if (Math.abs(this.om) > 0.3) this.game.audio.thud(); this.om *= -0.3; } const w = this.wide;
    if (was * this.om < 0) { if (w > 0.03) this.#creak(w); if (on && was > 0) { if (this.th > FAR - 0.02 && w > FAR - 0.02) this.tip = true; else if (w > 0.1) { const k = ++this.n; if (k === 3 || k === 6 || k === 11) this.earn(2, ['Creak', 'A good rock', 'Long and slow'][k === 3 ? 0 : k === 6 ? 1 : 2], tmp.copy(p.pos).setY(p.pos.y + 0.4)); } } }
    if (!on && w < 0.004) this.th = this.om = 0; this.#pose();
  }
}

const OPEN = 1.69; // the lid leans on the wall

/** The sea chest. The lid takes two tries. Then there is a sail to sleep on. */
export class Chest extends Toy {
  exit = 'Climb out';
  constructor(level, c) { super(level, 'chest'); this.c = c; this.a = 0; this.t = -1; this.away = 0; this.still = 0; this.on = c.world(0, c.h + 0.1, 0.2); this.bed = c.world(-0.05, 0.25, 0); this.lie = c.yaw - Math.PI / 2; }
  #lid(a) { this.a = a; this.c.lid.rotation.x = -a; }
  #solid(open) { this.c.shut.on = !open; for (const o of this.c.open) o.on = open; }
  get isOpen() { return this.t >= 1.95; }
  markers() { return [{ pos: this.on, label: 'Sea chest' }]; }
  target(p) {
    const c = this.c.local(p.pos, tmp), near = !p.host && Math.abs(c.x) < 1.1 && c.z > 0.1 && c.z < 1.35 && c.y < 0.3 && c.y > -0.3; if (!near) return null;
    if (this.t < 0) return { pos: this.on, label: 'Lift the lid', range: 1.7, act: () => { p.yaw = Math.atan2(this.on.x - p.pos.x, this.on.z - p.pos.z); p.swat(); this.t = 0; this.stage = 0; } }; return this.isOpen ? { pos: this.on, label: 'Climb in', range: 1.7, act: () => { this.game.audio.jump(); this.#in(p); } } : null;
  }
  #in(p) { this.s = 0; this.n = 0; this.from = p.pos.clone(); p.attach(this); this.game.hud.hint('Move or Space to climb out', 3); }
  #groan(t, g) { const f = 58 + Math.random() * 10; this.game.audio.voice({ pitch: [f, f * 1.5, f * 1.2, f * 1.7], form1: [480, 760, 620, 820], form2: [1400, 1900, 1600, 2000], t, g }); }
  control(dt, p, input, mv) {
    const s = (this.s += dt), u = smooth(0, 0.6, s); p.pos.lerpVectors(this.from, this.bed, u); p.pos.y += Math.sin(u * Math.PI) * 0.42; p.yaw = dampAngle(p.yaw, this.lie, 6, dt); p.pose = s < 0.6 ? 'rise' : s < 2.2 ? 'loaf' : 'sleep'; p.happy = 1; p.hostSpeed = 0; p.grounded = true; p.model.purr = damp(p.model.purr || 0, s > 1.4 ? 1 : 0, 2, dt); if (s >= 0.58 && s - dt < 0.58) this.game.audio.rustle(0.12);
    const n = Math.floor((s - 0.4) / 2.2); if (n > this.n) { this.n = n; this.earn(2, ['Old sailcloth', 'Room for one', 'Zzz'][(n - 1) % 3], tmp.copy(p.pos).setY(p.pos.y + 0.3)); }
    if (s > 0.9 && (mv.mag > 0.3 || input.hit('jump') || input.hit('act'))) { const a = this.c.yaw; p.yaw = a; p.vel.set(Math.sin(a) * 2.4, 4.3, Math.cos(a) * 2.4); p.flung = true; this.game.audio.jump(); return false; } return true;
  }
  released(p) { p.model.purr = 0; this.still = -1; }
  update(dt) {
    const p = this.cat, c = this.c.local(p.pos, tmp), d = Math.abs(c.x) + Math.abs(c.z), A = this.game.audio; if (this.t < 0) return;
    // Left alone for a while it is shut again
    if (d > 16) { if ((this.away += dt) > 30 && !p.host) { this.t = -1; this.#lid(0); this.#solid(false); } return; } this.away = 0;
    if (!this.isOpen) {
      const t = (this.t += dt), k = [[0.02, () => this.#groan(0.3, 0.05)], [0.52, () => A.thud()], [0.62, () => { this.#groan(1.1, 0.085); this.#solid(true); }], [1.9, () => { A.thud(); this.earn(3, 'It opens', this.on); }]]; while (this.stage < 4 && t >= k[this.stage][0]) k[this.stage++][1]();
      this.#lid(t < 0.34 ? 0.13 * smooth(0, 0.34, t) : t < 0.52 ? 0.13 * (1 - ((t - 0.34) / 0.18) ** 2) : t < 0.62 ? 0 : OPEN * smooth(0.55, 1.95, t) ** 1.5); if (this.isOpen) { this.t = 1.95; this.#lid(OPEN); } return;
    }
    // Whoever jumps in without asking lies down as well, once she stands still
    if (!p.host && p.grounded && Math.abs(c.x) < 0.5 && Math.abs(c.z) < 0.27 && c.y > 0.1 && c.y < 0.35 && p.speed < 0.3) { if ((this.still += dt) > 0.8) { this.still = 0; this.#in(p); } } else this.still = Math.min(this.still, 0);
  }
}
/** The toys for the rooms, if there are any. */
export const indoorToys = (level, rooms) => (rooms ? [new Sill(level, rooms.sill), new Piano(level, rooms.piano), new Rocker(level, rooms.chair), new Chest(level, rooms.chest)] : []);
