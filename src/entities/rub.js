import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from '../core/util.js';

// She rubs against the legs of somebody she knows. When she stands still beside a friend for a moment she begins by herself: along the leg with her cheek first, then her side with a round back, then her hip and her tail, a tight turn, and back again the other way, with her eyes nearly closed. Any key ends it.
//
// A level says who her friends are:  level.friends = [{
//   legs(),      where the legs are now, in the world: [{ x, y, z, r, side }]. y is the ground they stand on, r how thick they are. side: if they can only be reached from one side, the way out from there, as an angle
//   on(),        true if they know each other and somebody has time for a cat just now
//   like(dt, rub) } ]   with every picture while she is at it: whoever it is stands still and looks down at her

const GIRTH = 0.115, NEAR = 1.35, WAIT = 1.6, REST = 26; // half of how wide she is, how near she has to stand, how long, and how long it takes until she feels like it again
const V = THREE.Vector3, bump = (x, w) => Math.exp(-((x / w) ** 2));
/** Along the leg and out from it: a pass, and the turn after it. The next pass is the same the other way round */
const PASS = [[-0.40, 0.03], [-0.14, 0], [0.14, 0], [0.38, 0.02]], TURN = [[0.60, 0.13], [0.665, 0.33], [0.52, 0.47], [0.33, 0.38], [0.18, 0.17]];

/** Is this place inside of c, or closer to it than `pad`? */
const within = (c, x, z, pad) => { const dx = x - c.x, dz = z - c.z; return c.type === 'box' ? Math.abs(dx * c.cos - dz * c.sin) < c.hx + pad && Math.abs(dx * c.sin + dz * c.cos) < c.hz + pad : Math.hypot(dx, dz) < c.r + pad; };

