import * as THREE from 'three';
import { clamp, damp, smooth, wrapAngle } from '../../core/util.js';
import { DO, stand } from './crew.js';
import { DECK } from './plan.js';
import { place } from './furnish.js';

// What two people do together: they walk up to each other, look at each other, and give each other something. For the love story of the woman at the rack and the man at the workbench (love.js, strap.js).

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, Y = DECK.hold.y, UP = new V(0, 1, 0), v = new V(), w = new V(), a = new V(), b = new V(), T1 = new V(), q1 = new Q(), q2 = new Q();
export const turn = (x, y, z) => new Q().setFromEuler(new THREE.Euler(x, y, z));
/** Where the two of them work, and a place seen from there: x to their left, z in front of them */
const from = (P) => (x, y, z) => new V(x, 0, z).applyAxisAngle(UP, P.yaw).add(P).setY(Y + y);
export const BENCH = place([-1, 11.28, 1.15], 'hold'), RACK = place([0, 10.86, 1.05], 'hold'), atB = from(BENCH), atR = from(RACK), TOP = 0.92;
/** With every picture: the eyes and the mouths of both, the head of the cat, and her list */
export const HIM = new V(), HER = new V(), HIS = new V(), HERS = new V(), CAT = new V(), LIST = new V();
/** What a hand holds, from the wrist: between thumb and fingers of the right and of the left hand */
export const PINCH = { R: new V(0.028, -0.045, 0.118), L: new V(-0.028, -0.045, 0.118) };

