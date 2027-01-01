import { Steps } from './steps.js';
import * as THREE from 'three';
import { clamp, damp, lerp, smooth, wrapAngle, TAU } from '../core/util.js';
import { Leg, face } from './wild.js';
import { softDot } from '../world/textures.js';
import { GROUPS, HEAD, NOSE, SOLES, TAILS, kevinBody } from './kevin.js';

// How Kevin moves. Every pose is a list of numbers that are eased from one to the next, the feet are put where they belong and the legs bend to suit, and ears, tail, hair and tags swing by themselves.

const V = THREE.Vector3, Q = THREE.Quaternion, v1 = new V(), v2 = new V(), v3 = new V(), q1 = new Q(), M4 = new THREE.Matrix4(), rnd = (a, b) => a + (b - a) * Math.random();
/** How large he is drawn: a little bigger than the cat, who stands at 1.3 */
export const KEVIN_SCALE = 1.34;
const BIG_HEAD = 1.1;

/**
 * y, z: where the chest is. p: how far the body is tipped (positive: nose down). waist, hips: bent on top of that. neck, head: which way they point, seen from the ground. curl: rolled up to one side. tuck: legs drawn in and out of sight. roll: leaning to one side. over: turned round the long axis, pi is flat on his back
 * f, h: the front and the hind feet, [forward, up, turned back, apart]. tail: how far it is lifted at the root, and how much more with every joint. ear: laid back. lid: eyes open. wag: how fast and how wide the tail goes by itself
 */
export const POSE = {
  stand: { y: 0.27, z: 0.1, p: 0, waist: 0, hips: 0, neck: 0, head: 0, curl: 0, tuck: 0, roll: 0, over: 0, f: [0, 0, 0, 0], h: [0, 0, 0, 0], tail: [1.25, 0.42], ear: 0, lid: 1, wag: 0.25, rate: 8 },
  sit: { y: 0.238, z: 0.055, p: -0.72, waist: -0.1, hips: 0.12, neck: -0.06, head: 0, f: [-0.03, 0, 0, 0], h: [0.108, 0.013, -1.3, 0.022], tail: [0.35, 0.3], rate: 6.5 },
  down: { y: 0.094, z: 0.08, p: -0.07, waist: 0, hips: 0.02, neck: 0.05, head: 0.03, f: [0.09, 0.003, 0, 0.004], h: [0.085, 0.009, -1.3, 0.03], tail: [0.12, 0.12], wag: 0.12, rate: 5 },
  sleep: { y: 0.066, z: 0.03, p: -0.06, waist: -0.05, hips: 0, neck: 1.0, head: 0.42, curl: 1, tuck: 1, roll: -0.12, f: [0, 0, 0, 0], h: [0, 0, 0, 0], tail: [-0.25, 0.05], lid: 0, wag: 0, rate: 3.2 },
  chin: { y: 0.09, z: 0.07, p: 0.01, waist: 0, hips: 0.02, neck: 1.12, head: 0.16, f: [0.09, 0.003, 0, 0.014], h: [0.085, 0.009, -1.3, 0.03], tail: [-0.1, 0.05], lid: 0.55, wag: 0.03, rate: 4 },
  bow: { y: 0.152, z: 0.085, p: 0.44, waist: 0.05, hips: 0.02, neck: -0.42, head: -0.12, f: [0.1, 0.004, 0, 0.012], h: [0, 0, 0, 0.012], tail: [1.65, 0.28], wag: 1, rate: 11 },
  cower: { y: 0.142, z: 0.07, p: 0.03, waist: 0.14, hips: 0.14, neck: 0.98, head: 0.18, f: [0.03, 0, 0, 0.004], h: [0.05, 0, 0, 0.004], tail: [-1.35, -0.3], ear: 0.5, lid: 1, wag: 0, rate: 6 },
  creep: { y: 0.178, z: 0.09, p: 0.06, waist: 0.06, hips: 0.05, neck: 0.75, head: 0.05, f: [0, 0, 0, 0], h: [0, 0, 0, 0], tail: [-0.9, -0.15], ear: 0.35, wag: 0.05, rate: 6 },
  sniff: { y: 0.224, z: 0.09, p: 0.27, waist: -0.03, hips: 0.02, neck: 1.6, head: 1.06, f: [0.015, 0, 0, 0], h: [0, 0, 0, 0], tail: [1.0, 0.36], wag: 0.5, rate: 7 },
  dig: { y: 0.205, z: 0.075, p: 0.38, waist: 0, hips: 0, neck: 1.35, head: 0.9, f: [0.055, 0, 0, 0.006], h: [0, 0, 0, 0.016], tail: [1.5, 0.3], wag: 0.6, rate: 9 },
  leap: { y: 0.275, z: 0.1, p: 0, waist: 0.1, hips: 0.12, neck: 0.25, head: -0.06, f: [0, 0, 0, 0], h: [0, 0, 0, 0], tail: [0.75, 0.2], ear: -0.1, wag: 0, rate: 13 },
  back: { y: 0.27, z: 0.1, p: 0, waist: 0.04, hips: 0.1, neck: 1.02, head: 0.32, over: Math.PI, f: [-0.02, 0.095, 0.9, 0.01], h: [0.035, 0.1, 0.5, 0.035], tail: [0.35, 0.05], lid: 0.7, wag: 0.5, rate: 6 },
  // On top of somebody: the belly over their backs, the legs hanging wherever they fall. See pile.js
  flop: { y: 0.2, z: 0.05, p: 0.1, waist: -0.1, hips: -0.3, neck: 1.2, head: 0.2, roll: 0, f: [0.13, 0.1, 0.5, 0.1], h: [-0.12, 0, -1.2, 0.09], tail: [-0.3, 0.02], lid: 1, wag: 0, rate: 11 },
  // Without weight, in the air bubble: his back is long and loose, and the legs hang half bent wherever they drift. See levels/space/company.js
  float: { y: 0.27, z: 0.1, p: -0.12, waist: -0.22, hips: 0.16, neck: 0.02, head: 0, f: [0.035, 0.1, 0.95, 0.012], h: [0.055, 0.055, 0.95, 0.014], tail: [0.75, 0.2], wag: 0.12, rate: 3 },
  // The same where it is tight: rolled up, and he looks out of it with both eyes
  ball: { y: 0.27, z: 0.09, p: 0.1, waist: -0.1, hips: -0.06, neck: 0.55, head: 0.05, curl: 0.94, tuck: 1, tail: [-0.25, 0.05], lid: 1, wag: 0.05, rate: 9 },
  // And asleep in it, beside her
  nap: { y: 0.27, z: 0.09, p: 0, waist: -0.06, hips: -0.02, neck: 0.92, head: 0.36, curl: 1, tuck: 1, tail: [-0.25, 0.05], lid: 0, wag: 0, rate: 2.2 },
  side: { y: 0.27, z: 0.1, p: 0, waist: 0, hips: 0, neck: 0.28, head: 0.05, over: 1.36, f: [0.05, 0.045, 0.2, -0.012], h: [0.03, 0.05, 0.1, -0.012], tail: [0.1, 0.05], lid: 0.5, wag: 0.15, rate: 4.5 },
};
for (const k in POSE) POSE[k] = { ...POSE.stand, ...POSE[k] };
const KEYS = ['y', 'z', 'p', 'waist', 'hips', 'neck', 'head', 'curl', 'tuck', 'roll', 'over', 'ear', 'lid', 'wag'], LISTS = ['f', 'h', 'tail'];

