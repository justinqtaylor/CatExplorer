import * as THREE from 'three';
import { clamp, damp, lerp, smooth, TAU } from '../../core/util.js';
import { makeBall, makeGlow, Strand } from '../../entities/thread.js';
import { Toy } from '../toy.js';
import { stuff } from './sewtoys.js';
import * as sewing from './town/open/sewing.js';
import { COAST } from './truth.js';

// The island in thread. When she lets the glowing ball of yarn go (T, entities/thread.js) in the house of somebody who sews, it rolls to the sewing machine, hops up where the spool goes, and its thread runs through the needle.
// Under it lies a blue cloth. If she works the treadle, the outline of Salt Cay is sewn on it stitch by stitch, from the same line as the land itself. When it is done, the cloth hangs itself up on the wall beside the machine, and there it stays, note `sp_island`. The points are paid once.
// Everything counts in the frame of the machine, see sewing.MACHINE: x to its right, z toward the room, y from the floor. `other` of the machine (sewtoys.js) is what takes the place of its own band of cloth: it is told how far the wheel has turned.

const V = THREE.Vector3, GOLD = [1.0, 0.56, 0.13], M = sewing.MACHINE, tmp = new V(), tmp2 = new V(), mat = new THREE.Matrix4(), q0 = new THREE.Quaternion(), qx = new THREE.Quaternion(), X = new V(1, 0, 0), one = new V(1, 1, 1);
/** The size of the picture from north to south, half the cloth across and along, stitches, turns of the wheel, where the ball sits, and where the cloth hangs in the end */
const TALL = 0.23, HW = 0.1, HD = 0.148, MANY = 230, TURNS = 18, PIN = new V(0.1, M.h + 0.325, 0), WALL = new V(-0.71, 1.4, -0.336), NX = 12, NZ = 22, NOTES = [0, 2, 4, 7, 9, 12, 14, 16];

/** The outline as places on the cloth, one for each stitch: north lies away from her */
const LINE = (() => {
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9, len = 0; for (const [x, z] of COAST) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); } const k = TALL / (b - a), P = COAST.map(([x, z]) => [(z - (c + d) / 2) * k, -(x - (a + b) / 2) * k]); P.push(P[0]); const at = P.map((p, i) => (len += i ? Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) : 0));
  let i = 1; return Array.from({ length: MANY + 1 }, (_, n) => { const s = (n / MANY) * len; while (i < P.length - 1 && at[i] < s) i++; const u = clamp((s - at[i - 1]) / (at[i] - at[i - 1] || 1)); return [lerp(P[i - 1][0], P[i][0], u), lerp(P[i - 1][1], P[i][1], u)]; });
})();
/** Where the cloth lies on the machine: s counts along it, over the plate and the edges of the table and down */
const lie = (x, s, out) => { const r = 0.02, a = M.d / 2 + 0.012 - r, z = Math.abs(s), dx = Math.max(0, Math.abs(x - 0.06) - 0.205), top = M.h + 0.0045 + 0.031 * (1 - smooth(0, 0.075, Math.hypot(dx, Math.max(0, z - 0.08)))); if (z < a) return out.set(x, top, s); const u = z - a, q = Math.min(u / r, Math.PI / 2); return out.set(x, top - r * (1 - Math.cos(q)) - Math.max(0, u - (r * Math.PI) / 2), Math.sign(s) * (a + r * Math.sin(q))); };

