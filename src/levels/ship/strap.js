import * as THREE from 'three';
import { clamp, damp, smooth, wrapAngle } from '../../core/util.js';
import { GOLD, Glow } from '../beach/glow.js';
import { wait } from './scene.js';
import { DECK } from './plan.js';
import { BENCH, CAT, HER, HERS, HIM, HIS, PINCH, Prop, RACK, TOP, acts, atB, goes, headAt, headTo, inHand, lies, turn } from './pair.js';

// Seventy-five seconds: the second chapter of the love story (love.js). She stands on the ladder at the rack when the engines stop, the strap slips through her hand, and she drifts into the middle of the hold, where there is nothing to push off from.
// He throws her another strap, and it stops short. The cat takes the end of it over to her, he pulls her in, and they turn in front of the net until the weight comes back.
// The first half of it goes on while the player floats about freely, so its lines pass by themselves. From the moment she has the strap it is a scene like all the others. If the strap does not get there in time, he pushes the bags under her, and at the next rest it begins again.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, Y = DECK.hold.y, UP = new V(0, 1, 0), E = new THREE.Euler();
const v = new V(), a = new V(), b = new V(), c = new V(), d1 = new V(), d2 = new V(), q1 = new Q(), q2 = new Q(), at = (x, y, z) => new V(x, Y + y, z);
/** The ladder hangs on the second beam of the rack: where it stands, how far it leans, and how high the step is on which she works */
const LADDER = { x: -1.9, z: 11.12, lean: 0.182, k: 0.955 }, STEP = { y: 1.327, z: 11.361 }, UPON = at(-1.9, STEP.y, STEP.z - 0.23), BAG = at(-2.08, 2.93, 11.57);
/** Where she drifts to, where he holds on, and where the strap comes to a stop */
const AWAY = at(0.3, 3.3, 7.9), POST = at(0.40, 1.95, 11.10), INTO = at(0.45, 2.05, 10.70), GRIP = at(0.03, 3.42, 11.585), COIL = atB(-0.50, TOP + 0.024, 0.50);
/** The outline of their faces, seen from the side: how far above the eyes, and how far in front of them */
const FACE = { him: [[-0.08, 0.048], [-0.04, 0.058], [-0.02, 0.057], [0, 0.042], [0.04, 0.035], [0.06, 0.032], [0.08, 0.046], [0.10, 0.052], [0.12, 0.047]], her: [[-0.08, 0.028], [-0.04, 0.043], [-0.02, 0.041], [0, 0.028], [0.02, 0.033], [0.04, 0.036], [0.06, 0.031], [0.08, 0.024], [0.10, 0.003]] }, NODS = { him: new V(), her: new V() };
/** The bags on the floor in front of the net: place, and turn round x, y, z */
const HEAP = [['sack', [1.98, 0.155, 10.92], [0, 0.04, 0]], ['sackb', [1.93, 0.155, 10.28], [0, -0.07, 0]], ['sack', [1.96, 0.462, 10.02], [0.10, 0.10, 0.02]], ['sackb', [2.86, 0.155, 10.72], [0, 0.22, 0]]];
const NET = 1.95, NETZ = 11.53, ENOUGH = 9, LATE = 6.4, GRACE = 23;

const SAY = {
  gone: 'Dario. I\u2019ve let go.', stay: 'Don\u2019t move!', cant: 'I can\u2019t move. That\u2019s the problem. There\u2019s nothing here to push off from.', long: 'How long have we got?', secs: 'Seventy seconds. And then I\u2019m five meters up, and I weigh something again.',
  short: 'It\u2019s stopped short. I can\u2019t get it any closer.', cat: 'The cat! Can you take her the end of it?', come: 'Come on. A little closer.', got: 'Got it.', fine: 'I\u2019m fine. Give me a minute, and don\u2019t tell anybody.',
  have: 'I\u2019ve got you.', noticed: 'I noticed.', letgo: 'You can let go now. I\u2019m holding on.', want: 'Do you want me to?', count: 'Not long, I think.', stopped: 'Never mind.',
  heart: 'Your heart\u2019s beating really fast.', yours: 'So\u2019s yours.', oil: 'Do I still have oil on my face?', all: 'Yes. The whole time.', why: 'Why didn\u2019t you say anything?', going: 'I was going to. And then I didn\u2019t want to.',
  sensor: 'Hold? The sensor says something heavy just fell over down there. Is everybody all right?', yes: 'Yes!', nobody: 'Nobody needs to know about this.', strap: 'About the strap?', about: 'Yes, Dario. About the strap.',
};