const NECK = [0, 0.31, 0.155], LA = Math.hypot(HEAD[1] - NECK[1], HEAD[2] - NECK[2]), A0 = Math.atan2(HEAD[1] - NECK[1], HEAD[2] - NECK[2]), TIP = [NOSE[1] - HEAD[1], NOSE[2] + 0.012 - HEAD[2]], LB = Math.hypot(...TIP) * BIG_HEAD, B0 = Math.atan2(...TIP);
const DOWN = new V(0, -1, 0);

export class Dog {
  /** quality: 'high', 'medium' or 'low', as in the settings */
  constructor({ quality = 'high', env = null } = {}) {
    const o = { high: { shells: 8, share: 1, fine: true }, medium: { shells: 5, share: 0.8, fine: true }, low: { shells: 0, share: 0.62, fine: false } }[quality] || {}, B = (this.body = kevinBody({ ...o, env })); this.b = B.bones; this.b.head.scale.setScalar(BIG_HEAD); this.mesh = B.mesh; this.group = new THREE.Group(); this.group.rotation.order = 'YXZ'; this.group.scale.setScalar(KEVIN_SCALE); this.turn = new THREE.Group(); this.turn.add(B.mesh); this.group.add(this.turn); this.scale = KEVIN_SCALE;
    // A soft shadow right underneath, darkest when he lies down, as the cats have it
    this.under = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.66).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softDot(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); this.under.position.set(0, 0.009, -0.01); this.group.add(this.under);
    const L = (n, s, S, bend) => new Leg(B.rest, B.bones, [n, n + '2', n + '3'], [s * S[0], S[1], S[2]], bend); this.legs = [L('fl', 1, SOLES[0], -1), L('fr', -1, SOLES[0], -1), L('bl', 1, SOLES[1], 1), L('br', -1, SOLES[1], 1)];
    this.p = { ...POSE.stand, f: [...POSE.stand.f], h: [...POSE.stand.h], tail: [...POSE.stand.tail] }; this.t = Math.random() * 60; this.phase = 0; this.v = 0; this.yaw = 0; /* fl, fr, bl, br: opposite corners step together when he turns on the spot */ this.steps = new Steps([[0, 3], [1, 2]], { secs: 0.19, far: 0.24, most: 0.62 }); this.gaze = { x: 0, y: 0, tx: 0, ty: 0, next: 1 }; this.blink = 2; this.aw = 1; this.wagK = 0; this.wagT = 0; this.pant = 0; this.jaw = 0; this.shiver = 0; this.tilt = 0; this.tiltTo = 0; this.shakeT = 0; this.barkT = 0; this.reachK = 0; this.lie = 0; this.lastY = null; this.vy = 0; this.reach = new V(); this.pawK = [0, 0]; this.pawAt = [new V(), new V()]; this.cross = 0; this.leap = 0; /* without weight: how much of it, and how hard he paddles */ this.light = 0; this.paddle = 0;
    this.M = [0, 1].map(() => ({ m: new THREE.Matrix4(), inv: new THREE.Matrix4(), q: new Q(), pitch: 0 })); this.q = Array.from({ length: TAILS + 2 }, () => new Q());
    this.ears = [0, 1].map(() => ({ a: 0, va: 0, f: 0, vf: 0, at: new V(), vel: new V(), fresh: true })); this.hair = GROUPS.map(([b, at]) => ({ b: B.bones[b], at: new V(...at), x: new V(), v: new V(), pos: new V(), vel: new V(), fresh: true })); this.hang = { x: 0, z: 0, vx: 0, vz: 0, vel: new V(), pos: new V(), fresh: true };
  }
  /** Shakes himself from nose to tail. */
  shake() { if (this.shakeT <= 0) this.shakeT = 1.25; }
  /** Opens his mouth for one bark. */
  bark() { this.barkT = 0.24; }
  /** After a jump to another place nothing should fly about. */
  settle() { for (const e of [...this.ears, ...this.hair, this.hang]) e.fresh = true; this.lastY = null; }
  /** The tip of his nose, the top of his head, the middle of his back: places in the world that others can use. */
  noseAt(out) { return this.b.head.localToWorld(out.set(0, TIP[0], TIP[1])); }
  /** up: how far above the bone, in his own measures */
  spot(bone, x, y, z, out) { return this.b[bone].localToWorld(out.set(x, y, z)); }

  #blend(dt, pose) { const T = POSE[pose] || POSE.stand, k = 1 - Math.exp(-T.rate * dt), p = this.p; for (const n of KEYS) p[n] += (T[n] - p[n]) * k; for (const n of LISTS) for (let i = 0; i < p[n].length; i++) p[n][i] += (T[n][i] - p[n][i]) * k; return p; }
  #frames() { const { body, waist, hips } = this.b, [F, H] = this.M; body.updateMatrix(); waist.updateMatrix(); hips.updateMatrix(); F.m.copy(body.matrix); F.q.copy(body.quaternion); H.m.multiplyMatrices(F.m, waist.matrix).multiply(hips.matrix); H.q.copy(F.q).multiply(waist.quaternion).multiply(hips.quaternion); for (const o of this.M) { o.inv.copy(o.m).invert(); const e = o.m.elements; o.pitch = Math.atan2(-e[9], Math.hypot(e[8], e[10])); } }
  /** Where a foot is at this moment of the stride: on the ground it goes back as fast as he goes forward, so it does not slip. */
  #stride(off, duty, travel, lift, curl) { const f = (this.phase + off) % 1, on = f < duty, q = on ? f / duty : (f - duty) / (1 - duty); return on ? [travel * (0.5 - q), 0, smooth(0.7, 1, q) * 0.45] : [travel * (smooth(0, 1, q) - 0.5), Math.sin(q * Math.PI) * lift, Math.sin(Math.min(1, q * 1.25) * Math.PI) * curl * (1 - q * 0.4) + (1 - smooth(0, 0.3, q)) * 0.45]; }
  #look(dt, look, k) {
    const G = this.gaze; if (look) { this.group.worldToLocal(v1.copy(look)); const h = this.M[0].m, e = h.elements; v1.x -= e[12]; v1.y -= e[13] + 0.17; v1.z -= e[14] + 0.12; G.tx = clamp(Math.atan2(v1.x, v1.z), -1.35, 1.35); G.ty = clamp(-Math.atan2(v1.y, Math.hypot(v1.x, v1.z)), -0.75, 0.75); G.next = 1; } else if ((G.next -= dt) < 0) { G.next = rnd(1, 4.5); G.tx = rnd(-0.75, 0.75); G.ty = rnd(-0.18, 0.16); }
    G.x = damp(G.x, G.tx * k, 6, dt); G.y = damp(G.y, G.ty * k, 6, dt); return G;
  }

  /**
   * One tick. speed in m/s. pose: see POSE. look: a place in the world he looks at. soles: how much higher or lower the ground is under each paw, see stance.js.
   * nose: a place in the world that his nose goes to. paw: [left, right], a place in the world for a front paw, or null. pant, wag, shiver: 0 to 1. tilt: his head to one side. run: legs go although he does not get on. eyes: how far open. jaw: mouth open. cross: both eyes on the tip of his nose. still: no gazing about
   */
  update(dt, { speed = 0, pose = 'stand', look = null, soles = null, nose = null, paw = null, pant = 0, wag = null, shiver = 0, tilt = null, eyes = 1, jaw = 0, cross = 0, still = false } = {}) {
    dt = Math.min(dt, 0.05); const { b, q: n, legs } = this, t = (this.t += dt), P = this.#blend(dt, pose), s = this.scale, up = pose === 'stand' || pose === 'creep' || pose === 'sniff' || pose === 'cower';
    // How fast the legs go
    const yaw = this.group.rotation.y; this.yaw = yaw; this.v = damp(this.v, up ? speed / s : 0, 10, dt); this.steps.update(dt, yaw, up && this.v < 0.12 && this.leap < 0.02 && this.light < 0.02 ? 1 : 0); const v = this.v, go = smooth(0.04, 0.4, v), run = smooth(1.9, 3.1, v), trot = smooth(0.5, 1.0, v) * (1 - run), f = v < 0.8 ? 1.3 + v * 1.1 : lerp(2.18 + (v - 0.8) * 0.5, 2.55 + v * 0.16, run), duty = lerp(lerp(0.62, 0.46, trot), lerp(0.34, 0.24, smooth(3, 6, v)), run), travel = Math.min((this.v * duty) / f, 0.25);
    this.phase = (this.phase + dt * f * (go > 0.01 ? 1 : 0)) % 1; const ph = this.phase * TAU, y0 = this.group.position.y; this.vy = damp(this.vy, dt && this.lastY !== null ? clamp((y0 - this.lastY) / dt, -9, 9) : 0, 14, dt); this.lastY = y0; this.leap = damp(this.leap, pose === 'leap' ? 1 : 0, 16, dt); const leap = this.leap; this.light = damp(this.light, pose === 'float' || pose === 'ball' || pose === 'nap' ? 1 : 0, 2.5, dt);
    this.pant = damp(this.pant, pant, pant > this.pant ? 2.5 : 1.2, dt); this.shiver = damp(this.shiver, shiver, 6, dt); const pn = this.pant, puff = Math.sin(t * 27), sh = this.shiver * (0.7 + 0.3 * Math.sin(t * 1.7)), tr = Math.sin(t * 83) * sh, asleep = 1 - P.lid, breath = Math.sin(t * lerp(2.5, 1.35, asleep)), wob = this.#shaking(dt), hop = run * Math.max(0, Math.sin(ph + 2.4));
    // Tail wagging starts at the shoulders and grows toward the back
    const w = wag ?? P.wag; this.wagK = damp(this.wagK, w, 4, dt); this.wagT += dt * lerp(9, 21, clamp(this.wagK)); const wg = Math.sin(this.wagT) * this.wagK * (1 - leap), hip = wg * 0.2 * smooth(0.3, 1, this.wagK) * (1 - run);
    b.body.position.set(tr * 0.0016 + wob * 0.006, P.y - go * (1 - run) * 0.006 + trot * Math.abs(Math.sin(ph)) * 0.014 + hop * 0.052 - run * 0.012 + breath * 0.0012 + pn * puff * 0.0011 - smooth(0, 1, this.barkT * 4) * 0.004, P.z); b.body.rotation.set(P.p - clamp(this.vy * 0.24, -0.75, 0.9) * leap + run * Math.sin(ph - 0.5) * 0.2, -hip * 0.35, P.roll + wob * 0.42 + tr * 0.012 + P.curl * 0.02);
    b.waist.rotation.set(P.waist + run * Math.sin(ph + 0.8) * 0.2, -0.82 * P.curl + hip * 0.6, wob * -0.14); b.hips.rotation.set(P.hips + run * Math.sin(ph + 0.8) * 0.24, -0.82 * P.curl + hip, wob * -0.2); b.waist.scale.setScalar(1 + breath * lerp(0.014, 0.022, asleep) + pn * puff * 0.012);
    this.turn.rotation.z = P.over; { const a = P.over, h = lerp(0.265, 0.112, smooth(0, 1.2, Math.abs(a))); this.turn.position.set(0.265 * Math.sin(a), h - 0.265 * Math.cos(a), 0); if (Math.abs(a) < 0.002) this.turn.position.set(0, 0, 0); } this.#frames();

    // Neck and head: they look where they want to, or bring the nose to a place
    const free = pose === 'sleep' || pose === 'nap' || pose === 'flop' || pose === 'back' || pose === 'side' ? 0 : pose === 'ball' ? 0.3 : pose === 'sniff' || pose === 'dig' ? 0.12 : pose === 'chin' ? 0.35 : 1; this.aw = damp(this.aw, free, 5, dt); const g = this.#look(dt, look, still ? 0 : 1), k = this.aw, bk = smooth(0, 0.12, this.barkT) * 0.16;
    if (tilt !== null) this.tiltTo = tilt; else if (Math.random() < dt * 0.2) this.tiltTo = Math.random() < 0.6 ? 0 : rnd(-0.4, 0.4); this.tilt = damp(this.tilt, this.tiltTo * k * (1 - go), 6, dt);
    let nx = P.neck + run * 0.34 - trot * 0.05 + g.y * 0.3 * k + go * (1 - run) * Math.sin(ph * 2) * 0.03 - bk, ny = g.x * 0.42 * k * (1 - run * 0.4) + P.curl * 1.15, hx = P.head + g.y * 0.9 * k + run * (0.03 + Math.sin(ph - 0.9) * 0.05) - bk * 1.3, hy = g.x * k * (1 - run * 0.4) + P.curl * 2.0;
    this.reachK = damp(this.reachK, nose ? 1 : 0, 8, dt); if (nose) this.reach.copy(nose); if (this.reachK > 0.01) {
      // Two pieces, neck and head, from the shoulders to the place
      const N = v2.set(0, NECK[1] - 0.27, NECK[2] - 0.1).applyMatrix4(this.M[0].m); this.turn.worldToLocal(v1.copy(this.reach)).sub(N); const flat = Math.hypot(v1.x, v1.z), d = clamp(Math.hypot(flat, v1.y), Math.abs(LA - LB) + 0.015, LA + LB - 0.002), a = Math.atan2(v1.y, flat), up1 = a + Math.acos(clamp((LA * LA + d * d - LB * LB) / (2 * LA * d), -1, 1)), dn = Math.atan2(d * Math.sin(a) - LA * Math.sin(up1), d * Math.cos(a) - LA * Math.cos(up1)), yw = clamp(Math.atan2(v1.x, v1.z), -1.9, 1.9), K = smooth(0, 1, this.reachK);
      nx = lerp(nx, A0 - up1, K); hx = lerp(hx, B0 - dn, K); ny = lerp(ny, yw, K); hy = lerp(hy, yw, K);
    }
    face(b.neck, this.M[0].q, n[0], nx + tr * 0.006, ny, wob * 0.25); face(b.head, n[0], n[1], hx + tr * 0.012, hy + tr * 0.01, -this.tilt + P.curl * 0.3 + wob * 0.62);
    this.#legs(P, { go, run, trot, duty, travel, leap, soles, paw, dt, pose, t });

    // Tail
    let q = this.M[1].q; for (let i = 0; i < TAILS; i++) { const c = (i + 1) / TAILS, lift = P.tail[0] + P.tail[1] * i + (run * (-0.5 + 0.12 * Math.sin(ph - i * 0.6)) + trot * 0.04 * Math.sin(ph * 2 - i * 0.6)) - this.vy * 0.05 * c * leap, sway = wg * (0.55 + c * 0.5) * (1 - run * 0.7) - P.curl * (1.9 + i * 0.42) + Math.sin(t * 1.1 - i * 0.5) * 0.05 * c + this.light * Math.sin(t * 0.55 - i * 0.7) * 0.16 * c + wob * (0.5 + c * 0.9); q = face(b['t' + i], q, n[2 + i], lift, sway, 0); }

    // Mouth and eyes
    this.barkT = Math.max(0, this.barkT - dt); this.jaw = damp(this.jaw, Math.max(jaw, smooth(0.15, 0.75, pn) * (0.8 + 0.1 * puff), this.barkT > 0.06 ? 1 : 0), 26, dt); b.jaw.rotation.x = this.jaw * 0.42 - 0.05; this.body.out.value.set(smooth(0.1, 0.6, pn), pn * puff + this.jaw * 0.1);
    this.blink -= dt; if (this.blink < -0.12) this.blink = rnd(1.5, 5); const open = clamp(Math.min(P.lid, eyes, 1 - pn * 0.18) * (this.blink < 0 ? 0 : 1)); this.open = damp(this.open ?? 1, open, 26, dt); const X = this.body.cross; X.value = damp(X.value, cross, 7, dt); for (const [a, c] of this.body.lids) { const o = a.parent.parent, e = o.scale, side = Math.sign(o.position.x), z = side * X.value * 0.44; o.rotation.y = side * 0.3 - z; a.parent.rotation.y = z; e.x = e.y = lerp(0.9, 1, this.open); e.z = lerp(0.52, 1, this.open); a.rotation.x = -0.02 - this.open * 0.76; c.rotation.x = Math.PI + 0.02 + this.open * 0.8; }
    { const m = this.under.material, c = P.curl; m.opacity = damp(m.opacity, leap > 0.3 || this.airy || this.light > 0.3 ? 0 : lerp(1, 0.5, smooth(0.1, 0.27, P.y * Math.cos(P.over * 0.5) + 0.05 * hop)), 12, dt); this.under.visible = m.opacity > 0.02; this.under.scale.set(1 + c * 0.35, 1, 1 - c * 0.35); this.under.position.z = -0.01 + c * 0.03; }
    this.#dangle(dt, P, run);
  }
  /** How far he is turned round his long axis at this moment of the shake: it runs from the head to the tail */
  #shaking(dt) { if (this.shakeT <= 0) return 0; this.shakeT -= dt; const u = 1 - Math.max(0, this.shakeT) / 1.25; return Math.sin(this.t * 41) * smooth(0, 0.18, u) * smooth(1, 0.7, u); }
  #legs(P, { go, run, trot, duty, travel, leap, soles, paw, dt, pose, t }) {
    // Walk: one foot after the other. Trot: opposite corners together. Gallop: a bound, front pair and hind pair, a little apart
    const walk = [0.25, 0.75, 0, 0.5], diag = [0.5, 0, 0, 0.5], race = [0.1, 0, 0.55, 0.47], near = (a, c) => a + wrapAngle((c - a) * TAU) / TAU;
    this.legs.forEach((L, i) => {
      const hind = i > 1, side = i % 2 ? -1 : 1, M = this.M[hind ? 1 : 0], [x, , z] = L.sole, F = hind ? P.h : P.f, d = near(walk[i], diag[i]), off = lerp(lerp(walk[i], d, Math.min(1, trot + run)), near(d, race[i]), run) + 2, [dz, dy, toe] = this.#stride(off, duty, travel, lerp(0.034, hind ? 0.07 : 0.085, run) + trot * 0.022, hind ? 0.8 : 1.2);
      let X = x * (1 - go * 0.2) + side * F[3], Y = dy * go + F[1] + (soles ? soles[i] / this.scale : 0), Z = z + F[0] + dz * go, T = toe * go + F[2];
      if (pose === 'dig' && !hind) { const a = t * 15 + i * Math.PI, c = smooth(0.15, 0.3, P.p); Z += Math.cos(a) * 0.045 * c; Y += Math.max(0, Math.sin(a)) * 0.05 * c; T += Math.max(0, Math.sin(a + 1)) * 0.8 * c; }
      { const w = this.steps.off[i], up = this.steps.up[i]; if (w || up) { const c = Math.cos(w), s = Math.sin(w), x0 = X; X = x0 * c + Z * s; Z = Z * c - x0 * s; Y += up * 0.035; T += up * 0.35; } }
      if (Math.abs(P.over) > 0.3) { const k = smooth(0.3, 1.2, Math.abs(P.over)), a = t * (hind ? 5.5 : 7) + i * 1.9, lively = pose === 'back' ? 1 : 0.15; Y += Math.sin(a) * 0.014 * k * lively; Z += Math.cos(a) * 0.022 * k * lively; }
      if (this.light > 0.01) { const k = this.light, a = this.paddle * k, w = t * 6.2 + (side > 0 ? 0 : Math.PI) + (hind ? 1.9 : 0); Y += (Math.sin(t * (0.61 + i * 0.09) + i * 1.9) * 0.013) * k + (Math.max(0, Math.sin(w)) * 0.045 + 0.005) * a; Z += (Math.sin(t * (0.49 + i * 0.08) + i * 2.6) * 0.02) * k + (Math.cos(w) * 0.05) * a; X += side * (0.006 + Math.sin(t * 0.43 + i * 2.2) * 0.008) * k; T += Math.sin(t * 0.7 + i * 1.3) * 0.2 * k - (0.2 + Math.cos(w) * 0.4) * a; }
      if (leap > 0.01) { v2.set(x, hind ? -0.185 : -0.12, hind ? -0.19 : 0.15).applyMatrix4(M.m); X = lerp(X, v2.x, leap); Y = lerp(Y, Math.max(0, v2.y), leap); Z = lerp(Z, v2.z, leap); T = lerp(T, hind ? 1.0 : -0.3, leap); }
      if (!hind) { const at = paw?.[i]; this.pawK[i] = damp(this.pawK[i], at ? 1 : 0, at ? 9 : 7, dt); if (at) this.pawAt[i].copy(at); const k = smooth(0, 1, this.pawK[i]); if (k > 0.01) { this.turn.worldToLocal(v2.copy(this.pawAt[i])); X = lerp(X, v2.x, k); Y = lerp(Y, v2.y, k) + Math.sin(k * Math.PI) * 0.03; Z = lerp(Z, v2.z, k); T = lerp(T, -0.35, k); } }
      if (P.tuck > 0.01) { v2.set(x * 0.4, -0.05, hind ? -0.02 : 0.06).applyMatrix4(M.m); X = lerp(X, v2.x, P.tuck); Y = lerp(Y, this.light > 0.01 ? lerp(0.03, v2.y, this.light) : 0.03, P.tuck); Z = lerp(Z, v2.z, P.tuck); } L.b[0].scale.setScalar(1 - P.tuck * 0.85);
      L.plant(M.inv, M.pitch, X, Y, Z, T);
    });
  }
  /** Ears, hair and tags: they want to hang straight down, and come after whatever they hang on. */
  #dangle(dt, P, run) {
    this.group.updateWorldMatrix(true, true); const { b } = this, back = P.ear + run * 0.12; if (dt <= 0) return; b.head.getWorldQuaternion(q1).invert(); const loose = this.light, G = 9.8 * (1 - loose), T0 = this.t;
    this.ears.forEach((E, i) => {
      const s = i ? -1 : 1, e = b[i ? 'earr' : 'earl'], at = v1.setFromMatrixPosition(e.matrixWorld); if (E.fresh) { E.fresh = false; E.at.copy(at); E.vel.set(0, 0, 0); } v2.copy(at).sub(E.at).divideScalar(dt).clampLength(0, 14); E.at.copy(at); v3.copy(v2).sub(E.vel).divideScalar(dt).clampLength(0, 60); E.vel.copy(v2);
      // What pulls at the ear, seen from the head: its weight, the jolt, and the wind when he runs
      v3.multiplyScalar(-0.55).add(v2.multiplyScalar(-0.7)); v3.y -= G; v3.applyQuaternion(q1); const pull = Math.hypot(v3.x, v3.y, v3.z), a = clamp(Math.atan2(v3.x * s, Math.max(-v3.y, 0.6 * Math.abs(v3.x))), -0.06, 2.1) * (v3.y > 0 ? 1.5 : 1), lift = v3.y > 0 ? clamp(v3.y * 0.16, 0, 1.6) : 0, f = clamp(Math.atan2(-v3.z, Math.max(4, -v3.y)), -1.1, 1.1) + back * 0.7;
      const K = 40 + pull * 9; E.va += ((clamp(a * (1 - loose * 0.6) + lift + loose * (0.95 + 0.22 * Math.sin(T0 * 0.63 + i * 1.7)), -0.06, 2.2) - E.a) * K - E.va * 9.5) * dt; E.a += E.va * dt; E.vf += ((f * (1 - loose * 0.6) + loose * 0.3 * Math.sin(T0 * 0.47 + i * 2.1) - E.f) * K - E.vf * 10) * dt; E.f += E.vf * dt; if (E.a < -0.07) { E.a = -0.07; E.va = Math.max(0, E.va) * 0.3; } E.a = Math.min(E.a, 2.4); E.f = clamp(E.f, -1.3, 1.3);
      e.rotation.set(E.f, 0, s * E.a); b[i ? 'earr2' : 'earl2'].rotation.set(clamp(E.vf * -0.045, -0.6, 0.6), 0, s * clamp(E.va * -0.05 - E.a * 0.12, -0.8, 0.8));
    });
    this.group.getWorldQuaternion(q1).multiply(this.turn.quaternion).invert(); const swing = this.body.swing;
    this.hair.forEach((H, i) => {
      const at = v1.copy(H.at).applyMatrix4(H.b.matrixWorld); if (H.fresh) { H.fresh = false; H.pos.copy(at); H.vel.set(0, 0, 0); H.x.set(0, 0, 0); H.v.set(0, 0, 0); } v2.copy(at).sub(H.pos).divideScalar(dt).clampLength(0, 14); H.pos.copy(at);
      // Where it wants to be: down, as seen from the way it grew, and a little behind when he moves. Then the jolt since the last picture
      M4.extractRotation(H.b.matrixWorld); v3.copy(DOWN).applyMatrix4(M4); if (i === 8) v3.set(0, 0, 0); v3.multiplyScalar(-1).add(DOWN).multiplyScalar((i === 8 ? 0.42 : 0.4) * (1 - loose)).addScaledVector(v2, -0.045); const K = 150, C = 13; H.v.addScaledVector(v2.clone().sub(H.vel), -0.62); H.vel.copy(v2); H.v.x += ((v3.x - H.x.x) * K - H.v.x * C) * dt; H.v.y += ((v3.y - H.x.y) * K - H.v.y * C) * dt; H.v.z += ((v3.z - H.x.z) * K - H.v.z * C) * dt; H.v.clampLength(0, 16); H.x.addScaledVector(H.v, dt).clampLength(0, 0.85); swing[i].copy(H.x).applyQuaternion(q1);
    });
    const T = this.hang, tags = this.body.collar.tags, at = tags.getWorldPosition(v1); if (T.fresh) { T.fresh = false; T.pos.copy(at); T.vel.set(0, 0, 0); } v2.copy(at).sub(T.pos).divideScalar(dt).clampLength(0, 14); T.pos.copy(at); v3.copy(v2).sub(T.vel).divideScalar(dt).clampLength(0, 40).multiplyScalar(-0.5); T.vel.copy(v2); v3.y -= G; tags.parent.getWorldQuaternion(q1).invert(); v3.applyQuaternion(q1); const tx = clamp(Math.atan2(-v3.z, Math.max(1, -v3.y)), -1.25, 0.5), tz = clamp(Math.atan2(v3.x, Math.max(1, -v3.y)), -1, 1);
    T.vx += ((tx * (1 - loose * 0.5) - loose * (0.55 + 0.3 * Math.sin(T0 * 0.71)) - T.x) * 170 - T.vx * 7) * dt; T.x = clamp(T.x + T.vx * dt, -1.4, 0.6); T.vz += ((tz - T.z) * 170 - T.vz * 7) * dt; T.z = clamp(T.z + T.vz * dt, -1.2, 1.2); tags.rotation.set(T.x, 0, T.z);
  }
}