// ---- what they do in a scene
const KL = new V(0.2, -0.75, 1), KR = new V(-0.2, -0.75, 1);
/** Somebody plays a part. s.unlist: her list hangs somewhere, and she has both hands free. s.does: yaw: which way the body turns. to: a place to walk to, pace: how fast, back: backwards, without turning round. low: down on the heels. L, R: what a hand does (see `goes`). eye: what they look at. twist, bow, glad: as in figure.js. base: they go on with their work meanwhile. home: back to where they belong, and then it is over. tilt: the head to one side. lift: a little higher, on their toes */
export function acts(s, dt, n, f) {
  const A = s.does; if (!A) { s.role = s.before; (s.role || DO[s.who])(s, dt, n, f); return; } const free = f.look, list = s.board && !s.unlist; if (list) boards(s, dt, A);
  if (A.base) (s.before || DO[s.who])(s, dt, n, f); else {
    const p = f.pos, T = A.to; let step = 0, walks = false, yaw = A.yaw ?? f.yaw; f.rise = 0.10 * n + Math.sin(s.t * 0.6) * 0.012 * n + (A.lift || 0);
    if (T && n < 0.02) { const dx = T.x - p.x, dz = T.z - p.z, d = Math.hypot(dx, dz), way = Math.atan2(dx, dz); if (d < 0.012) { A.to = null; A.v = 0; } else { if (!A.back && d > 0.30) yaw = way; const off = A.back ? 0 : Math.abs(wrapAngle(way - f.yaw)); A.v = damp(A.v || 0, Math.min(A.pace || 0.9, 0.10 + d * 1.5) * Math.max(d > 0.30 ? 0 : 0.4 /* the last step may go to the side */, smooth(1.3, 0.5, off)), 4, dt); const m = Math.min(d, A.v * dt); p.x += (dx / d) * m; p.z += (dz / d) * m; step = A.back ? -m : m; walks = A.v > 0.12; s.level.physics.move(s.wall, p.x, p.z); } }
    const d = wrapAngle(yaw - f.yaw), m = Math.abs(d); s.go = s.go ? m > 0.02 : m > 0.10; s.spin = damp(s.spin || 0, s.go ? Math.sign(d) * Math.min(A.quick || 2.0, 0.25 + m * 2.2) : 0, 7, dt); if (Math.abs(s.spin) < 1e-3) s.spin = 0; f.yaw += Math.abs(s.spin * dt) > m ? d : s.spin * dt; const turns = !walks && Math.abs(s.spin) > 0.45; if (turns) step = Math.abs(s.spin) * 0.2 * dt;
    const want = A.low && n < 0.02 ? 1 : 0; s.knee = clamp((s.knee || 0) + clamp(want - (s.knee || 0), -dt / 1.2, dt / 1.2)); const k = smooth(0, 1, s.knee); if (k) { const top = f.S.hip - f.S.seat - 0.085 * (f.S.hip / 0.93) - 0.012; s.low = true; f.sit = top + (0.26 - top) * k; f.back = 0.02 - 0.06 * k; for (const [e, x] of [['L', 0.10], ['R', -0.10]]) { s.foot(e, x * (1 + 0.3 * k), 0.085 - 0.015 * k + 0.03 * Math.sin(k * PI), -0.02 - 0.34 * k, 1.6 * k); s['F' + e].pole = e === 'L' ? KL : KR; } f.play('rest'); } else { if (s.low) { s.low = false; f.sit = null; f.back = null; s.feet(false); s.FL = s.FR = null; } f.play(walks ? ((A.pace || 0.9) < 0.5 || A.back ? 'slow' : 'walk') : turns ? 'slow' : 'rest'); stand(s, n, f); }
    A.y = k ? f.sit - (f.S.hip - f.S.seat - 0.09) : 0; s.way = step; f.bow = (A.bow || 0) + 0.12 * k; if (A.home && !A.to && !k && m < 0.03) { s.role = s.before; s.before = s.does = null; s.spin = 0; f.yaw = s.home.yaw; f.twist = f.tilt = f.doze = 0; f.play('rest'); s.let('L'); s.let('R'); A.then?.(); return; }
  }
  for (const e of ['L', 'R']) if (A[e]) A[e](s, f, dt, A.y || 0); else if (!A.base && !(e === 'L' && list)) s.let(e); f.look = A.eye !== undefined ? A.eye : A.base ? f.look : free; f.twist = A.twist || 0; f.tilt = A.tilt || 0; if (A.doze != null) f.doze = damp(f.doze || 0, A.doze, 5, dt); if (A.glad != null) f.glad = A.glad;
}
/** Her list: in front of her while she works, and down at her side while somebody stands in front of her. The left hand has it all the time */
const FRONT = [new V(0.12, 1.10, 0.31), new Q().setFromEuler(new THREE.Euler(0.95, 0.12, 0, 'YXZ'))], SIDE = [new V(0.262, 0.655, 0.035), new Q().setFromEuler(new THREE.Euler(0.06, PI / 2, 0, 'YXZ'))];
function boards(s, dt, A) {
  s.aside = damp(s.aside || 0, A.side ? 1 : 0, 3.2, dt); if (A.base && s.aside < 0.02) return; const u = s.aside, y = A.y || 0, B = s.board; B.position.lerpVectors(FRONT[0], SIDE[0], u); B.position.y += y; B.quaternion.slerpQuaternions(FRONT[1], SIDE[1], u);
  s.hand('L', a.set(0.19, 0.98, 0.195).lerp(b.set(0.248, 0.905, 0.03), u).setY(0.98 + (0.905 - 0.98) * u + y), [-0.2 * (1 - u), 0.55 - 1.55 * u, 0.8 - 0.75 * u], [0.2 + 0.8 * u, -0.8 + 0.8 * u, 0.55 * (1 - u)], [0.4 + 0.2 * u, 0.4 + 0.2 * u, 0.2]);
}
/** A hand goes to a place, given in their own frame: the wrist, along the fingers, the back of the hand. r: how fast. Once it is there it stays with what it touches */
export function goes(s, e, dt, at, z, y, curl, r = 5) {
  const k = 'to' + e, f = s.f, H = (s[k] ||= { at: new V(), t: -9 }); if (Math.abs(s.t - H.t) > 0.2) H.at.fromArray(f.H, f.S.b[e + '_Hand'] * 3); H.t = s.t; H.at.lerp(at, 1 - Math.exp(-r * dt)); H.off = H.at.distanceTo(at); s.fast = true; s.hand(e, H.at, z, y, curl); s.fast = false;
}
/** The right or the left hand reaches for something in the room (`t`), and bends down to it if it is far */
export const reaches = (e, t, { r = 4, curl = [0.5, 0.6, 0.05], off = 0.145 } = {}) => (s, f, dt, y) => { const x = e === 'R' ? -1 : 1; f.local(t, b); const d = T1.copy(b).sub(v.set(0.17 * x, 1.32 + y, 0.02)), l = d.length(); d.normalize(); if (l > 0.58) f.bow += Math.min(0.5, (l - 0.58) * 1.6); goes(s, e, dt, b.addScaledVector(d, -off), [d.x, d.y, d.z], [0.45 * x, 0.85, 0.1], curl, r); };
/** Something is held in front of the chest, to look at it */
export const holds = (e, x = 0.10, h = 1.16, z = 0.36, r = 4) => (s, f, dt, y) => { const i = e === 'R' ? 1 : -1; goes(s, e, dt, b.set(-x * i, h + y, z), [0.42 * i, 0.24, 0.87], [-0.45 * i, 0.88, 0.1], [0.55, 0.62, 0.05], r); };
export const LAX = { R: (s, f, dt, y) => goes(s, 'R', dt, b.set(-0.17, 0.98 + y * 0.9, 0.24), [0.25, -0.30, 0.92], [-0.35, 0.88, 0.30], [0.4, 0.35, 0.2], 3) };