/** A strap in the air. It hangs between two places in soft waves, and the further apart they are, the straighter it is. flat: how much of it lies on the floor */
class Ribbon {
  constructor(scene, color, w = 0.044, long = 5, n = 46) {
    const g = new THREE.BufferGeometry(), I = []; this.n = n; this.w = w; this.long = long; this.t = 0; this.flat = 0; this.a = new V(); this.b = new V(); this.P = Array.from({ length: n + 1 }, () => new V()); for (let i = 0; i < n; i++) I.push(i * 2, i * 2 + 1, i * 2 + 3, i * 2, i * 2 + 3, i * 2 + 2); g.setIndex(I); for (const k of ['position', 'normal']) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...color), roughness: 0.82, envMapIntensity: 0.7, side: THREE.DoubleSide })); this.m.frustumCulled = false; this.m.userData.noWall = true; this.m.visible = false; scene.add(this.m);
  }
  draw(dt) {
    if (!this.m.visible) return; const { n, P, w, flat, long } = this, t = (this.t += dt), l = Math.max(0.01, d1.copy(this.b).sub(this.a).length()), amp = Math.min(0.36, Math.sqrt(Math.max(0, long * long - l * l)) * 0.15) * Math.min(1, l * 1.6), side = d2.set(d1.z, 0, -d1.x); if (side.lengthSq() < 0.004 * l * l) side.set(1, 0, 0.3); side.normalize(); const up = c.crossVectors(d1, side).normalize();
    for (let i = 0; i <= n; i++) { const u = i / n, e = Math.sin(PI * u) ** 1.25 * amp, p = P[i].copy(this.a).addScaledVector(d1, u).addScaledVector(side, e * 0.8 * Math.sin(u * 8.2 + 0.6 + t * 0.35)).addScaledVector(up, e * Math.sin(u * 11.5 - t * 0.5 + 2)); if (flat) p.y += (Y + 0.008 + 0.012 * Math.abs(Math.sin(u * 23)) - p.y) * flat; }
    const p = this.m.geometry.attributes.position.array, q = this.m.geometry.attributes.normal.array; for (let i = 0; i <= n; i++) { a.copy(P[Math.min(n, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); b.crossVectors(a, UP); if (b.lengthSq() < 0.02) b.copy(side); b.normalize().applyAxisAngle(a, Math.sin(i / n * 9 + t * 0.3) * 0.7 * (1 - flat) * Math.min(1, amp * 6)); v.crossVectors(b, a); for (const [k, s] of [[0, -0.5], [1, 0.5]]) { const j = (i * 2 + k) * 3; p[j] = P[i].x + b.x * w * s; p[j + 1] = P[i].y + b.y * w * s; p[j + 2] = P[i].z + b.z * w * s; q[j] = v.x; q[j + 1] = v.y; q[j + 2] = v.z; } }
    this.m.geometry.attributes.position.needsUpdate = this.m.geometry.attributes.normal.needsUpdate = true;
  }
  /** Which way it runs where it ends */
  end(o) { return o.copy(this.P[this.n]).sub(this.P[this.n - 2]).normalize(); }
}

/** A body in the air. It goes softly to where it is meant to be, faster the bigger `w` is: x, y, z of its soles, which way it looks, and how far it leans to the front and to the side */
export class Air {
  constructor(s) { this.s = s; this.x = [0, 0, 0, 0, 0, 0]; this.v = [0, 0, 0, 0, 0, 0]; this.to = [...this.x]; this.w = 2; }
  /** From where somebody is just now */
  start(lean = 0) { const f = this.s.f; this.x = [f.pos.x, f.pos.y, f.pos.z, f.yaw, lean, 0]; this.v.fill(0); this.to = [...this.x]; return this; }
  go(p, { yaw, lean = 0, side = 0, w = this.w } = {}) { const T = this.to; if (p) { T[0] = p.x; T[1] = p.y; T[2] = p.z; } if (yaw != null) T[3] = this.x[3] + wrapAngle(yaw - this.x[3]); T[4] = lean; T[5] = side; this.w = w; return this; }
  step(dt) { const { x, v, to, w } = this; for (let i = 0; i < 6; i++) { const k = i > 2 ? Math.max(w, 1.6) : w; v[i] += (k * k * (to[i] - x[i]) - 2 * k * v[i]) * dt; x[i] += v[i] * dt; } }
  get off() { return Math.hypot(this.to[0] - this.x[0], this.to[1] - this.x[1], this.to[2] - this.x[2]); }
}

/** A place on a body as it stands upright, in its own frame, wherever that body is turned to in the air, and a direction there */
const body = (f, x, y, z, o) => o.set(x, y - f.S.hip, z).applyQuaternion(f.tip).setY(o.y + f.S.hip), along = (f, x, y, z, o) => o.set(x, y, z).applyQuaternion(f.tip);
/** A place at one of the joints of somebody: x to their left, y from the floor up, z to the front, all as if they stood upright. In the room */
export const partAt = (f, n, x, y, z, o) => { const S = f.S, i = S.b[n], h = i * 3; return f.world(o.set(x - S.H[h], y - S.H[h + 1], z - S.H[h + 2]).applyQuaternion(q2.fromArray(f.G, i * 4)).add(d2.fromArray(f.H, h))); };
export const partTo = (f, n, x, y, z, o) => o.set(x, y, z).applyQuaternion(q2.fromArray(f.G, f.S.b[n] * 4)).applyAxisAngle(UP, f.yaw);
/** A hand that is somewhere in the room: the wrist, along the fingers, and the back of the hand */
export const puts = (s, e, dt, P, z, y, curl, r) => { const f = s.f; goes(s, e, dt, f.local(P, a), z.applyAxisAngle(UP, -f.yaw).toArray(), y.applyAxisAngle(UP, -f.yaw).toArray(), curl, r); };
/** An arm that goes along with the body */
const arm = (e, x, y, z, Z, U, curl = [0.3, 0.3, 0.3], r = 4) => (s, f, dt) => goes(s, e, dt, body(f, x, y, z, a), along(f, ...Z, b).toArray(), along(f, ...U, c).toArray(), curl, r);
/** Arms that hang in the air */
const LOOSE = { L: (s, f, dt) => { const t = s.t * 0.7 + s.ph; arm('L', 0.40, 1.10 + 0.05 * Math.sin(t), 0.20 + 0.04 * Math.sin(t * 0.8), [0.35, 0.10, 0.9], [0.3, 0.95, 0], [0.3, 0.25, 0.35], 2.5)(s, f, dt); }, R: (s, f, dt) => { const t = s.t * 0.62 + s.ph; arm('R', -0.41, 1.14 + 0.05 * Math.sin(t + 2), 0.17 + 0.04 * Math.sin(t * 0.9), [-0.35, 0.15, 0.9], [-0.3, 0.95, 0], [0.3, 0.25, 0.35], 2.5)(s, f, dt); } };
export const SIDES = { L: arm('L', 0.24, 0.90, 0.06, [-0.05, -0.95, 0.25], [0.95, 0, 0.2], [0.35, 0.3, 0.25], 3.5), R: arm('R', -0.24, 0.90, 0.06, [0.05, -0.95, 0.25], [-0.95, 0, 0.2], [0.35, 0.3, 0.25], 3.5) };
const KL = new V(), KR = new V(), EL = new V(), ER = new V();

/** Somebody floats, is held, or lies on the bags. s.air says where. s.does: L, R: what a hand does; eye, twist, bow, glad, doze: as in figure.js; soles: two places on the floor, for feet that stand; kick: how far the legs move */
export function flies(s, dt, n, f) {
  const A = s.does, B = s.air; if (!A || !B) { s.role = s.before || null; return; } if (A.pair) A.pair(); else B.step(dt); const x = B.x, t = s.t * 0.6 + s.ph, k = (s.loose = damp(s.loose ?? 0, A.soles ? 0 : 1, 3, dt)); f.pos.set(x[0], x[1], x[2]); f.yaw = x[3]; f.free = 1; f.tip.setFromEuler(E.set(x[4] + Math.sin(t) * 0.03 * k * (A.still ? 0.3 : 1), 0, x[5] + Math.sin(t * 0.83 + 2) * 0.04 * k * (A.still ? 0.3 : 1), 'YXZ'));
  f.rise = 0; f.sit = f.back = null; f.play('rest'); f.bow = A.bow || 0; f.twist = A.twist || 0; f.tilt = A.tilt || 0; s.way = 0; s.floor = f.pos.y; s.wall.t0 = s.wall.t1 = f.pos.y + f.S.tall; s.level.physics.move(s.wall, f.pos.x, f.pos.z); for (const e of ['L', 'R']) { const h = A[e] || LOOSE[e], i = e === 'L' ? 1 : -1, W = (s.wing ||= { L: 0, R: 0 }); h(s, f, dt); W[e] = damp(W[e], h.out || 0, 3, dt); if (W[e] > 0.01) s['A' + e].pole = (i > 0 ? EL : ER).set(0.62 * i, -1, -0.45).lerp(d1.set(1.1 * i, -0.22, -0.25), W[e]).applyQuaternion(f.tip); } // out: the elbow is up and out, with room for an arm below it
  // The legs hang behind a little, or the feet stand somewhere
  const g = (s.stood = damp(s.stood || 0, A.soles ? 1 : 0, A.soles ? 4 : 2.5, dt)), kick = A.kick || 0; for (const e of ['L', 'R']) { const i = e === 'L' ? 1 : -1, F = (s['F' + e] ||= { at: new V(), z: new V(), y: new V() }), w = Math.sin(s.t * 3.1 + (i > 0 ? 0 : PI)) * kick; body(f, 0.095 * i, 0.20 + (i < 0 ? 0.07 : 0) + 0.02 * Math.sin(t * 1.3 + i), -0.13 - (i < 0 ? 0.08 : 0) + w * 0.2 - (A.trail || 0), a); along(f, 0, -0.55 - (A.trail || 0), 0.85, b); along(f, 0, 0.85, 0.55, c); if (g > 0.002 && s.at_) { f.local(s.at_[i > 0 ? 0 : 1], d1); a.lerp(d1, g); b.lerp(d1.set(0, A.toe || 0, 1), g); c.lerp(d1.set(0, 1, 0), g); } F.at.copy(a); F.z.copy(b); F.y.copy(c); F.pole = along(f, 0.12 * i, 0.35, 1, i > 0 ? KL : KR); f.legs[e] = F; } if (A.soles) { if (!s.at_ || g < 0.05) s.at_ = A.soles.map((p) => p.clone()); else s.at_.forEach((p, j) => { const q = A.soles[j], h = Math.hypot(p.x - q.x, p.z - q.z), m = 1 - Math.exp(-7 * dt); p.x += (q.x - p.x) * m; p.z += (q.z - p.z) * m; p.y += (q.y + Math.min(0.07, h * 0.35) - p.y) * m; }); }
  f.look = A.eye !== undefined ? A.eye : f.look; if (A.glad != null) f.glad = A.glad; f.doze = damp(f.doze || 0, A.doze || 0, 5, dt); f.gape = Math.max(f.gape || 0, A.gape || 0);
}
/** Two of them as one: where their hips are, how they are turned (she looks that way, and he looks at her), how far they tip over, how close they are, how much higher and how much further to the side she is. This is where `who` goes, she or he */
export function pairs(P, who, her, dt) {
  const [x, y, z, turn_, tip, gap, up, side] = P.x, s = Math.sin(turn_), k = Math.cos(turn_), S = Math.sin(tip), K = Math.cos(tip), i = who === her ? 1 : -1, g = (gap / 2) * i, u = i > 0 ? up : 0, l = i > 0 ? side : 0, X = who.air.x, to = [x - s * K * g + s * S * u + k * l, y + S * g + K * u - who.f.S.hip, z - k * K * g + k * S * u - s * l, i > 0 ? turn_ : turn_ + PI, tip * i, 0]; to[3] = X[3] + wrapAngle(to[3] - X[3]); const e = P.k >= 1 ? 1 : 1 - Math.exp(-dt * (2 + 14 * P.k * P.k)); for (let j = 0; j < 6; j++) { X[j] += (to[j] - X[j]) * e; who.air.v[j] = 0; }
}
/** They go softly to where P.to says, the faster the bigger P.w is */
export function springs(P, dt) { P.k = Math.min(1, P.k + dt / 0.9); P.x.forEach((x, i) => { const w = P.ws?.[i] ?? P.w; P.v[i] += (w * w * (P.to[i] - x) - 2 * w * P.v[i]) * dt; P.x[i] += P.v[i] * dt; }); }

/** At work on the ladder: one hand on the rail, the other one at the strap of a bag in the top row. While the engines rest without anybody drifting away, she holds on with both */
function climbs(s, dt, n, f) {
  const T = s.two; f.pos.copy(UPON); s.floor = f.pos.y; f.yaw = 0; f.free = 0; f.rise = 0.05 * n; f.play('rest'); f.bow = 0.14; s.wall.t0 = s.wall.t1 = f.pos.y + f.S.tall; for (const [e, i] of [['L', 1], ['R', -1]]) { s.foot(e, 0.09 * i, 0.105, 0.17, 0); } const t = s.t * 0.5, tug = Math.max(0, Math.sin(t)) ** 6;
  s.hand('L', a.set(0.205, 1.20, 0.345), [-0.30, 0.42, 0.86], [0.80, 0.45, 0.10], [0.75, 0.7, 0]); if (n > 0.3) s.hand('R', a.set(-0.205, 1.20, 0.345), [0.30, 0.42, 0.86], [-0.80, 0.45, 0.10], [0.75, 0.7, 0]); else s.hand('R', a.set(-0.155, 1.475 - 0.05 * tug, 0.325 - 0.05 * tug), [-0.05, 0.52, 0.85], [-0.75, 0.55, -0.35], [0.8, 0.7, 0]);
  if (!f.look) f.look = f.world(b.set(-0.16 + 0.25 * Math.sin(s.t * 0.23), 1.62, 0.62)).clone(); T.hangs(s, f);
}

export class Strap {
  constructor(love) {
    const L = (this.level = love.level), S = L.scene, P = L.picture; this.love = love; this.game = L.game; [this.him, this.her] = love.cast; this.her.two = this; this.stage = null; this.ready = false; this.age = 0; this.glow = new Glow(S, GOLD, { r: 0.30, k: 0.8 }); const piece = (n) => { const m = P.piece(n, 'hold'); m.matrixAutoUpdate = true; m.visible = false; S.add(m); return m; };
    this.ladder = piece('ladder'); this.ladder.position.set(LADDER.x, Y, LADDER.z); this.ladder.rotation.x = LADDER.lean; this.ladder.scale.y = LADDER.k; this.bags = HEAP.map(([n, p, r]) => { const m = piece(n); m.home = at(...p); m.turn = turn(...r); m.position.copy(m.home); m.quaternion.copy(m.turn); return m; }); this.coil = new Prop(L, piece('sling')); this.clip = new Prop(L, piece('clip'));
    this.band = new Ribbon(S, [0.74, 0.185, 0.03]); this.loop = new Ribbon(S, [0.72, 0.69, 0.60], 0.036, 0.62, 16); const box = (o) => { const k = L.physics.addBox({ tag: 'nocam', ...o }); k.foot = 'soft'; k.on = false; return k; }; this.walls = [box({ x: LADDER.x, z: 11.34, hx: 0.24, hz: 0.24, bottom: Y, top: Y + 2.4 }), box({ x: 1.96, z: 10.60, hx: 0.48, hz: 0.62, bottom: Y, top: Y + 0.31 }), box({ x: 1.95, z: 10.03, hx: 0.46, hz: 0.30, bottom: Y, top: Y + 0.62 }), box({ x: 2.86, z: 10.72, hx: 0.46, hz: 0.33, yaw: 0.22, bottom: Y, top: Y + 0.31 })]; this.ball = new THREE.Sphere(new V(), 1.9);
    this.pair = { x: [0, 0, 0, 0, 0, 0, 0, 0], v: new Array(8).fill(0), to: [0, 0, 0, 0, 0, 0, 0, 0], w: 1.4, k: 0 }; this.tail = { value: new THREE.Vector2() }; floats(this.her.f.S, this.tail); strings(this.her.f, this.tail); const N = (this.both = { ...love.tomek, who: 'rack', get name() { return `${love.noor === 'Noor' ? 'Noor' : 'She'} and ${love.dario === 'Dario' ? 'Dario' : 'he'}`; }, P: { voice: 165 } }); N.eyes = HER; N.f = this.her.f;
  }
  get D() { return this.level.drift; }
  get on() { return !!this.stage; }
  /** Has she the end of the strap in her mouth? */
  get has() { return this.clip.mouth; }
  /** Nobody looks there, or she is in another room */
  #unseen() { const C = this.level.crew; if (this.her.near > 40) return true; for (const p of [[-1.9, 1.9, 11], [1.05, 1, 10.9], [2.2, 0.5, 10.5]]) { this.ball.center.set(p[0], Y + p[1], p[2]); if (C.fr.intersectsSphere(this.ball)) return false; } return true; }
  #things(on) { this.ladder.visible = on; for (const m of this.bags) { m.visible = on; m.position.copy(m.home); m.quaternion.copy(m.turn); m.scale.setScalar(1); } this.walls.forEach((k) => { k.on = on; }); }
  /** She goes up the ladder, and he puts a strap on his bench. Only while nobody looks */
  #ups() { const { her } = this; this.ready = true; this.#things(true); her.before = her.role || null; her.role = climbs; her.f.done = false; her.spin = her.turns = 0; this.love.wears(); this.#fresh(); this.coil.to(lies(COIL, turn(0, 0.7, 0)), 0); this.loop.m.visible = true; this.loop.long = 0.62; this.loop.flat = 0; this.level.physics.move(her.wall, UPON.x, UPON.z); if (her.board) this.list = her.board; }
  #fresh() { this.fly = this.far = this.near_ = this.slow = null; this.busy = this.wait = this.squash = this.taut = this.lag = this.fetch = this.fall = 0; this.lean = this.held = this.free = this.push = this.let = this.set = this.swished = this.coming = this.pair.on = this.band.sink = false; this.band.flat = 0; this.band.long = 0.3; }
  /** Everything as it was before, and nobody on the ladder */
  #downs() { const { her } = this; if (her.role === climbs) { this.#stands(her); her.role = her.before || null; her.before = null; } this.#lists(); this.ready = false; this.#things(false); this.loop.m.visible = this.band.m.visible = false; if (this.clip.mouth) this.clip.to(null, 0); this.coil.m.visible = this.clip.m.visible = false; }
  /** On the floor again where she works */
  #stands(s) { const f = s.f, h = s.home; f.pos.copy(h.pos); f.yaw = h.yaw; s.floor = Y; s.wall.t0 = s.wall.t1 = Y + f.S.tall - 0.05; s.level.physics.move(s.wall, f.pos.x, f.pos.z); s.feet(false); s.FL = s.FR = null; f.twist = f.bow = f.doze = 0; f.done = false; }
  /** Her list hangs on the ladder while she needs both hands */
  hangs(s, f) { const B = s.board || this.list; if (!B || this.stage) return; if (B.parent !== f.group) f.group.add(B); B.position.set(0.275, 1.02, 0.36); B.rotation.set(0.12, 0.5, 0.05); this.list = B; }
  #lists() { const { her, list } = this; her.unlist = false; if (!list) return; this.list = null; if (list.parent !== her.f.group) her.f.group.add(list); }

  // ---- when
  /** The second chapter is the next one, and there is nothing more important */
  get #may() { const V_ = this.love, L = this.level; return V_.n === 5 && !V_.on && !V_.alone && V_.open_ && !L.asking && !(L.lint?.n > 0 && L.lint.n < 7) && !L.farewell.on; }
  /** Does she carry something already? */
  get #full() { const L = this.level; return !!this.love.cat.model.held || L.dinner.has || !!L.lint?.has || this.love.has; }
  /** The level has just begun: whoever loads the game here finds everything ready */
  start() { this.age = 20; this.early = 0.6; }
  update(dt) {
    const { level: L, love, him, her, D } = this, p = love.cat, play = this.game.state === 'play'; this.glow.at(this.clip.m.position, this.stage === 'hangs' && !this.has, dt); if (L.farewell.on && !this.stage && (this.fetch || this.tool)) this.#stops(); if (this.stage) return this.#plays(dt, p, play);
    if (love.n !== 5) { if (this.ready && this.#unseen()) this.#downs(); else if (love.n > 5 && this.tidy && this.#unseen()) { this.tidy = false; this.#things(false); this.band.m.visible = this.clip.m.visible = this.coil.m.visible = false; love.oil.value = 0; /* she has washed her face */ } return; }
    if (!this.#may) { this.age = 0; if (this.ready && (L.farewell.on || this.#unseen())) this.#downs(); return; } this.age += dt; this.early -= dt; if (D.phase !== 'way') { if (this.ready && D.phase === 'drift' && D.t < 1 && p.host === D.paddler && !this.#full && her.near < 13 && p.pos.z > 1.2 && play) this.#begins(); return; }
    if (this.tidy) { if (this.#unseen()) { this.tidy = false; this.#things(false); this.band.m.visible = this.clip.m.visible = this.coil.m.visible = false; } return; } if (!this.ready && this.age > 20 && her.role !== acts && !(her.turns > 0) && her.word <= 0 && him.role !== acts && (this.early > 0 || this.#unseen())) this.#ups();
  }
  #plays(dt, p, play) {
    const { level: L, love, him, her, D } = this; if (love.on || her.near < 15) { this.game.audio.hark(0); L.crew.quiet = Math.max(L.crew.quiet, 9); } her.owes = him.owes = 0; if (love.soul === this.both) her.word = him.word = love.on ? love.tell.word : 0; if (L.farewell.on) return this.#stops(); if (!play) return;
    // The engines wait until the two of them are ready
    if (this.held && D.phase === 'drift') D.t = Math.min(D.t, D.t + D.left - ENOUGH); this.#helps(dt); this.#moves(dt); if (love.on) this.#beside(p, dt); if (this.run && (!this.step || this.step(dt))) { const k = this.run.next(); if (k.done) { this.run = this.step = null; } else this.step = k.value; }
    const S = this.stage; if (S === 'hangs' || S === 'throws' || S === 'talks') { if (S === 'hangs') { this.#mouth(p); /* she may have handed it over in this very moment */ if (this.has || this.stage !== 'hangs') this.game.hud.timer(null); else this.game.hud.timer(clamp(D.left / 70), Math.ceil(D.left), 'Until the engines come back on'); if (this.has) { this.slow ||= Math.max(0.3, D.left - LATE) / (Math.max(0.3, D.left - LATE) + GRACE); D.t -= dt * (1 - this.slow); /* once she has the strap in her mouth the rest of the time lasts longer, evenly, so that nobody has to hurry. The clock is gone by then, or one would see it */ } } if (D.phase === 'back' || (D.phase === 'drift' && D.left < LATE)) { this.game.hud.timer(null); this.run = this.#falls(); this.step = null; } }
  }

  // ---- 1. She has let go
  #begins() { const { him, her, love } = this; this.stage = 'talks'; this.ready = false; if (this.list) { this.level.scene.attach(this.list); her.unlist = true; } this.level.log.follow('ship:love'); this.run = this.#slips(); this.step = null; this.busy = 0; her.gaze = him.gaze = 0; him.turns = 0; love.pause = 20; }
  #casts(s, how) { s.air ||= new Air(s); if (s.role !== flies) { if (s.role !== climbs) s.before = s.role || null; s.role = flies; s.air.start(); s.loose = 0; s.stood = 1; s.at_ = [f_(s.f, 0.10), f_(s.f, -0.10)]; s.does = {}; } return Object.assign(s.does, how); }
  *#says(s, text, cue) { cue?.(); const t = Math.max(s.say(text) + 0.35, 0.7 + text.length * 0.05); yield wait(t); }
  *#slips() {
    const { him, her, D, love } = this, A = this.#casts(her, { eye: BAG.clone(), R: (s, f, dt) => goes(s, 'R', dt, a.set(-0.155, 1.475, 0.325), [-0.05, 0.52, 0.85], [-0.75, 0.55, -0.35], [0.8 - 0.55 * smooth(0.4, 1.0, D.t), 0.5, 0.2], 6), L: arm('L', 0.205, 1.20, 0.345, [-0.30, 0.42, 0.86], [0.80, 0.45, 0.10], [0.3, 0.3, 0.2], 6) }); her.at_ = [at(UPON.x + 0.09, STEP.y + 0.105, STEP.z - 0.06), at(UPON.x - 0.09, STEP.y + 0.105, STEP.z - 0.06)];
    yield wait(0.8); this.loop.long = 0.9; her.air.go(AWAY, { yaw: 0, lean: 0.10, w: 0.36 }); A.gape = 0.12; this.level.sound.tap(); yield wait(0.5); this.let = true; A.R = (s, f, dt) => goes(s, 'R', dt, body(f, -0.13, 1.45, 0.50, a), [0.05, 0.35, 0.93], [-0.4, 0.85, -0.3], [0.12, 0.2, 0.45], 5); A.L = (s, f, dt) => goes(s, 'L', dt, body(f, 0.20, 1.36, 0.47, a), [-0.05, 0.30, 0.95], [0.4, 0.9, -0.2], [0.12, 0.2, 0.45], 4); yield wait(1.3); A.gape = 0;
    A.eye = HIM; A.L = null; A.twist = -0.15; this.game.note('met_bench'); this.game.note('met_rack'); yield* this.#says(her, SAY.gone, () => { this.#casts(him, { eye: HER }); him.air.go(null, { yaw: Math.atan2(-1.9 - BENCH.x, 10.2 - BENCH.z), w: 2.4 }); }); yield wait(0.2); yield* this.#says(him, SAY.stay, () => { him.does.L = arm('L', 0.10, 1.32, 0.46, [0, 0.75, 0.65], [0, -0.65, 0.75], [0.05, 0.2, 0.5], 8); him.does.gape = 0.08; }); him.does.gape = 0; this.busy = 1;
    A.kick = 1; A.R = null; A.L = null; yield* this.#says(her, SAY.cant); A.kick = 0.15; yield* this.#says(him, SAY.long); D.more += 70 - D.left; yield* this.#says(her, SAY.secs, () => { A.eye = at(0.2, 0, 8.2); this.level.later(2.4, () => { if (this.stage) A.eye = HIM; }); });
    // The strap flies over, and stops an arm's length in front of her fingers
    yield () => this.busy > 3; this.stage = 'throws'; this.fly = 0; A.L = arm('L', 0.21, 1.22, 0.38, [-0.10, 0.30, 0.95], [0.35, 0.92, -0.2], [0.18, 0.2, 0.45], 3); A.R = arm('R', -0.10, 1.41, 0.50, [-0.02, 0.28, 0.95], [-0.2, 0.95, -0.2], [0.10, 0.2, 0.45], 3); yield () => this.fly > 2.2; A.gape = 0; this.stage = 'hangs'; yield* this.#says(him, SAY.short); if (!this.has) yield* this.#says(him, SAY.cat, () => { him.does.eye = CAT; }); him.does.eye = HER; if (this.has) return; yield wait(6); him.does.eye = CAT; yield wait(3); him.does.eye = HER;
  }
  /** What he does meanwhile: 1 he takes the strap from his bench, 2 he pushes off, 3 he has hooked his arm into the rack, 4 it is time to throw */
  #helps(dt) {
    const { him, her, coil, clip, band } = this, f = him.f, A = him.does, k = this.busy; if (k === 1) {
      this.busy = 1.1; const h = f.held.R; if (h) { this.tool = { mesh: h.mesh, at: h.at, turn: h.turn }; f.drop('R'); this.level.scene.add(h.mesh); h.mesh.position.copy(atB(-0.24, TOP + 0.16, 0.50)); h.mesh.rotation.set(0.3, BENCH.yaw + 1.9, 0.2); } A.eye = COIL; A.R = (s, f, dt) => { puts(s, 'R', dt, b.copy(COIL).add(d1.set(0, 0.075, 0)).addScaledVector(d2.set(Math.sin(f.yaw), 0, Math.cos(f.yaw)), -0.11), new V(Math.sin(f.yaw), -0.45, Math.cos(f.yaw)), new V(0, 1, 0.2), [0.5, 0.5, 0.2], 7); }; him.air.go(atB(0, 0, 0.06), { yaw: BENCH.yaw - 0.35, lean: 0.22, w: 3 });
    } else if (k === 1.1) { this.wait = (this.wait || 0) + dt; if ((him.toR?.off ?? 9) < 0.06 || this.wait > 1.4) { this.wait = 0; this.busy = 2; coil.to(inHand(him, 'R', new V(0.012, -0.075, 0.095), turn(0, 0.4, PI / 2)), 0.2); } }
    else if (k === 2) { this.busy = 2.1; A.eye = HER; A.trail = 0.22; A.R = arm('R', -0.24, 1.02, 0.24, [0.1, -0.2, 0.97], [-0.8, 0.5, 0], [0.7, 0.6, 0], 4); A.L = arm('L', 0.18, 1.62, 0.44, [0, 0.65, 0.75], [0.2, 0.7, -0.65], [0.2, 0.3, 0.3], 4); him.air.go(at(-1.0, 1.35, 10.35), { yaw: PI / 2 + 0.1, lean: 0.55, w: 1.15 }); this.game.audio.jump(); }
    else if (k === 2.1) { if (f.pos.x > -1.75) { this.busy = 2.2; him.air.go(POST, { yaw: PI, lean: -0.04, w: 1.25 }); A.trail = 0; } }
    else if (k === 2.2 && him.air.off < 0.75) { this.busy = 3; A.L = (s, f, dt) => { a.set(0.62, 0.35, 0.70).normalize(); puts(s, 'L', dt, b.copy(GRIP).addScaledVector(a, -0.12).add(d1.set(0.02, 0, -0.035)), new V(-0.55, 0.15, 0.82), new V(-0.72, 0.25, -0.64), [0.8, 0.7, 0], 6); }; }
    else if (k === 3 && him.air.off < 0.10 && this.fly == null) this.busy = 4; if (this.stage === 'throws') {
      const t = (this.fly += dt); band.m.visible = true; clip.m.visible = true; coil.m.visible = t < 0.95; const palm = v.copy(PINCH.R); inHand(him, 'R', palm, turn(0, 0, 0))(band.a, q1); A.R = t < 0.65 ? arm('R', -0.36, 1.50, -0.16, [-0.25, 0.75, -0.6], [-0.3, -0.6, -0.75], [0.6, 0.6, 0], 7) : arm('R', -0.14, 1.52, 0.53, [0.02, 0.12, 0.99], [-0.1, 0.99, -0.1], [0.55, 0.6, 0.05], 10); A.twist = t < 0.65 ? -0.35 : 0.18; const u = smooth(0.85, 2.1, t); u > 0 && !this.swished && (this.swished = true, this.game.audio.hiss({ f0: 900, f1: 2400, t: 0.5, g: 0.05, q: 0.8 }));
      this.#stop(c); const s = 1 - (1 - u) ** 2.2; d1.copy(band.a).lerp(c, s); d1.y += 0.25 * Math.sin(PI * s); this.far = d1.clone(); band.long = Math.max(0.3, 1.25 * band.a.distanceTo(d1)); if (!this.set) { this.set = true; clip.to((p, q) => { p.copy(this.far); this.#ends(q); }, 0); }
    } else if (this.stage === 'hangs') { if (!this.has) { this.#stop(c); this.far.lerp(c, 1 - Math.exp(-1.2 * dt)); this.far.y += Math.sin(this.level.time * 0.9) * 0.0006; } band.long = damp(band.long, 1.09 * band.a.distanceTo(band.b), 3, dt); }
  }
  /** Where the strap comes to a stop: on the way from him to her, an arm's length before her hands */
  #stop(o) { const h = this.her.f.world(o.set(0, 1.42, 0.60)); d2.set(POST.x, Y + 3.4, 10.6).sub(h).normalize(); return o.addScaledVector(d2, 0.85); }
  #ends(q) { this.band.end(d1); return q.setFromUnitVectors(d2.set(0, 0, 1), d1); }

  // ---- 2. The cat has the end of it
  target(p) {
    if (this.stage !== 'hangs' || p.host !== this.D.paddler || this.D.phase !== 'drift') return null; const m = this.D.paddler.mouth(b), has = this.has, G = has ? this.#hand(a) : a.copy(this.clip.m.position), d = m.distanceTo(G); return d < (has ? 2.6 : 2.3) ? { pos: G.clone(), label: has ? 'Give Noor the strap' : 'Take the end of the strap', range: 3, weight: -6, act: () => { if (d < 0.34) this.#near(p, d); else p.host.goal = { at: has ? this.#hand(new V()) : this.clip.m.position, t: 5, near: 0, on: () => this.stage === 'hangs' && this.has === has }; } } : null;
  }
  #hand(o) { return this.her.f.world(o.set(-0.02, 1.44, 0.66)); }
  #near(p) { if (!this.has) { this.clip.bite(new V(0.0, -0.014, 0.125), turn(0, PI / 2 + 0.35, 0), 0.18); this.level.sound.tap(); this.coming = false; } else this.#gives(p); }
  /** What comes near her mouth she takes, and what comes near the hand of the woman the woman takes */
  #mouth(p) {
    const U = this.D.paddler; if (p.host !== U) return; const m = U.mouth(b); if (!this.has) { if (U.goal && m.distanceTo(this.clip.m.position) < 0.20) { U.goal = null; this.#near(p); } return; } const { her, him } = this, l = U.c.distanceTo(this.band.a); if (l > 6.8) { d1.copy(this.band.a).sub(U.c).normalize(); U.v.addScaledVector(d1, Math.max(0, 0.4 - U.v.dot(d1))); }
    const d = m.distanceTo(this.#hand(a)); her.does.eye = him.does.eye = CAT; if (d < 2.4 && !this.coming) { this.coming = true; if (her.word <= 0 && him.word <= 0) { this.run = null; this.step = null; her.say(SAY.come); her.does.glad = 0.3; } else this.coming = him.word > 0; } if (d < 0.30) this.#gives(p);
  }
  #gives(p) { const { her, love } = this; this.game.hud.timer(null); this.run = this.step = null; this.stage = 'pulls'; this.held = true; this.clip.to(inHand(her, 'R', new V(0.010, -0.045, 0.088), turn(0.2, PI, 0)), 0.2); her.say(SAY.got); love.exit = 'Leave'; love.hosts(p, this.#tale(p)); }

  // ---- 3. He pulls her in
  #pairs(who) { pairs(this.pair, who, this.her, this.dt); }
  #moves(dt) { const P = this.pair; this.dt = dt; if (!P.on) return; if (this.lean) { this.#touch(); P.to[5] = clamp(P.x[5] - this.apart, 0.28, 0.56); P.to[7] = clamp(P.x[7] + this.beside, -0.08, 0.08); } springs(P, dt); }
  #pose(o, w) { const T = this.pair.to; ['x', 'y', 'z', 'turn', 'tip', 'gap', 'up', 'side'].forEach((k, i) => { if (o[k] != null) T[i] = o[k]; }); if (w) this.pair.w = w; }
  /** How far apart their faces are: her forehead, nose and chin against his, at the same height */
  #touch() {
    const { him, her } = this, n = d1.set(Math.sin(him.f.yaw), 0, Math.cos(him.f.yaw)), M = FACE.him.map((p) => { headAt(him.f, [0, p[0], p[1]], a); return [a.y, a.dot(n)]; }); this.apart = 9; for (const p of FACE.her) { headAt(her.f, [0, p[0], p[1]], a); const h = a.y, l = a.dot(n); for (let i = 1; i < M.length; i++) { const [y0, z0] = M[i - 1], [y1, z1] = M[i]; if ((h - y0) * (h - y1) <= 0) this.apart = Math.min(this.apart, l - z0 - (z1 - z0) * (h - y0) / ((y1 - y0) || 1)); } } this.beside = (HER.x - HIM.x) * n.z - (HER.z - HIM.z) * n.x; NODS.him.copy(HIM).addScaledVector(n, 1).y -= 0.42; NODS.her.copy(HER).addScaledVector(n, -1).y -= 0.42;
  }
  /** Where the cat floats meanwhile, and where she comes down */
  #beside(p, dt) { const D = this.D, love = this.love, S = this.stage, q = this.sits; if (q) { p.pos.x = damp(p.pos.x, q.x, 1.3, dt); p.pos.z = damp(p.pos.z, q.z, 1.3, dt); } if (D.phase === 'drift') { love.posed = 'float'; p.model.paddle = 0.15; love.base = damp(love.base ?? p.pos.y, this.high + 0.05 * Math.sin(this.level.time * 0.7), 1.3, dt); } else { this.fall = (this.fall || 0) + dt; p.model.paddle = 0; const y = love.base ?? Y; love.base = Math.max(Y, y - Math.min(2.6, 0.4 + this.fall * 1.5) * dt); love.posed = love.base > Y + 0.02 ? 'float' : null; } const m = this.pair.on ? this.pair.x : this.her.air.x; love.toward = Math.atan2(m[0] - p.pos.x, m[2] - p.pos.z); if (this.film) this.film(love.shot); }
  *#tale(p) {
    const { him, her, love, pair: P, D } = this, A = him.does, B = her.does; this.sits = at(1.05, 0, 9.55); this.high = Y + 2.2; love.eyes = null; love.sits = true; love.picks = true; this.fall = 0;
    this.film = (S) => { S.look.set((him.f.pos.x + her.f.pos.x) / 2, Math.max(him.f.pos.y, her.f.pos.y) + 1.05, (him.f.pos.z + her.f.pos.z) / 2); }; love.look({ yaw: PI / 2 + 0.75, pitch: -0.02, dist: 4.6 });
    // One pull, and she comes in faster than either of them expected
    B.kick = 0; B.eye = HIM; A.eye = HER; B.L = (s, f, dt) => goes(s, 'L', dt, body(f, 0.03, 1.36, 0.42, a), [-0.25, 0.1, 0.96], [0.5, 0.85, 0], [0.7, 0.6, 0], 6); B.R = arm('R', -0.03, 1.42, 0.45, [0.05, 0.1, 0.99], [-0.3, 0.95, 0], [0.75, 0.6, 0], 6); yield wait(0.55); A.R = arm('R', -0.27, 1.22, 0.06, [0.1, 0.35, 0.93], [-0.85, 0.35, 0.2], [0.75, 0.6, 0], 7); A.twist = -0.3; this.taut = 1; yield wait(0.12); this.game.audio.hiss({ f0: 500, f1: 1200, t: 0.35, g: 0.04, q: 0.7 });
    her.air.go(INTO, { yaw: 0, lean: 0.30, w: 1.55 }); for (let i = 0; i < 3; i++) her.air.v[i] += 0.8 * (her.air.to[i] - her.air.x[i]); B.trail = 0.18; yield wait(0.9); A.R = arm('R', -0.20, 1.34, 0.48, [0.1, 0.1, 0.98], [-0.5, 0.8, 0], [0.12, 0.2, 0.4], 6); A.twist = 0; this.taut = 0; yield () => her.air.x[2] > POST.z - 0.95;
    // He has her
    this.#joins(); yield wait(0.45); this.game.audio.land(0.35); yield wait(0.35); A.L = LOOSE.L; this.#pose({ x: NET, z: 11.13, y: Y + 2.60, turn: PI }, 1.05); love.look({ yaw: PI / 2 + 0.42, pitch: 0.0, dist: 2.7 }); yield () => P.x[3] > 0.9; A.L = this.#round('L'); B.R = this.#chest('R'); yield () => P.x[3] > 1.9; A.R = this.#net('R', at(NET - 0.40, 3.32, NETZ)); B.L = this.#net('L', at(NET - 0.36, 2.86, NETZ)); this.#pose({ z: 11.17 }); yield () => P.x[3] > PI - 0.10; A.still = B.still = true;
    this.film = (S) => { S.look.set(NET, her.f.pos.y + 1.44, 11.17); }; love.look({ yaw: PI / 2 + 0.14, pitch: -0.02, dist: 1.7 }); yield wait(1.3);
    yield love.tells([['dario', SAY.have], ['noor', SAY.noticed, () => { B.glad = 0.35; }]]); A.glad = 0.15; yield wait(1.1); B.eye = HIS; yield wait(0.7); B.eye = HIM; B.glad = 0.1; yield wait(1.2); yield love.tells([['noor', SAY.letgo], ['dario', SAY.want]]); A.eye = HERS; yield wait(0.7); A.eye = HER; yield wait(0.9); yield love.tells([['noor', SAY.long], ['dario', SAY.count, () => { A.glad = 0.3; }], ['noor', SAY.stopped, () => { B.glad = 0; A.glad = 0; }]]);
    // She leans her forehead against his
    love.look({ yaw: PI / 2 + 0.08, pitch: -0.03, dist: 1.15 }); yield wait(1.3); B.eye = NODS.her; B.bow = 0.09; this.lean = true; P.w = 1.8; yield wait(0.35); A.bow = 0.09; A.eye = NODS.him; yield wait(0.9); A.doze = B.doze = 1; yield wait(3.6); this.held = false; D.t += D.left - 2.6; yield () => D.phase !== 'drift'; yield* this.#sinks();
    // On the bags
    love.look({ yaw: PI / 2 + 0.06, pitch: 0.15, dist: 1.85 }); this.film = (S) => { S.look.set(NET - 0.02, Y + 0.76, 10.42); }; yield wait(1.5); yield love.tells([['noor', SAY.heart, () => { B.glad = 0.15; }], ['dario', SAY.yours]]); yield wait(1.0); B.eye = him.f.joint('R_Hand', new V()); yield wait(0.8); B.R = this.#cheek(her); B.eye = HIM; yield wait(0.7); yield love.tells([['noor', SAY.oil], ['dario', SAY.all, () => { A.glad = 0.4; }], ['noor', SAY.why, () => { B.R = this.#chest('R', 0.02); B.glad = 0.2; }], ['dario', SAY.going, () => { A.glad = 0.05; }]]); A.eye = HER; yield wait(2.0);
    this.level.sound.speaker(); A.eye = B.eye = love.tomek.eyes; A.glad = B.glad = 0; A.gape = B.gape = 0.05; yield wait(0.35); yield love.tells([['tomek', SAY.sensor]]); A.gape = B.gape = 0; yield love.tells([['both', SAY.yes]]); love.speaks('noor'); this.film = (S) => { S.look.set(1.15, Y + 1.16, 10.5); }; love.look({ yaw: PI / 2 - 0.04, pitch: 0.08, dist: 2.85 }); yield* this.#rises(); yield* this.#brushes(); yield love.tells([['noor', SAY.nobody, () => { B.eye = HIM; }], ['dario', SAY.strap, () => { A.glad = 0.45; }], ['noor', SAY.about, () => { B.glad = 0.45; }]], 'Done'); yield wait(0.8); this.#ends_(); love.mark(6); yield wait(0.5);
  }
  #joins() {
    const { him, her, pair: P } = this, A = him.does, B = her.does, X = P.x, h = him.air.x, e = her.air.x; Object.assign(P, { on: true, k: 0 }); X[0] = (h[0] + e[0]) / 2; X[1] = h[1] + him.f.S.hip; X[2] = (h[2] + e[2]) / 2; X[3] = X[4] = X[7] = 0; X[5] = Math.max(0.4, h[2] - e[2]); X[6] = 0.1; P.v.fill(0); P.v[2] = her.air.v[2] * 0.4; P.to = [...X];
    this.#pose({ x: POST.x + 0.25, y: Y + 2.62, z: 10.92, turn: 0, tip: 0, gap: 0.34, up: 0.10, side: 0 }, 2.0); A.pair = () => this.#pairs(him); B.pair = () => this.#pairs(her); this.stage = 'caught'; this.free = true; A.R = this.#round('R'); B.trail = A.twist = 0; B.L = this.#chest('L');
  }
  /** An arm round her: the hand lies in the small of her back */
  #round(e) { const i = e === 'R' ? 1 : -1, { her } = this; return (s, f, dt) => puts(s, e, dt, partAt(her.f, 'Spine1', 0.150 * i, 1.10, -0.138, b), partTo(her.f, 'Spine1', -0.97 * i, 0.10, -0.14, new V()), partTo(her.f, 'Spine1', -0.14 * i, 0.05, -0.99, new V()), [0.12, 0.18, 0.3], 5); }
  /** And while they lie on the bags: his hand at her side */
  #side() { const { her } = this; return (s, f, dt) => puts(s, 'L', dt, partAt(her.f, 'Spine1', -0.196, 1.09, 0.03, b), partTo(her.f, 'Spine1', 0.34, 0.12, -0.93, new V()), partTo(her.f, 'Spine1', -0.93, 0.10, -0.34, new V()), [0.15, 0.2, 0.3], 4); }
  /** Her hand on his chest. low: a little further down */
  #chest(e, low = 0) { const i = e === 'R' ? 1 : -1, { him } = this; return Object.assign((s, f, dt) => puts(s, e, dt, partAt(him.f, 'Spine2', 0.115 * i, 1.235 - low, 0.150, b), partTo(him.f, 'Spine2', -0.30 * i, 0.93, 0.02, new V()), partTo(him.f, 'Spine2', 0.12 * i, 0.05, 1, new V()), [0.18, 0.2, 0.3], 5), { out: 1 }); }
  /** A hand that holds on to the net */
  #net(e, P) { return (s, f, dt) => puts(s, e, dt, b.copy(P).setY(Math.min(P.y, f.pos.y + 1.96)).add(d1.set(0, -0.03, -0.115)), new V(0.05, 0.30, 0.95), new V(0, 0.95, -0.30), [0.8, 0.6, 0.1], 4); }
  #cheek(s) { return (s_, f, dt) => puts(s_, 'R', dt, headAt(f, [-0.075, -0.150, 0.105], b), headTo(f, new V(0.12, 0.93, -0.32)), headTo(f, new V(-0.62, 0.10, 0.78)), [0.30, 0.3, 0.2], 4); }
  /** The weight comes back: down along the net, onto the bags, he at the bottom */
  *#sinks() {
    const { him, her, pair: P, D } = this, A = him.does, B = her.does; A.doze = B.doze = 0; A.eye = HER; B.eye = HIM; this.lean = false; this.#pose({ gap: 0.37, side: 0 }); yield wait(0.25); this.film = (S) => { S.look.set(NET, Math.max(Y + 0.75, her.f.pos.y + 1.2 + P.v[1] * 0.45), clamp(11.1 - 0.5 * smooth(1.6, 0.4, her.f.pos.y - Y), 10.5, 11.1)); }; this.love.look({ yaw: PI / 2 + 0.36, pitch: 0.10, dist: 2.7 }); P.ws = [1.6, 1.75, 1.5, 1.5, 1.35, 1.6, 1.5, 1.5]; this.#pose({ y: Y + 0.62, tip: 0.10, z: 11.05 }); A.bow = B.bow = 0.05; this.band.sink = true; yield () => P.x[1] < Y + 1.75; A.still = B.still = true; this.stage = 'lies';
    this.#pose({ y: Y + 0.56, z: 10.62, tip: 1.02, gap: 0.30, up: -0.10, side: 0.13 }); A.soles = [at(NET + 0.20, 0.10, 11.33), at(NET - 0.02, 0.10, 11.40)]; B.soles = [at(NET - 0.36, 0.12, 11.34), at(NET - 0.20, 0.20, 11.42)]; B.toe = -1.2; A.L = this.#side(); A.R = (s, f, dt) => puts(s, 'R', dt, at(NET - 0.52, 0.42, 10.45), new V(-0.75, -0.1, 0.5), new V(0, 1, 0.1), [0.2, 0.25, 0.4], 4); B.L = (s, f, dt) => puts(s, 'L', dt, at(NET - 0.42, 0.46, 10.30), new V(-0.2, -0.25, -0.95), new V(0, 1, -0.2), [0.2, 0.25, 0.35], 4);
    yield () => P.x[1] < Y + 0.80; this.squash = 1; this.game.audio.land(0.7); this.game.audio.hiss({ f0: 500, f1: 220, t: 0.4, g: 0.10, q: 0.6 }); A.gape = 0.10; yield wait(0.25); A.gape = 0; yield wait(0.7);
  }
  /** They get up on the side where the bags end */
  *#rises() {
    const { him, her, pair: P } = this, A = him.does, B = her.does; P.on = false; P.ws = null; A.pair = B.pair = null; A.bow = B.bow = 0; B.toe = A.toe = 0; B.eye = HIM; B.still = A.still = false; this.stage = 'up'; B.L = B.R = null; B.L = arm('L', 0.30, 1.0, 0.25, [0.1, -0.5, 0.85], [0.4, 0.8, 0.3], [0.3, 0.3, 0.3], 4); B.R = arm('R', -0.30, 1.0, 0.25, [-0.1, -0.5, 0.85], [-0.4, 0.8, 0.3], [0.3, 0.3, 0.3], 4);
    for (const s of [him, her]) { s.air.v.fill(0); s.air.to = [...s.air.x]; } B.soles = [at(1.17, 0.10, 11.0), at(0.97, 0.10, 11.0)]; her.air.go(at(1.08, 0, 11.0), { yaw: PI + 0.15, w: 2.6 }); yield wait(0.45); B.L = SIDES.L; B.R = SIDES.R;
    // He sits up on the edge of the bags, his hands beside him, and then he stands
    A.R = (s, f, dt) => goes(s, 'R', dt, body(f, -0.27, 0.93, -0.06, a), [-0.25, -0.45, 0.85], [-0.2, 0.88, 0.4], [0.15, 0.2, 0.3], 5); A.L = (s, f, dt) => goes(s, 'L', dt, body(f, 0.27, 0.93, -0.06, a), [0.25, -0.45, 0.85], [0.2, 0.88, 0.4], [0.15, 0.2, 0.3], 5); A.soles = [at(1.15, 0.10, 10.50), at(1.19, 0.10, 10.28)]; him.air.go(at(1.60, 0.50 - him.f.S.hip, 10.38), { yaw: -PI / 2 + 0.35, lean: 0.16, w: 3.6 }); yield wait(0.85);
    A.eye = HER; A.L = SIDES.L; A.R = SIDES.R; A.soles = [at(1.23, 0.10, 10.06), at(1.02, 0.10, 10.08)]; him.air.go(at(1.13, 0, 10.05), { yaw: -0.05, lean: 0.10, w: 3 }); yield wait(0.4); him.air.go(null, { lean: 0, w: 3 }); yield () => him.air.off < 0.03 && her.air.off < 0.03; yield wait(0.3);
  }
  /** She brushes off her trousers */
  *#brushes() { const B = this.her.does; B.bow = 0.24; B.eye = at(0.95, 0.6, 10.75); const t0 = this.level.time; B.R = (s, f, dt) => { const k = ((this.level.time - t0) * 1.35) % 1; goes(s, 'R', dt, a.set(-0.175, 0.99 - 0.26 * smooth(0.1, 0.75, k), 0.10 + 0.06 * k - 0.05 * smooth(0.75, 1, k)), [0.10, -0.95, 0.30], [-0.75, 0.1, 0.65], [0.12, 0.2, 0.25], 9); }; yield wait(0.35); for (let i = 0; i < 3; i++) { this.game.audio.hiss({ f0: 1500, f1: 900, t: 0.16, g: 0.03, q: 0.7 }); yield wait(0.74); } B.bow = 0; B.R = SIDES.R; yield wait(0.3); }
  /** Back to work, on their own feet: she takes her list from the ladder on the way */
  #ends_() { const { him, her, love } = this; this.stage = null; this.held = false; this.film = null; this.tidy = true; for (const s of [him, her]) { s.floor = s.f.pos.y = Y; s.f.free = 0; s.f.doze = 0; s.wall.t0 = s.wall.t1 = Y + s.f.S.tall - 0.05; s.at_ = null; s.stood = s.loose = 0; s.feet(false); s.FL = s.FR = null; s.does = null; s.role = s.before || null; love.casts(s, { base: false, yaw: s.f.yaw }); } love.works(him, () => this.#tools()); if (this.list) { const k = this.list; Object.assign(her.does, { to: at(-1.35, 0, 10.72), yaw: 0, pace: 0.95, eye: k.getWorldPosition(new V()), then: null }); this.fetch = 1; } else love.works(her); }
  #tools() { const T = this.tool, { him } = this; this.tool = null; if (T && !him.f.held.R) him.f.hold('R', T.mesh, T.at, T.turn); }

  // ---- or the strap does not get there
  *#falls() {
    const { him, her, D } = this, A = him.does, B = her.does; this.stage = 'falls'; if (this.has) this.clip.to((p, q) => { p.copy(this.band.b); this.#ends(q); }, 0); const x = her.f.pos.x, z = her.f.pos.z; this.far = this.clip.m.position.clone(); this.free = true; A.eye = B.eye = null; B.eye = HIM; this.bags.forEach((m, i) => { m.goal = at(x + [0, 0.05, -0.75, 0.80][i], [0.155, 0.155, 0.155, 0.155][i], z + [0.32, -0.32, 0.05, 0][i]); });
    A.L = arm('L', 0.18, 1.15, 0.50, [0, 0, 1], [0.1, 0.95, 0], [0.2, 0.2, 0.3], 5); A.R = arm('R', -0.18, 1.15, 0.50, [0, 0, 1], [-0.1, 0.95, 0], [0.2, 0.2, 0.3], 5); A.eye = at(x, 0, z); this.walls.slice(1).forEach((k) => { k.on = false; }); him.air.go(at(x + 0.75, 0.10, z + 1.35), { yaw: PI + 0.45, lean: 0.35, w: 1.35 }); this.push = true; yield () => D.phase !== 'drift';
    A.soles = [at(x + 0.66, 0.10, z + 1.30), at(x + 0.86, 0.10, z + 1.42)]; him.air.go(at(x + 0.75, 0, z + 1.35), { yaw: PI + 0.45, w: 2 }); B.kick = 1; B.gape = 0.12; A.eye = HER; yield wait(0.35); B.kick = 0; her.air.go(at(x, 0.42 - her.f.S.hip, z - 0.05), { yaw: 0, lean: -0.30, w: 1.75 }); B.soles = [at(x + 0.13, 0.30, z + 0.62), at(x - 0.12, 0.30, z + 0.66)]; B.L = (s, f, dt) => puts(s, 'L', dt, at(x + 0.34, 0.38, z - 0.18), new V(0.4, -0.2, -0.6), new V(0, 1, 0), [0.15, 0.2, 0.45], 4); B.R = (s, f, dt) => puts(s, 'R', dt, at(x - 0.34, 0.38, z - 0.18), new V(-0.4, -0.2, -0.6), new V(0, 1, 0), [0.15, 0.2, 0.45], 4); this.band.sink = true;
    yield () => her.air.x[1] + her.f.S.hip < Y + 0.62; this.squash = 1; this.game.audio.land(0.7); this.game.audio.hiss({ f0: 500, f1: 220, t: 0.4, g: 0.10, q: 0.6 }); B.gape = 0; A.L = A.R = null; A.L = arm('L', 0.24, 0.92, 0.10, [0, -0.9, 0.35], [0.95, 0, 0.2], [0.35, 0.3, 0.3], 4); A.R = arm('R', -0.24, 0.92, 0.10, [0, -0.9, 0.35], [-0.95, 0, 0.2], [0.35, 0.3, 0.3], 4); yield () => D.phase === 'way'; yield wait(1.4); B.glad = 0; yield* this.#says(her, SAY.fine, () => { B.eye = CAT; }); yield wait(1.8); B.eye = null;
    // She gets up and goes back to her bags
    B.soles = [at(x + 0.10, 0.10, z + 0.92), at(x - 0.10, 0.10, z + 0.92)]; B.L = arm('L', 0.26, 0.98, 0.20, [0, -0.6, 0.8], [0.7, 0.6, 0], [0.3, 0.3, 0.3], 4); B.R = arm('R', -0.26, 0.98, 0.20, [0, -0.6, 0.8], [-0.7, 0.6, 0], [0.3, 0.3, 0.3], 4); B.bow = 0.25; her.air.go(at(x, 0, z + 0.92), { yaw: 0, w: 2.2 }); yield wait(0.9); B.bow = 0; yield () => her.air.off < 0.012; this.#ends_(); this.age = 0;
  }
  /** Something more important has begun. Both of them stand where it has put them, or at their places */
  #stops() { this.game.hud.timer(null); const { him, her } = this; this.run = this.step = this.film = this.stage = null; this.held = this.free = this.push = false; this.pair.on = false; if (this.tool) { this.level.farewell.driver ||= this.tool; this.tool = null; } for (const s of [him, her]) { s.does = s.before = null; s.at_ = null; s.f.free = 0; s.f.tip.identity(); if (s.role === flies || s.role === acts) { s.role = null; this.#stands(s); } s.f.doze = s.f.bow = s.f.twist = 0; } this.ready = false; this.fetch = 0; this.tidy = false; this.#lists(); this.#things(false); this.band.m.visible = this.loop.m.visible = false; if (this.clip.mouth) this.clip.to(null, 0); this.coil.m.visible = this.clip.m.visible = false; }

  /** She leaves while they hold each other. They come down without her, and that is all right */
  left() {
    const S = this.stage, { him, her, love } = this; if (!S) return; for (const s of [him, her]) { s.talks = false; s.word = 0; } this.film = null; this.run = this.#alone(S); this.step = null;
  }
  *#alone(S) {
    const { him, her, pair: P, D } = this, A = him.does, B = her.does; if (S === 'pulls') { her.air.go(INTO, { yaw: 0, lean: 0.30, w: 1.55 }); yield () => her.air.x[2] > POST.z - 0.95; this.#joins(); S = 'caught'; yield wait(0.6); }
    if (S === 'caught') { this.#pose({ x: NET, z: 11.17, y: Y + 2.6, turn: PI, tip: 0, gap: 0.32, up: 0.10, side: 0 }, 1.05); A.L = this.#round('L'); B.R = this.#chest('R'); yield () => P.x[3] > 2.2; A.R = this.#net('R', at(NET - 0.40, 3.32, NETZ)); B.L = this.#net('L', at(NET - 0.36, 2.86, NETZ)); A.eye = NODS.him; B.eye = NODS.her; A.bow = B.bow = 0.09; this.lean = true; P.w = 1.8; yield wait(1.5); A.doze = B.doze = 1; this.held = false; yield () => D.phase !== 'drift'; yield* this.#sinks(); S = 'lies'; }
    if (S === 'lies') { yield wait(2); yield* this.#rises(); } this.#ends_(); this.love.mark(6); }

  /** After the two of them have moved: the straps, the bags, and what they hold */
  after(dt) {
    const { band, loop, clip, coil, him, her, stage: S, love } = this, T = this.tail.value, up = this.D.weight < 0.5 ? (this.pair.on && S ? 1.8 : 1.35) : 0; T.y += dt; T.x = damp(T.x, up, up ? 0.8 : 5, dt); if (this.ready || S || this.tidy) {
      if (loop.m.visible) { loop.a.copy(BAG).add(d1.set(0.02, 0.10, 0.05)); if (S && this.let) { this.lag = Math.min(1, (this.lag || 0) + dt / 3); loop.b.lerp(c.copy(BAG).add(d1.set(0.12 + 0.06 * Math.sin(this.level.time), 0.10, -0.50)), 1 - Math.exp(-1.6 * dt)); if (!this.D.floating) { loop.b.lerp(c.copy(BAG).add(d1.set(0.05, -0.42, -0.06)), 1 - Math.exp(-4 * dt)); } } else if (this.ready || S) { inHand(her, 'R', PINCH.R, turn(0, 0, 0))(loop.b, q1); if (loop.b.distanceTo(loop.a) > 1.2) loop.b.copy(loop.a).add(d1.set(0, -0.3, 0)); } loop.draw(dt); }
      if (this.squash > 0) { this.squash = Math.max(0, this.squash - dt / 0.9); } const k = this.squash || 0; this.bags.forEach((m, i) => { m.scale.y = 1 - 0.20 * Math.sin(PI * Math.min(1, (1 - k) * 1.6)) * (k > 0 ? 1 : 0); if (this.push && m.goal) { m.position.lerp(m.goal, 1 - Math.exp(-1.5 * dt)); m.quaternion.slerp(q1.setFromAxisAngle(UP, [0.1, -0.15, 0.3, -0.25][i]), 1 - Math.exp(-1.5 * dt)); } });
      if (this.fetch && her.does && !her.does.to && !(her.spin > 0.05)) { if (this.fetch === 1) { this.fetch = 2; this.took = 0.7; her.does.L = (s, f, d_) => { const B = this.list || s.board; if (B) { B.getWorldPosition(b); goes(s, 'L', d_, f.local(b, a).add(d1.set(0.05, -0.05, -0.12)), [0, 0.3, 0.95], [0.6, 0.7, 0], [0.5, 0.5, 0.1], 5); } }; } else if ((this.took -= dt) < 0) { this.fetch = 0; this.#lists(); love.works(her); } }
    }
    coil.update(dt); if (S === 'pulls' || S === 'caught' || S === 'lies' || S === 'up' || S === 'falls' || this.tidy) this.#trails(dt); else if (S === 'hangs' || S === 'throws') inHand(him, 'R', PINCH.R, turn(0, 0, 0))(band.a, q1); clip.update(dt); if (band.m.visible) { if (!this.free) { clip.m.updateWorldMatrix(true, false); clip.m.localToWorld(band.b.set(0, 0, -0.085)); } band.draw(dt); }
  }
  /** What becomes of the strap: first it is tight, then both let go of it, it floats beside them, and at last it lies on the floor */
  #trails(dt) {
    const { band, him } = this; if (!this.free) { inHand(him, 'R', PINCH.R, turn(0, 0, 0))(band.a, q1); band.long = damp(band.long, (this.taut ? 1 : 1.12) * band.a.distanceTo(band.b), this.taut ? 9 : 4, dt); this.far = null; return; }
    if (!this.far || !this.near_) { this.near_ = band.a.clone(); this.far = band.b.clone(); this.rush = 1; this.ways = this.stage === 'falls' ? [[-0.5, 10.3], [-0.9, 8.9]] : [[-1.35, 9.45], [0.05, 9.1]]; this.clip.to((p, q) => { p.copy(this.far); if (band.flat > 0.5) p.y = Math.max(p.y, Y + 0.012); this.#ends(q); }, 0.2); } const w = this.D.weight; band.sink ||= w > 0.3; const low = band.sink && !this.D.weight === false && w > 0.05; band.flat = clamp(band.flat + (low ? dt * 0.9 * w : 0)); const to = this.ways; this.rush = damp(this.rush, 0, 1.1, dt); [this.near_, this.far].forEach((p, i) => { const k = 0.28 + 1.3 * this.rush; p.x = damp(p.x, to[i][0], k, dt); p.z = damp(p.z, to[i][1], k, dt); p.y = damp(p.y, low ? Y + 0.012 : Y + 2.35 - 0.4 * i, low ? 2.2 : k, dt); }); band.a.copy(this.near_); band.b.copy(this.far); band.long = damp(band.long, 1.13 * band.a.distanceTo(band.b), 2.5, dt);
  }

  // ---- the page of the log
  next() {
    const D = this.D, S = this.stage; if (S === 'hangs') return this.has ? 'Take the end of the strap to Noor. She\u2019s floating in the middle of the hold' : 'Take the end of the strap. It\u2019s hanging in the air between Dario and Noor'; if (S === 'falls' || S === 'talks' || S === 'throws') return 'Listen to Noor and Dario'; if (S === 'pulls' || S === 'caught') return 'Dario\u2019s got Noor. There\u2019s nothing you need to do until the engines are back on'; if (S) return 'Noor and Dario are getting up. There\u2019s nothing you need to do right now'; if (D.phase === 'warn') return 'Stay near the rack with the bags. The engines are about to rest'; if (D.floating) return 'Wait until the engines are back on'; if (this.#full) return 'Take what you\u2019re carrying where it belongs. After that, be at the rack with the bags the next time the engines rest';
    return 'Be at the rack with the bags, in the cargo hold, the next time the engines rest. The button next to the open hatch asks the engine room for a pause';
  }
  /** Where to look: the end of the strap, the woman in the air, or the rack */
  spot() { const S = this.stage; if (S === 'hangs') return this.has ? { q: this.#hand(new V()), label: 'Noor', near: 1.2 } : { q: this.clip.m.position.clone(), label: 'The end of the strap', near: 1.2 }; if (S === 'talks' || S === 'throws') return { q: HER.clone(), label: 'Noor', near: 3 }; if (S || this.D.floating) return null; return { q: v.copy(RACK).setY(Y + 1.95).clone(), label: 'The rack with the bags, in the cargo hold', near: 4 }; }
}
/** Her ponytail floats while nothing has any weight. It is bent in the shader: the hair below the band turns round the place where it is tied, the end of it most of all. U: how far, and the time */
function floats(S, U) {
  const n = (x) => x.toFixed(6), M = S.mid.toArray ? S.mid.toArray() : S.mid, mid = `vec3(${M.map(n)})`; for (const m of new Set([...S.near, ...S.far].filter((q) => q.kind === 'head' || q.kind === 'opacity').flatMap((q) => [q.m, q.first]))) {
    const own = m._shape || m.onBeforeCompile, key = m._key; m.customProgramCacheKey = () => (key ? key.call(m) : '') + '|tail'; m.onBeforeCompile = (s, r) => { own.call(m, s, r); s.uniforms.uTail = U; s.vertexShader = 'uniform vec2 uTail;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
{ vec3 P = transformed*${n(S.size)} + ${mid}; float w = (1. - smoothstep(1.575, 1.615, P.y))*(1. - smoothstep(-.156, -.146, P.z)); if (w > 0. && uTail.x > .001) { vec3 d = P - vec3(0., 1.605, -.165); float l = clamp(-d.y/.30, 0., 1.), r = .35, a = uTail.x*w*(r + (1. - r)*l + .08*l*sin(uTail.y*.9 - l*4.)), c = cos(a), k = sin(a); P.yz = vec2(1.605, -.165) + vec2(d.y*c - d.z*k, d.y*k + d.z*c); P.x += uTail.x*.022*l*sin(uTail.y*.7 - l*3.5); transformed = (P - ${mid})/${n(S.size)}; } }`); }; m.needsUpdate = true;
  }
}
/** The two strings of her hood, which are only painted on in her picture: two real ones hang in front of the painted ones and move with the cloth. Without weight they turn up round the holes they come out of. The painted ones get the color of the cloth next to them */
const CORD = { at: [0.090, 1.398], long: [0.190, 0.165], r: 0.0031, rings: 12, sides: 5, uv: [0.5010, 0.5885] };
function strings(f, U) {
  const S = f.S, part = S.near.find((q) => q.kind === 'body'), g = part.g, s = S.size, M = S.mid, P = g.attributes.position, N = P.count, I = g.index, get = (i) => [P.getX(i) * s + M[0], P.getY(i) * s + M[1], P.getZ(i) * s + M[2]], pts = Array.from({ length: N }, (_, i) => get(i));
  /** The front of the cloth at x, y: how far out it is, and the corner next to it */
  const skin = (x, y) => { let z = -9, k = 0; for (let t = 0; t < I.count; t += 3) { const [i, j, l] = [I.getX(t), I.getX(t + 1), I.getX(t + 2)], A = pts[i], B = pts[j], C = pts[l], d = (B[0] - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (B[1] - A[1]); if (Math.abs(d) < 1e-9) continue; const u = ((x - A[0]) * (C[1] - A[1]) - (C[0] - A[0]) * (y - A[1])) / d, w = ((B[0] - A[0]) * (y - A[1]) - (x - A[0]) * (B[1] - A[1])) / d; if (u < 0 || w < 0 || u + w > 1) continue; const h = A[2] + u * (B[2] - A[2]) + w * (C[2] - A[2]); if (h > z) { z = h; k = u > 0.5 ? j : w > 0.5 ? l : i; } } return [z, k]; };
  const G = new THREE.BufferGeometry(), extra = { position: [], normal: [], uv: [], cord: [] }, from = [], T = [...I.array]; let n = N;
  for (const [e, side] of [-1, 1].entries()) { const L = CORD.long[e], line = Array.from({ length: CORD.rings }, (_, i) => { const u = i / (CORD.rings - 1), x = side * (CORD.at[0] + 0.012 * Math.sin(u * PI)), y = CORD.at[1] - L * u, [z, k] = skin(x, y); return { p: [x, y, z + CORD.r * 0.8], k, u }; });
    line.forEach(({ p, k, u }, i) => { for (let j = 0; j < CORD.sides; j++) { const t = (j / CORD.sides) * 2 * PI, r = CORD.r * (i > CORD.rings - 3 ? 1.25 : 1) * (i === CORD.rings - 1 ? 0.3 : 1), c = Math.cos(t), z = Math.sin(t); extra.position.push((p[0] + c * r - M[0]) / s, (p[1] - M[1]) / s, (p[2] + z * r - M[2]) / s); extra.normal.push(c, 0, z); extra.uv.push(...CORD.uv); extra.cord.push(side, u, p[2], line[0].p[2]); from.push(k); if (i) { const a_ = n + i * CORD.sides + j, b_ = n + i * CORD.sides + ((j + 1) % CORD.sides), q = CORD.sides; T.push(a_ - q, a_, b_ - q, a_, b_, b_ - q); } } }); n += CORD.rings * CORD.sides; }
  const all = (q, w, more) => { const o = new Float32Array(n * w); for (let i = 0; i < N; i++) for (let c = 0; c < w; c++) o[i * w + c] = q ? q.getComponent(i, c) : 0; for (let i = N; i < n; i++) for (let c = 0; c < w; c++) o[i * w + c] = more(i - N, c); return new THREE.BufferAttribute(o, w); };
  for (const [name, q] of Object.entries(g.attributes)) { const w = q.itemSize, E_ = extra[name]; G.setAttribute(name, all(q, w, E_ ? (i, c) => E_[i * w + c] : name === 'color' ? (i, c) => (c < 3 ? 1 : 0.8) : (i, c) => q.getComponent(from[i], c))); } G.setAttribute('cord', all(null, 4, (i, c) => extra.cord[i * 4 + c])); G.setIndex(T); for (const m of f.sets[0]) if (m.geometry === g) { m.geometry = G; m.first.geometry = G; }
  const h = (x) => x.toFixed(6), mid = `vec3(${M.map(h)})`; for (const m of [part.m, part.first]) { const own = m._shape || m.onBeforeCompile, key = m._key; m.customProgramCacheKey = () => (key ? key.call(m) : '') + '|cords'; m.onBeforeCompile = (o, r) => { own.call(m, o, r); o.uniforms.uTail = U; o.vertexShader = 'uniform vec2 uTail; attribute vec4 cord;\n' + o.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
{ float k = min(uTail.x/1.35, 1.); if (cord.x != 0. && k > .001) { vec3 P = transformed*${h(s)} + ${mid}; float l = cord.y, t = uTail.y + cord.x*1.7, a = k*(.50 + 1.15*l + .16*l*sin(t*.8 - l*3.)); vec2 d = P.yz - vec2(${h(CORD.at[1])}, cord.z), e = vec2(-l*(cord.x < 0. ? ${h(CORD.long[0])} : ${h(CORD.long[1])}), 0.); d = d - e; float c = cos(a), z = sin(a); e = vec2(e.x*c, -e.x*z); P.yz = vec2(${h(CORD.at[1])}, mix(cord.z, cord.w, k)) + e + d; P.x += cord.x*k*(.030*l*l + .016*l*sin(t*.6 - l*2.5)); transformed = (P - ${mid})/${h(s)}; } }`);
    o.fragmentShader = o.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
{ vec2 q = vMapUv; float r = step(.400, q.x)*step(q.x, .448)*step(.470, q.y)*step(q.y, .662), l = step(.556, q.x)*step(q.x, .625)*step(.515, q.y)*step(q.y, .655); if (r + l > 0.) { float k = smoothstep(.17, .28, dot(diffuseColor.rgb, vec3(.3, .6, .1))); vec4 o = texture2D(map, q + vec2(r > 0. ? .017 : -.020, .004)); diffuseColor.rgb = mix(diffuseColor.rgb, min(o.rgb, vec3(.17, .055, .045)), k); } }`); }; m.needsUpdate = true; }
}
/** A foot on the floor, where it stands just now */
const f_ = (f, x) => f.world(new V(x, 0.10, -0.02)).clone();