// ---- His voice
/** One bark: a small dog, but with a chest. Never shrill. */
export function woof(A, g = 1) { const k = rnd(0.94, 1.08); A.voice({ pitch: [330 * k, 520 * k, 400 * k, 250 * k], form1: [560, 980, 820, 520], form2: [1500, 1900, 1700, 1250], t: 0.145, g: 0.3 * g }); A.hiss({ f0: 1250, f1: 620, t: 0.09, g: 0.07 * g, q: 0.9 }); }
/** A thin, short whimper. */
export function whimper(A, g = 1) { const k = rnd(0.93, 1.08); A.voice({ pitch: [560 * k, 760 * k, 700 * k, 520 * k], form1: [620, 820, 760, 600], form2: [2000, 2300, 2100, 1800], t: 0.34, g: 0.05 * g, vib: 8, type: 'triangle' }); }
/** A low, pleased grumble. */
export function grumble(A, g = 1) { const k = rnd(0.94, 1.06); A.voice({ pitch: [150 * k, 190 * k, 165 * k, 130 * k], form1: [380, 520, 460, 360], form2: [1000, 1200, 1100, 950], t: 0.55, g: 0.09 * g, vib: 11 }); }
export function sigh(A, g = 1) { A.hiss({ f0: 900, f1: 380, t: 0.7, g: 0.05 * g, q: 0.7 }); }
export function sniffs(A, g = 1, n = 3) { for (let i = 0; i < n; i++) A.hiss({ f0: 1900 + Math.random() * 500, f1: 2700, t: 0.07, g: 0.03 * g, q: 1.6, delay: i * 0.13 }); }
/** One breath of panting. */
export function huff(A, g = 1, out = true) { A.hiss({ f0: out ? 1500 : 2100, f1: out ? 1050 : 2600, t: 0.1, g: 0.016 * g, q: 0.9 }); }
/** Ears and coat flapping, and the tags. */
export function flap(A, g = 1) { for (let i = 0; i < 9; i++) A.hiss({ f0: 700 + Math.random() * 300, f1: 380, t: 0.05, g: 0.07 * g * Math.sin(((i + 0.7) / 9.4) * Math.PI), q: 0.8, delay: 0.12 + i * 0.077 }); for (let i = 0; i < 6; i++) A.tone({ f: 4200 + Math.random() * 1300, t: 0.07, g: 0.006 * g, delay: 0.16 + i * 0.12, a: 0.001 }); }
