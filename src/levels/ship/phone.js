import * as THREE from 'three';
import { damp, smooth } from '../../core/util.js';
import { Glow } from '../beach/glow.js';
import { Page } from './talk.js';
import { place } from './furnish.js';
import { PHONE } from './cameos.js';

// The telephone on the pink wall, next to the dishwashing list. Its cord has been pulled much longer than it was, and hangs down to where a cat can reach it. Three times she can bat it: the third time the receiver comes off, and somebody answers.

const V = THREE.Vector3, v = new V(), w = new V(), COIL = 640, SIDES = 5;
const SAY = ['Engine room.', 'Hello? Engine room. I can hear you breathing.'], THEN = ['Very funny. Who is this?', 'Was that... No. Do that again.', 'I\u2019m hanging up now, and then I\u2019m going to bed.'];
/** The same on the evening after the light */
const LATE = [['Engine room.', 'Hello? Is there any news?'], ['Is that the cat?', 'Say that again.', 'Thank you, it\u2019s been very quiet down here tonight.']];

export class Phone extends Page {
  constructor(level) {
    const f = place([2, 3.804, -0.84], 'commons', 1.42), G = level.game; super(level, 'phone', new V(), 1.35); this.out = new V(Math.sin(f.yaw), 0, Math.cos(f.yaw)); this.face = new V(f.x, f.y, f.z); this.hook = place([2, 3.896, -0.902], 'commons', 1.42); this.root = place([2, 3.838, -0.81], 'commons', 1.285); this.n = ['ph1', 'ph2', 'ph3', 'ph4'].filter((k) => G.noted(k)).length; this.off = 0;
    this.set = level.picture.piece('handset', 'commons'); this.set.matrixAutoUpdate = true; level.scene.add(this.set); this.pos = new V(this.hook.x, this.hook.y, this.hook.z); this.vel = new V(); this.belly = v.lerpVectors(this.pos, this.root, 0.5).setY(this.root.y - 0.62).clone(); this.rest = this.belly.clone(); this.bv = new V(); this.at.copy(this.rest); this.tilt = 0; this.yaw = f.yaw + Math.PI;
    const g = (this.geo = new THREE.BufferGeometry()), idx = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((COIL + 1) * SIDES * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((COIL + 1) * SIDES * 3), 3).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < COIL; i++) for (let j = 0; j < SIDES; j++) { const a = i * SIDES + j, b = i * SIDES + ((j + 1) % SIDES); idx.push(a, b, a + SIDES, b, b + SIDES, a + SIDES); } g.setIndex(idx);
    this.cord = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x17171a, roughness: 0.5, envMapIntensity: 0.6, side: THREE.DoubleSide })); this.cord.frustumCulled = false; this.cord.userData.noWall = true; level.scene.add(this.cord); this.glow = new Glow(level.scene, undefined, { r: 0.17 }); this.calm = 0; this.len = new Float32Array(49); this.#coil();
  }
  /** The cat rings because the girl wants to know something (when.js) */
  get asks() { return this.level.when?.rings; }
  get label() { return this.held ? null : this.off ? (this.quiet || (this.n > 3 && !this.asks) ? null : 'Meow into the receiver') : 'Bat the cord'; }
  open(p) {
    const G = this.game, L = this.level; p.yaw = Math.atan2(this.at.x - p.pos.x, this.at.z - p.pos.z); p.swat(); if (this.off) { this.#meow(); return; } const side = Math.random() < 0.5 ? -1 : 1; this.bv.set(Math.cos(this.yaw) * side * 1.5, 0.7, -Math.sin(this.yaw) * side * 1.5).addScaledVector(this.out, 0.5); this.calm = 0; if (this.asks) this.hits = Math.max(this.hits || 0, this.n > 1 ? 2 : 0); G.audio.hiss({ f0: 2400, f1: 1500, t: 0.07, g: 0.05, q: 1.5 }); this.hits = (this.hits || 0) + 1;
    if (this.n < 2 && this.hits > this.n) { this.n++; G.note('ph' + this.n); this.earn(3, this.n === 1 ? 'It bounces' : 'It bounces back', this.at); return; } if (this.hits < 3) return;
    // Off the hook, and down it goes on its cord
    this.off = 1; this.vel.copy(this.out).multiplyScalar(0.9).setY(0.3); L.sound.tap(); G.audio.tone({ f: 420, t: 0.5, g: 0.02, delay: 0.35 }); if (this.n < 3) { this.n = 3; G.note('ph3'); this.earn(3, 'It\u2019s off the hook', this.pos.clone()); } this.quiet = true; L.later(1.6, () => { if (!this.off) return; this.quiet = false; this.#says(this.asks?.[0] || (L.crew.grave ? LATE[0] : SAY)); });
  }
  #says(lines, end, left = end) { this.tell.begin(lines, { who: () => 'A voice from the receiver', face: () => PHONE, voice: 134, end, left }); }
  #meow() { const G = this.game; this.quiet = true; G.audio.meow(); this.level.later(1.0, () => { if (!this.off) return; const asks = this.asks; if (asks) this.#says(asks[1], () => { this.#hang(); this.level.when.rang(); }, () => { this.quiet = false; /* she can meow once more */ }); else this.#says(this.level.crew.grave ? LATE[1] : THEN, () => this.#hang()); }); if (this.n < 4) { this.n = 4; G.note('ph4'); this.earn(3, 'She\u2019s said everything she wanted to say', this.at.clone()); } }
  /** The other side has hung up. The receiver hangs there until nobody looks, and then somebody has put it back */
  #hang() { this.quiet = true; this.game.audio.tone({ f: 420, t: 0.25, g: 0.03 }); this.game.audio.tone({ f: 420, t: 0.25, g: 0.03, delay: 0.5 }); this.gone = 14; }
  /** Somebody has it in her hand: where it is, and how it is turned. null: back on its hook */
  lend(at, q) { this.held = at ? { at, q } : null; if (at) { this.off = 0; this.gone = null; this.tell.stop(); } else { this.pos.set(this.hook.x, this.hook.y, this.hook.z); this.calm = 0; } }
  update(dt) {
    if (this.held) { this.pos.copy(this.held.at); this.tilt = 0; this.belly.lerpVectors(this.pos, this.root, 0.5).setY(Math.min(this.pos.y, this.root.y) - 0.30); this.glow.at(this.at, false, dt); this.calm = 0; return this.#coil(); }
    super.update(dt); if (this.tell.on) this.game.audio.hark(0.1); const L = this.level, g = L.drift.weight, p = this.cat.pos, d = p.distanceTo(this.face); if (this.off && !this.tell.on && (this.gone == null || this.gone > 0)) this.gone = (this.gone ?? 40) - dt; if (this.off && this.gone <= 0 && d > 5) { this.off = 0; this.gone = null; this.hits = this.n > 3 ? 0 : 2; this.quiet = false; this.pos.set(this.hook.x, this.hook.y, this.hook.z); this.calm = 0; }
    this.glow.at(this.at, (this.n < 4 || this.asks) && !this.tell.on && !this.quiet && d < 8 && Math.hypot(p.x, p.z) > 3.75, dt); if (Math.abs(p.y - this.face.y) > 5 || (this.calm > 2.5 && g > 0.99)) return; const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
    for (let i = 0; i < n; i++) {
      if (this.off) { w.set(this.root.x, this.root.y, this.root.z); this.vel.y -= 9.8 * g * h; v.copy(this.pos).sub(w); const l = v.length(), max = 0.66; if (l > max) { v.divideScalar(l); this.vel.addScaledVector(v, -(l - max) * 60 * h); const out = this.vel.dot(v); if (out > 0) this.vel.addScaledVector(v, -out * 6 * h); } this.vel.multiplyScalar(Math.exp(-0.9 * h)); this.pos.addScaledVector(this.vel, h); const deep = v.copy(this.pos).sub(this.face).dot(this.out) - 0.05; if (deep < 0) { this.pos.addScaledVector(this.out, -deep); const s = this.vel.dot(this.out); if (s < 0) this.vel.addScaledVector(this.out, -s * 1.4); } }
      const lo = this.off ? v.set((this.pos.x + this.root.x) / 2, Math.min(this.pos.y, this.root.y) - 0.10, (this.pos.z + this.root.z) / 2).addScaledVector(this.out, 0.06) : v.copy(this.rest); lo.y += (1 - g) * 0.34; lo.addScaledVector(this.out, (1 - g) * 0.16); w.copy(lo).sub(this.belly); this.bv.addScaledVector(w, 38 * h).multiplyScalar(Math.exp(-2.1 * h)); this.belly.addScaledVector(this.bv, h);
    }
    this.calm = this.bv.length() < 0.02 && (!this.off || this.vel.length() < 0.03) ? this.calm + dt : 0; this.tilt = damp(this.tilt, this.off ? 1 : 0, 6, dt); this.#coil(); if (this.off) this.at.copy(this.pos).setY(this.pos.y - 0.05); else this.at.copy(this.belly);
  }
  /** The cord as one long spring from the telephone to the receiver */
  #coil() {
    const P = this.geo.attributes.position.array, N = this.geo.attributes.normal.array, a = this.root, q = this.set, e = v, up = this.tilt; q.position.copy(this.pos); q.rotation.set(0, this.yaw, up * Math.PI * 0.96, 'YXZ'); if (this.held) q.quaternion.copy(this.held.q); e.set(0, -0.125, 0.006).applyQuaternion(q.quaternion).add(this.pos); const b = this.belly, low = (y) => b.y - (y - b.y) * 0.34, slack = Math.max(0, 0.6 - Math.hypot(e.x - a.x, e.y - a.y, e.z - a.z)) * 0.5, m = (x, y) => x + (y - x) * up; /* under tension it is straight, otherwise it hangs in a loop */ const C1x = m(a.x * 0.35 + b.x * 0.65, a.x * 0.67 + e.x * 0.33), C1z = m(a.z * 0.35 + b.z * 0.65, a.z * 0.67 + e.z * 0.33), C2x = m(e.x * 0.35 + b.x * 0.65, a.x * 0.33 + e.x * 0.67), C2z = m(e.z * 0.35 + b.z * 0.65, a.z * 0.33 + e.z * 0.67), y1 = m(low(a.y), a.y * 0.67 + e.y * 0.33 - slack), y2 = m(low(e.y), a.y * 0.33 + e.y * 0.67 - slack), at = (t, o) => { const u = 1 - t, k0 = u * u * u, k1 = 3 * u * u * t, k2 = 3 * u * t * t, k3 = t * t * t; o[0] = a.x * k0 + C1x * k1 + C2x * k2 + e.x * k3; o[1] = a.y * k0 + y1 * k1 + y2 * k2 + e.y * k3; o[2] = a.z * k0 + C1z * k1 + C2z * k2 + e.z * k3; return o; }, c = [0, 0, 0], d = [0, 0, 0], ln = this.len, ox = this.out.x, oz = this.out.z;
    at(0, d); ln[0] = 0; for (let i = 1; i <= 48; i++) { at(i / 48, c); ln[i] = ln[i - 1] + Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]); d[0] = c[0]; d[1] = c[1]; d[2] = c[2]; }
    for (let i = 0, j = 1; i <= COIL; i++) {
      const s = (i / COIL) * ln[48]; while (j < 48 && ln[j] < s) j++; const t = Math.min(1, (j - 1 + (s - ln[j - 1]) / (ln[j] - ln[j - 1] || 1)) / 48); at(t, c); at(Math.min(1, t + 0.004), d); let tx = d[0] - c[0], ty = d[1] - c[1], tz = d[2] - c[2]; if (t > 0.995) { at(t - 0.004, d); tx = c[0] - d[0]; ty = c[1] - d[1]; tz = c[2] - d[2]; } let l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; let ux = -(ox * tx + oz * tz) * tx + ox, uy = -(ox * tx + oz * tz) * ty, uz = -(ox * tx + oz * tz) * tz; l = Math.hypot(ux, uy, uz) || 1; ux /= l; uy /= l; uz /= l; const vx = ty * uz - tz * uy, vy = tz * ux - tx * uz, vz = tx * uy - ty * ux, A = i * 0.82, k = 0.0092 * smooth(0, 0.03, i / COIL) * smooth(1, 0.97, i / COIL), nx = ux * Math.cos(A) + vx * Math.sin(A), ny = uy * Math.cos(A) + vy * Math.sin(A), nz = uz * Math.cos(A) + vz * Math.sin(A);
      for (let h = 0; h < SIDES; h++) { const B = (h / SIDES) * Math.PI * 2, e = Math.sin(B), m = Math.cos(B), X = nx * m + tx * e, Y = ny * m + ty * e, Z = nz * m + tz * e, o = (i * SIDES + h) * 3; P[o] = c[0] + nx * k + X * 0.0030; P[o + 1] = c[1] + ny * k + Y * 0.0030; P[o + 2] = c[2] + nz * k + Z * 0.0030; N[o] = X; N[o + 1] = Y; N[o + 2] = Z; }
    } this.geo.attributes.position.needsUpdate = this.geo.attributes.normal.needsUpdate = true;
  }
  markers() { return this.n > 3 ? [] : [this.level.lead(this.face, 'The telephone on the pink wall, next to the dishwashing list')]; }
}