export class Rub {
  /** Somebody right beside her whom she could rub against now, or null */
  static find(p) {
    const L = p.game.level; if (!L.friends?.length) return null; let best = null, bd = NEAR;
    for (const f of L.friends) { if (f.cool > L.time) continue; for (const g of f.legs?.() || []) { const d = Math.hypot(g.x - p.pos.x, g.z - p.pos.z) - g.r; if (d < bd && Math.abs(g.y - p.pos.y) < 0.24 && f.on()) { bd = d; best = [f, g]; } } }
    if (!best) return null; const r = new Rub(p, ...best); return r.path ? r : null;
  }
  constructor(p, friend, leg) {
    const ph = p.game.level.physics; this.friend = friend; this.leg = leg; this.p = p; const from = { pos: p.pos.clone(), yaw: p.yaw, rub: null }; /* she herself, but where she stood when it began, as long as it lasts: what she could do there stays on offer */ this.stand = new Proxy(p, { get: (o, k) => { if (o.rub === this && k in from) return from[k]; const v = o[k]; return typeof v === 'function' ? v.bind(o) : v; }, set: (o, k, v) => { o[k] = v; return true; } }); this.s = 0; this.t = 0; this.v = 0.1; this.side = 0; this.mid = new V(leg.x, 0, leg.z); this.head = this.arch = this.tail = this.lean = 0;
    // What belongs to whoever it is does not count as an obstacle: she is meant to be right against the legs. Everything else does
    this.own = ph.colliders.filter((c) => c.on && c.type !== 'mound' && Math.abs(c.x - leg.x) < 3 && Math.abs(c.z - leg.z) < 3 && c.b0 < leg.y + 0.45 && c.t0 > leg.y + 0.12 && within(c, leg.x, leg.z, 0.14)); for (const c of this.own) c.on = false;
    const a = leg.side ?? Math.atan2(p.pos.x - leg.x, p.pos.z - leg.z), way = Math.sin(p.yaw - a) < 0 ? -1 : 1; this.path = null; for (const [u, w] of [[a, way], [a, -way], [a + 0.6, way], [a - 0.6, way]]) if ((this.path = this.#lay(p, u, w))) break; if (!this.path) this.let();
  }
  /** Three times past the leg. a: the way out from it, w: which way round she begins */
  #lay(p, a, w) {
    const g = this.leg, ph = p.game.level.physics, d = g.r + GIRTH, sx = Math.sin(a), sz = Math.cos(a), at = (u, o) => new V(g.x + sz * u + sx * (d + o), 0, g.z - sx * u + sz * (d + o)), list = [new V(p.pos.x, 0, p.pos.z)]; list.push(list[0].clone().add(new V(Math.sin(p.yaw) * 0.14, 0, Math.cos(p.yaw) * 0.14)));
    for (let i = 0; i < 3; i++) { const k = i % 2 ? -w : w; for (const [u, o] of PASS) list.push(at(u * k, o)); if (i < 2) for (const [u, o] of TURN) list.push(at(u * k, o)); } list.push(at(0.66 * w, 0.10)); // and at last a few steps on, and she stands there
    const c = new THREE.CatmullRomCurve3(list, false, 'centripetal'), n = Math.ceil(c.getLength() / 0.025), P = c.getSpacedPoints(n); let y = p.pos.y; for (let i = 0; i <= n; i++) { const q = P[i], h = ph.ground(q.x, q.z, y + 0.2, 0.05).y; if (Math.abs(h - y) > 0.09 || (i > 10 && ph.solid(q.x, h + 0.24, q.z, 0.13, true))) return null; q.y = y = h; } return P;
  }
  /** What belongs to them is solid again. Not before she is out of it, see player.js */
  let() { for (const c of this.own) c.on = true; this.own = []; }
  /** Ends it, here and now */
  over() { if (this.p.rub === this) end(this.p); }
  /** false: it is over */
  step(dt, p) {
    const P = this.path, n = P.length - 1, L = p.game.level, i = this.s / 0.025, k = Math.min(n - 1, Math.floor(i)); this.t += dt; if (i >= n - 0.5) { this.done = true; return false; }
    const A = P[k], B = P[k + 1], C = P[Math.min(n, k + 5)], D = P[Math.max(0, k - 3)], want = Math.atan2(C.x - D.x, C.z - D.z), left = (n - i) * 0.025; p.pos.lerpVectors(A, B, i - k); const was = p.yaw; p.yaw = dampAngle(p.yaw, want, 9, dt); const spin = wrapAngle(p.yaw - was) / Math.max(dt, 1e-3);
    // Slow where she is against the leg, a little quicker in between
    const dx = this.leg.x - p.pos.x, dz = this.leg.z - p.pos.z, s = Math.sin(p.yaw), c = Math.cos(p.yaw), ahead = dx * s + dz * c, across = dx * c - dz * s, close = smooth(this.leg.r + GIRTH + 0.13, this.leg.r + GIRTH + 0.03, Math.abs(across)), side = Math.sign(across) || 1;
    this.v = damp(this.v, Math.min(lerp(0.52, 0.34, close * bump(ahead - 0.1, 0.45)), 0.12 + left * 1.6), 4, dt); this.s += this.v * dt; p.speed = this.v; p.turn = damp(p.turn, clamp(spin / 2.6, -1, 1), 7, dt); p.pose = 'walk'; p.idle = 0;
    if (close > 0.3) this.side = damp(this.side, side, 7, dt); const to = (n, v, r) => { this[n] = damp(this[n], v * close, r, dt); }; to('head', bump(ahead - 0.42, 0.17), 9); to('arch', bump(ahead - 0.04, 0.30), 6); to('tail', smooth(0.05, -0.3, ahead) * smooth(-0.95, -0.55, ahead), 6); to('lean', bump(ahead - 0.08, 0.34), 6);
    p.happy = Math.max(p.happy, 0.4); p.model.purr = damp(p.model.purr || 0, 0.7, 1.5, dt); this.friend.like?.(dt, this); if (close > 0.8 && this.arch > 0.6 && !this.heart) { this.heart = true; p.game.particles.hearts?.(new V(this.leg.x, p.pos.y + 0.75, this.leg.z), 3); } this.friend.cool = L.time + REST; return true;
  }
}

/** In every picture in which she goes about by herself: begins, goes on, or ends. Gives back true while it moves her. `still`: nobody touches a key */
export function rubbing(p, dt, still) {
  const G = p.game, R = p.rub; for (const o of p.past || []) if (!o.own.some((c) => within(c, p.pos.x, p.pos.z, 0.24))) { o.let(); p.past = p.past.filter((q) => q !== o); }
  if (R) { if (still && G.state === 'play' && R.step(dt, p)) return true; end(p); return false; }
  if (!still || !p.grounded || p.nestle || p.idle < WAIT || p.idle > 4.4 || p.past?.length || p.model.held || G.state !== 'play' || G.hud.open || (p.rubT = (p.rubT || 0) - dt) > 0) return false;
  p.rubT = 0.3; const n = Rub.find(p); if (!n) return false; p.rub = p.model.rub = n; return n.step(dt, p);
}
/** She stops, wherever she is, and stands there */
export function end(p) { const R = p.rub; if (!R) return; (p.past ||= []).push(R); p.rub = p.model.rub = null; p.speed = 0; p.vel.set(0, 0, 0); p.idle = R.done ? 1.7 : 0; p.model.purr = 0; }

/** The two legs of somebody who stands. calf: the two bones, at the knees */
export function standing(calf, y, r = 0.075) { const p = new V(); return () => calf.map((b) => { b.getWorldPosition(p); return { x: p.x, y: typeof y === 'function' ? y() : y, z: p.z, r }; }); }
/** The shins of somebody who sits, from in front. g: the figure; y: the floor under the feet; far: how far in front of its middle the shins are, unless it has bones that know */
export function shins(g, y, far = 0.46, r = 0.1) {
  const p = new V(), q = new V(), o = g.group; return () => { const a = o.rotation.y, S = g.real?.shins, s = Math.sin(a), c = Math.cos(a); if (S?.length === 2) { S[0].getWorldPosition(p); S[1].getWorldPosition(q); p.add(q).multiplyScalar(0.5); } else p.set(o.position.x + s * far, 0, o.position.z + c * far); return [{ x: p.x, y: typeof y === 'function' ? y() : y, z: p.z, r, side: a }]; };
}
/** Somebody becomes a friend of hers once she has earned something with them. toy: what belongs to them in the level; busy: has no time just now */
export function befriend(toy, legs, more = {}) { (toy.level.friends ||= []).push({ legs, on: () => (more.known ? more.known() : toy.activity?.got > 0) && !more.busy?.(), like: more.like }); }
/** The four legs of a cow, each of them only from outside */
export function hoofed(cow, r = 0.075) { const p = new V(); return () => ['fl2', 'fr2', 'bl2', 'br2'].map((n) => { cow.b[n].getWorldPosition(p); return { x: p.x, y: cow.pos.y, z: p.z, r, side: cow.yaw + (n[1] === 'l' ? 1 : -1) * Math.PI / 2 }; }); }
/** A cow notices who is at her legs: she stops eating and turns her head round and down to her. After cow.animate(). */
export function heed(cow, dt, p) {
  const on = p.rub?.friend.cow === cow, k = (cow.heeds = damp(cow.heeds || 0, on ? 1 : 0, on ? 1.6 : 2.2, dt)); if (k < 0.01) return; const b = cow.b, a = wrapAngle(Math.atan2(p.pos.x - cow.pos.x, p.pos.z - cow.pos.z) - cow.yaw); if (on) cow.heedY = damp(cow.heedY || 0, clamp(a, -1.15, 1.15), 2.5, dt);
  b.neck.rotation.y = lerp(b.neck.rotation.y, cow.heedY * 0.62, k); b.neck.rotation.x = lerp(b.neck.rotation.x, 0.62, k); if (b.neck2) { b.neck2.rotation.y = lerp(b.neck2.rotation.y, cow.heedY * 0.5, k); b.neck2.rotation.x = lerp(b.neck2.rotation.x, 0.24, k); } b.head.rotation.x = lerp(b.head.rotation.x, 0.12, k); b.head.rotation.z = lerp(b.head.rotation.z, cow.heedY * -0.16, k);
}
/** A cow as a friend: she has to be standing, and she stays where she is meanwhile */
export const cowFriend = (cow, still, stay) => ({ cow, legs: hoofed(cow), on: still, like: stay });