// ---- small things that go from one to the other
/** `by` says where it is now: it fills in a place and a turn. It gets there softly from wherever it was before */
export class Prop {
  constructor(level, m) { this.level = level; this.m = m; this.k = 1; this.p = new V(); this.q = new Q(); this.by = null; m.userData.noWall = true; m.traverse((o) => { o.userData.noWall = true; }); }
  to(by, secs = 0.3) { const m = this.m, C = this.level.cat.model; if (C.held === m) C.held = null; if (this.worn) { this.worn.bare(m); this.worn = null; } if (m.parent !== this.level.scene) { if (m.parent) this.level.scene.attach(m); else this.level.scene.add(m); m.scale.setScalar(1); } this.p.copy(m.position); this.q.copy(m.quaternion); this.by = by; this.secs = secs; this.k = secs ? 0 : 1; this.bit = false; m.visible = true; return this; }
  /** Behind her ear for good: a part of her, so that it fades with her if she stands between the cat and the eye */
  wear(f, at, turn, joint = 'Head') { this.to(null, 0); f.wear(this.m, joint, at, turn); this.worn = f; }
  /** In the cat's mouth. While it is on its way there she sits still; after that it is a part of her head */
  bite(at, turn, secs = 0.3) { this.to((p, q) => { const h = this.level.cat.model.bones.head; h.updateWorldMatrix(true, false); h.localToWorld(p.copy(at)); h.getWorldQuaternion(q).multiply(turn); }, secs); this.bit = true; this.at = at; this.turn = turn; }
  get mouth() { return this.bit; }
  update(dt) {
    const m = this.m; if (this.bit && this.k >= 1) { const C = this.level.cat.model, h = C.bones.head; if (C.held !== m || m.parent !== h) { if (C.held && C.held !== m) C.held.visible = false; h.add(m); C.held = m; m.position.copy(this.at); m.quaternion.copy(this.turn); m.scale.setScalar(1 / h.getWorldScale(v).x); } return; }
    if (!this.by || !m.visible) return; this.by(a, q1); if (this.k < 1) { this.k = Math.min(1, this.k + dt / this.secs); const u = smooth(0, 1, this.k); m.position.lerpVectors(this.p, a, u); m.quaternion.slerpQuaternions(this.q, q1, u); } else { m.position.copy(a); m.quaternion.copy(q1); }
  }
}
/** Held in a hand: `at` and `turn` from the wrist, as in Figure.hold */
export const inHand = (s, e, at, turn) => (p, q) => { const f = s.f, i = f.S.b[e + '_Hand'], G = q2.fromArray(f.G, i * 4).multiply(f.S.arm[e].palm); f.world(p.copy(at).applyQuaternion(G).add(w.fromArray(f.H, i * 3))); q.setFromAxisAngle(UP, f.yaw).multiply(G).multiply(turn); };
export const lies = (pos, turn) => (p, q) => { p.copy(pos); q.copy(turn); };
/** A place on somebody's head: x to their left, y from the eyes up, z to the front, and a direction there */
export const headAt = (f, [x, y, z], o) => { const S = f.S, i = S.b.Head, h = i * 3; return f.world(o.set(x - S.H[h], S.eyes.y + y - S.H[h + 1], z - S.H[h + 2]).applyQuaternion(q2.fromArray(f.G, i * 4)).add(w.fromArray(f.H, h))); };
export const headTo = (f, o) => o.applyQuaternion(q2.fromArray(f.G, f.S.b.Head * 4)).applyAxisAngle(UP, f.yaw);