export default class Stitch extends Toy {
  constructor(machine, level) { super(level, 'stitch'); this.m = machine; this.state = null; this.t = this.age = 0; this.u = 0; this.up = 0; this.in = 0; this.spin = () => (this.state ? this.#leave() : this.#begin()); this.ball = new V(); this.trail = []; this.list = []; this.at = new V(); this.off = new V(); this.fade = 1; }
  get done() { return this.game.noted('sp_island'); }
  #make() {
    const { m } = this, H = m.H, k = H.inside.bright(M.x + 0.2, 0.95, M.z, 1, 0.3, 0), g = (this.g = new THREE.Group()), geo = new THREE.PlaneGeometry(HW * 2, HD * 2, NX, NZ).rotateX(-Math.PI / 2), c = new Float32Array(geo.attributes.position.count * 3), col = new THREE.Color(); this.rest = geo.attributes.position.array.slice();
    // A narrow hem: the row next to the edge moves outward
    for (let i = 0; i < c.length; i += 3) for (const [a, h, n, w] of [[0, HW, NX, 0.95], [2, HD, NZ, 0.966]]) { const q = this.rest[i + a] / h; if (Math.abs(Math.abs(q) - (1 - 2 / n)) < 1e-3) this.rest[i + a] = Math.sign(q) * h * w; }
    for (let i = 0; i < c.length; i += 3) { const x = Math.abs(this.rest[i]) / HW, z = Math.abs(this.rest[i + 2]) / HD; col.setHex(x > 0.99 || z > 0.99 ? 0x9fb4c4 : 0x2c4f75).toArray(c, i); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.cloth = new THREE.Mesh(geo, stuff(H, k, 0xffffff, { vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 })); this.cloth.castShadow = this.cloth.receiveShadow = true;
    this.dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0021, 0.0016, (0.72 / MANY) * 0.8), new THREE.MeshBasicMaterial({ color: new THREE.Color(...GOLD).multiplyScalar(1.15) }), MANY); this.piece = new THREE.Group(); this.piece.add(this.cloth, this.dash); for (const o of [this.cloth, this.dash]) { o.frustumCulled = false; o.userData.noWall = true; }
    this.b = makeBall(1); this.glow = makeGlow(0.7); this.strand = new Strand(g, 1, 90); g.add(this.piece, this.b, this.glow); m.g.add(g); this.#show(false); this.piece.visible = false; if (this.done) { this.u = 1; this.#hang(1); this.piece.visible = true; this.state = 'there'; }
  }
  #show(on) { this.b.visible = this.glow.visible = on; if (!on) this.strand.mesh.visible = false; }

  /** Is she on the floor of that house, on the side where the machine is? */
  get #ready() { const p = this.cat, H = this.m.H; if ((this.state && this.state !== 'off') || this.done || (p.host ? p.host !== this.m : !p.grounded)) return false; const l = H.local(p.pos, tmp); return Math.abs(l.y) < 0.3 && l.x < -0.6 && l.x > -3.95 && Math.abs(l.z) < 2.65; }
  update(dt) {
    const { m, level: L } = this; if (!m.g) return; if (!this.g) this.#make(); const s = this.state; if (this.#ready || s === 'roll' || s === 'sew') L.spin = this.spin; else if (L.spin === this.spin) L.spin = null; if (!s || s === 'there') return; this.t += dt; this.age += dt; this.#play(dt, this.cat);
  }
  #begin() {
    const p = this.cat, A = this.game.audio; [0, 7, 12, 19].forEach((s, i) => A.tone({ f: 392 * 2 ** (s / 12), t: 0.7, g: 0.045, delay: i * 0.08, wet: 1, type: 'triangle' })); this.state = 'roll'; this.t = this.age = 0; this.fade = 1; this.up = this.in = 0; this.trail.length = 0; if (!p.host) p.swat();
    const a = this.m.g.worldToLocal(tmp.set(p.pos.x + Math.sin(p.yaw) * 0.4, p.pos.y, p.pos.z + Math.cos(p.yaw) * 0.4)).clone().setY(0.05), z = new V(0.02, 0.05, 0.62), far = (o) => { const d = tmp2.copy(z).sub(a), k = clamp(((o.x - a.x) * d.x + (o.z - a.z) * d.z) / (d.x * d.x + d.z * d.z || 1)); return Math.hypot(a.x + d.x * k - o.x, a.z + d.z * k - o.z); };
    // The dress and the chair stand between here and there: around them, through the middle of the room
    const place = (x, z2) => ({ x: M.z - z2, z: x - M.x }), way = [a]; if (far(place(sewing.DRESS.x, sewing.DRESS.z)) < 0.55 || far(place(-2.9, -1.12)) < 0.5) way.push(new V(M.z - 0.12, 0.05, -2.05 - M.x)); way.push(z); this.way = new THREE.CatmullRomCurve3(way, false, 'centripetal'); this.secs = Math.max(0.5, this.way.getLength() / 2.7); this.ball.copy(a);
  }
  /** The ball goes, and the cloth with it. What has been sewn is kept for the next time */
  #leave() { if (this.state === 'roll' || this.state === 'sew') { this.state = 'off'; this.t = 0; } }
  /** The machine is as it was */
  #free() { const { m, cat: p } = this; if (m.other) { m.other = null; m.done = m.sewn < 1 ? 0 : 1; m.fresh = true; } if (this.view) Object.assign(m.view, this.view); this.view = this.look = null; if (p.gaze === this.at) p.gaze = null; }

  #play(dt, p) {
    const { m, state: s, t, ball: B } = this, G = this.game, A = G.audio, on = p.host === m; if (s === 'roll' || s === 'sew') { const l = m.H.local(p.pos, tmp); if (l.x > 1.2 || Math.abs(l.z) > 3 || l.x < -4.6) { this.#leave(); return; } }
    if (s === 'roll') {
      const u = clamp(t / this.secs), h = clamp((t - this.secs) / 0.55), e = u * u * (3 - 2 * u); if (h <= 0) this.way.getPoint(lerp(u, e, 0.6), B); else { tmp.set(0.02, 0.05, 0.62); B.lerpVectors(tmp, PIN, h); B.y += Math.sin(h * Math.PI) * 0.34; } this.b.rotation.x -= dt * 14; const T = this.trail; if (!T.length || T[0].distanceTo(B) > 0.05) { T.unshift(B.clone()); if (T.length > 60) T.pop(); }
      if (h >= 1) { this.state = 'sew'; this.t = 0; A.tone({ f: 620, f1: 420, t: 0.07, g: 0.08, type: 'triangle' }); G.particles.sparkle(m.at(PIN.x, PIN.y, PIN.z, tmp), 10, [2.4, 1.5, 0.5], 0.4); this.view = { ...m.view }; m.done = 0; m.other = (a) => this.#sew(a); m.fresh = true; this.piece.visible = true; }
    }
    if (s === 'sew') {
      this.in = Math.min(1, this.in + dt / 1.1); this.b.rotation.y += dt * (0.4 + m.w * 0.9); this.#look(-0.07, M.h - 0.05, 0.1, -0.12, 0.8, 1.02, on, dt); this.up = damp(this.up, 1, 3, dt);
    }
    if (s === 'wall') { // out from under the needle, and up on the wall
      const k = clamp((t - 0.7) / 1.9); if (on) { this.#look(-0.5, 1.18, 0, 0.4, 0.16, 1.55, on, dt); p.gaze = m.at(this.piece.position.x, this.piece.position.y, this.piece.position.z, this.at); } this.up = damp(this.up, 0, 6, dt); this.fade = damp(this.fade, 0, k > 0 ? 3 : 0.01, dt); this.#hang(k);
      if (k >= 1 && !this.paid) { this.paid = true; G.note('sp_island'); m.at(WALL.x, WALL.y, WALL.z + 0.05, tmp); G.particles.sparkle(tmp, 26, [2.4, 1.5, 0.5], 0.5); G.treat(4, 'The whole island', tmp.clone()); A.trill(); A.gain(4); p.happy = Math.max(p.happy, 4); } if (this.paid && !on) { this.#free(); this.#show(false); this.state = 'there'; return; }
    }
    if (s === 'off') { this.fade = Math.max(0, this.fade - dt / 0.5); this.in = Math.max(0, this.in - dt / 0.5); this.up = Math.min(this.up, this.in); if (!this.fade) { this.#free(); this.piece.visible = false; this.#show(false); this.state = null; return; } }
    if (s !== 'wall') this.#lay(); this.#ball(dt);
  }
  /** What the camera looks at, without a jump */
  #look(x, y, z, yaw, pitch, dist, on, dt) { const { view: v } = this.m, l = (this.look ||= v.look.clone()), q = this.m.at(x, y, z, tmp), k = on ? 1 - Math.exp(-3 * dt) : 1; v.look = l.lerp(q, k); v.yaw = lerp(v.yaw, this.view.yaw + yaw, k); v.pitch = lerp(v.pitch, pitch, k); v.dist = lerp(v.dist, dist, k); }
  /** The wheel has turned by a */
  #sew(a) {
    if (this.state !== 'sew' || this.in < 1 || !a) return; const { m } = this, was = this.u, A = this.game.audio; this.u = Math.min(1, this.u + a / (TAU * TURNS)); const n = Math.floor(this.u * 8); if (n > Math.floor(was * 8) && n < 9) { const f = 392 * 2 ** (NOTES[n - 1] / 12); A.tone({ f, t: 0.8, g: 0.045, wet: 1, type: 'triangle' }); A.tone({ f: f * 2, t: 0.5, g: 0.015, delay: 0.05, wet: 1, type: 'triangle' }); }
    if (this.u >= 1) { this.state = 'wall'; this.t = 0; this.paid = false; m.w *= 0.25; m.done = (m.t || 0) + 3; this.from = this.off.clone(); }
  }

  /** The cloth under the needle, so that the stitch that is being made is right below it. At first it comes up over the back edge of the table */
  #lay() {
    const k = clamp(this.u * MANY, 0, MANY), i = Math.min(MANY - 1, Math.floor(k)), f = k - i, a = LINE[i], b = LINE[i + 1], O = this.off; O.set(M.needle[0] - lerp(a[0], b[0], f), 0, M.needle[1] - lerp(a[1], b[1], f) - 0.62 * (1 - smooth(0, 1, this.in))); this.piece.position.set(0, 0, 0); this.piece.quaternion.identity();
    this.#shape((x, z, out) => lie(x + O.x, z + O.z, out), k); if (this.state === 'sew' && this.m.w > 0) this.m.needle.position.y = M.h + 0.045 + 0.028 * (0.5 + 0.5 * Math.cos(k * TAU));
  }
  /** From the machine to the wall, k from 0 to 1 */
  #hang(k) {
    const e = smooth(0, 1, k), P = this.piece.position, O = this.from || new V(-0.1, 0, 0), flap = Math.sin(k * Math.PI), h = M.h + 0.036; P.set(lerp(O.x, WALL.x, smooth(0, 0.75, k)), lerp(h, WALL.y, smooth(0.2, 1, k)) + 0.05 * flap, lerp(O.z, WALL.z, smooth(0.45, 1, k)) + 0.3 * flap); this.piece.quaternion.identity().slerp(qx.setFromAxisAngle(X, Math.PI / 2), smooth(0.25, 0.95, k));
    const flat = 1 - smooth(0, 0.2, k), t = this.age; this.#shape((x, z, out) => { if (flat > 0) { lie(x + O.x, z + O.z, out); out.x = (out.x - O.x) * flat; out.y = (out.y - h) * flat; out.z = (out.z - O.z) * flat; } else out.set(0, 0, 0); out.x += x * (1 - flat); out.z += z * (1 - flat); out.y += 0.022 * flap * Math.sin(x * 22 + z * 13 - t * 11) + 0.004 * e * (1 + Math.sin(x * 34 + 1)) * smooth(-HD, HD, z); return out; }, this.u * MANY);
  }
  #shape(put, k) {
    const g = this.cloth.geometry, P = g.attributes.position, R = this.rest; for (let i = 0; i < P.count; i++) { put(R[i * 3], R[i * 3 + 2], tmp2); P.setXYZ(i, tmp2.x, tmp2.y, tmp2.z); } P.needsUpdate = true; g.computeVertexNormals();
    const a = (this.pa ||= new V()), b = (this.pb ||= new V()), D = this.dash; for (let i = 0; i < MANY; i++) { if (i >= k) { D.setMatrixAt(i, mat.makeScale(0, 0, 0)); continue; } put(...LINE[i], a); put(...LINE[i + 1], b); tmp2.copy(b).sub(a).normalize(); a.add(b).multiplyScalar(0.5); a.y += 0.0012; D.setMatrixAt(i, mat.compose(a, q0.setFromUnitVectors(tmp.set(0, 0, 1), tmp2), one)); } D.instanceMatrix.needsUpdate = true;
  }
  /** The ball, and its thread: at first behind it, then by way of the arm down to the needle */
  #ball(dt) {
    const B = this.ball, l = this.list, s = this.state, k = Math.max(1e-4, this.fade * smooth(0, 0.2, this.age)); let n = 0; if (s !== 'roll' && this.piece.visible) B.copy(PIN).setY(PIN.y + 0.006 * Math.sin(this.age * 3)); this.#show(true); this.b.position.copy(B); this.b.scale.setScalar(0.05 * k * (s === 'roll' ? 1 : lerp(1, 0.62, this.u))); this.glow.position.copy(B); this.glow.scale.setScalar(0.24 * k); this.glow.material.uniforms.uA.value = 0.55 * k;
    const put = (x, y, z) => { const q = (l[n] ||= {}); q.x = x; q.y = y; q.z = z; q.s = n * 0.03; n++; }; if (s === 'roll' || !this.piece.visible) { put(B.x, B.y, B.z); for (const q of this.trail) put(q.x, q.y - 0.035, q.z); while (this.trail.length > 14 + 30 * clamp(1 - (this.t - this.secs) / 0.5)) this.trail.pop(); }
    else { const E = this.m.needle.position, W = [[B.x, B.y - 0.02, B.z + 0.03], [0.02, M.h + 0.228, 0.034], [M.needle[0] + 0.004, M.h + 0.246, 0.036], [M.needle[0] + 0.012, M.h + 0.13, 0.037], [E.x, E.y - 0.02, 0.004], [E.x, M.h + 0.036, 0.002]], u = this.up * (W.length - 1); for (let i = 0; i < W.length - 1; i++) for (let j = 0; j < 7; j++) { const f = j / 7; if (i + f > u) break; const a = W[i], b = W[i + 1]; put(lerp(a[0], b[0], f), lerp(a[1], b[1], f) - 0.006 * Math.sin(f * Math.PI), lerp(a[2], b[2], f)); } }
    l.length = n; this.strand.draw(l, n + 9, this.age, this.fade);
  }
}
