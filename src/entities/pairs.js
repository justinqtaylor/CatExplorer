import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth, wrapAngle } from '../core/util.js';
import { LONG, fan, nod } from './anole.js';
import { flat } from './follower.js';
import { grumble, huff, sigh, sniffs, woof } from './kevinMoves.js';

// What two buddies do with each other while the cat stands or sits about. Every two of them have their own scenes, a list each at the end of this file, and see every one of them before the first comes again.
// A scene is a generator: it runs until the next yield once in every picture, moves the two of them and says how they look. She only has to walk off, and it is over: they let go of each other and come along.
//
// To add one: a function*(s) in SCENES. s has the two by name, `p` the cat, and what they can do: see Scene. It gives back nothing if there is no room for it, and then another one has its turn.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, UP = new V(0, 1, 0), tmp = new V(), tm2 = new V(), F = new V(), U = new V(), X = new V(), m4 = new THREE.Matrix4(), rnd = (a, b) => a + (b - a) * Math.random(), to = (a, b) => Math.atan2(b.x - a.x, b.z - a.z);
/** Seconds between one scene and the next, and how long she has to be quiet first */
const REST = [42, 70], QUIET = 3.5, WARM = ['farm', 'beach'];

/** One of the two in a scene, if it goes on four legs of its own */
class Actor {
  constructor(s, f) { this.s = s; this.f = f; this.h = {}; this.is(); const { job: was, loose, leash, play, pace } = f, pos = f.pos.clone(), off = f.off.clone(); this.undo = () => { Object.assign(f, { job: was, loose, leash, play, pace }); f.pos.copy(pos); f.off.copy(off); }; const job = (this.job = () => (s.over ? null : this.h)); f.roam(job, 12); }
  /** How it looks from now on, until it is told otherwise */
  is(o = {}) { for (const k in this.h) delete this.h[k]; Object.assign(this.h, { pose: 'stand', speed: 0, look: null, up: 0, tilt: 0, lean: 0 }, o); }
  get pos() { return this.f.pos; } get yaw() { return this.f.yaw; } set yaw(v) { this.f.yaw = v; }
  /** A place in front of it, or behind */
  ahead(d, side = 0, out = new V()) { const a = this.yaw, y = this.pos.y; return out.set(this.pos.x + Math.sin(a) * d + Math.cos(a) * side, y, this.pos.z + Math.cos(a) * d - Math.sin(a) * side); }
  turn(q, rate, more = 0) { this.yaw = dampAngle(this.yaw, to(this.pos, q) + more, rate, this.s.dt); }
}

export class Scene {
  constructor(game, names, play) { this.game = game; this.p = game.player; this.names = names; this.over = false; this.dt = 0; this.from = this.p.pos.clone(); this.eye = new V(); this.fast = 0; this.air = 0; this.ends = []; this.good = false; for (const k of names) this[k] = k === 'anole' ? game.anole : new Actor(this, game[k]); this.gen = play(this); }
  get A() { return this.game.audio; }
  // ---- Time
  *wait(secs, each) { for (let t = 0; t < secs; t += this.dt) { each?.(t, t / secs); yield; } }
  /** Several things at the same time, until the last one is done */
  *with(g, each) { for (;;) { const r = g.next(); each(); if (r.done) return r.value; yield; } }
  *all(...L) { let left = L; while (left.length) { left = left.filter((g) => !g.next().done); if (left.length) yield; } }
  // ---- Ways
  /** Walks to q, which may move, and not through the cat. `near`: that is close enough. False if there is no getting there */
  *go(a, q, v, { near = 0.07, pose = 'stand', look = null, secs = 6, ...more } = {}) {
    let lost = 0, k = 0, by = null, t = 0; const p = this.p, at = () => (typeof q === 'function' ? q() : q); for (;;) {
      const g = at(), d = flat(a.pos, g); if (d < near) { a.is({ pose, look, ...more }); return true; } if ((t += this.dt) > secs || lost > 0.5) return false; const c = clamp(((p.pos.x - a.pos.x) * (g.x - a.pos.x) + (p.pos.z - a.pos.z) * (g.z - a.pos.z)) / (d * d)), room = a.f.girth * 0.8 + 0.12; let e = g;
      // She is in the way: past her, on the shorter side
      if (c > 0.02 && c < 0.98) { tmp.lerpVectors(a.pos, g, c); const dx = tmp.x - p.pos.x, dz = tmp.z - p.pos.z, l = Math.hypot(dx, dz) || 0.01; if (l < room - 0.05 && flat(g, p.pos) > 0.3) e = (by ||= new V()).set(p.pos.x + (dx / l) * room * 1.35, g.y, p.pos.z + (dz / l) * room * 1.35); }
      k = damp(k, clamp(d * 3.2, Math.min(0.45, v), v), 8, this.dt); lost = a.f.walk(e, k, this.dt, true) ? 0 : lost + this.dt; a.is({ pose, look, speed: k, ...more }); yield;
    }
  }
  /** Turns until it looks at q */
  *face(a, q, secs = 0.5, o = {}) { yield* this.wait(secs, () => { a.turn(typeof q === 'function' ? q() : q, 9); a.is({ look: typeof q === 'function' ? q() : q, ...o }); }); }
  /** A jump from where it is to q, which may move. `high`: in the middle */
  *leap(a, q, secs, high, pose, o = {}) { const from = a.pos.clone(), yaw = to(from, q); yield* this.wait(secs, (t, u) => { a.pos.x = lerp(from.x, q.x, u); a.pos.z = lerp(from.z, q.z, u); a.pos.y = lerp(from.y, q.y, u); if (!o.back) a.yaw = dampAngle(a.yaw, yaw, 14, this.dt); a.is({ pose, free: true, up: Math.sin(u * PI) * high, ...o }); }); a.pos.copy(q); a.is({}); this.A.footstep?.(this.game.level.footing?.(a.pos) || 'grass', 0.3); }
  /** Front end down: come and play. A little hop at the end */
  *bow(a, other, secs = 1.1) { const eye = this.eyeOf(other); yield* this.wait(secs, () => { a.turn(other.pos, 9); a.is({ pose: a === this.kevin ? 'bow' : 'play', look: eye(), wag: 1 }); }); }
  *hop(a, high = 0.14, secs = 0.32, look = null) { yield* this.wait(secs, (t, u) => a.is({ pose: a.f.air, free: true, up: Math.sin(u * PI) * high, look, wag: 1 })); a.is({ look }); }
  /** Something to look at: the face of the other one */
  eyeOf(o) { const v = new V(), y = o === this.kevin ? 0.47 : o === this.pup ? 0.24 : 0.36; return () => v.set(o.pos.x + Math.sin(o.yaw ?? this.p.yaw) * 0.2, o.pos.y + y, o.pos.z + Math.cos(o.yaw ?? this.p.yaw) * 0.2); }
  get herEye() { const p = this.p; return (this.he ||= new V()).set(p.pos.x + Math.sin(p.yaw) * 0.2, p.pos.y + 0.4, p.pos.z + Math.cos(p.yaw) * 0.2); }
  // ---- Room
  /** From where the camera looks at her */
  get cam() { const c = this.game.camera.position; return Math.atan2(c.x - this.p.pos.x, c.z - this.p.pos.z); }
  /** A place r away from her that the camera sees, with room for both of them all round it */
  stage(r, room) {
    const p = this.p, f = this.game[this.names.includes('kevin') ? 'kevin' : 'pup'], c = this.cam; for (const a of [2.2, -2.2, 1.7, -1.7, 2.7, -2.7, 1.25, -1.25]) { const w = c + a, x = p.pos.x + Math.sin(w) * r, z = p.pos.z + Math.cos(w) * r, y = f.footing(x, z, p.pos.y); if (y === null) continue; let ok = true; for (let i = 0; i < 8 && ok; i++) ok = f.footing(x + Math.sin(i * PI / 4) * room, z + Math.cos(i * PI / 4) * room, y) !== null; if (ok) { const q = new V(x, y, z); q.w = w; return q; } } return null;
  }
  /** Is there room to run round her, and how far out? */
  ring(list) { const p = this.p.pos, f = this.game.kevin?.on ? this.game.kevin : this.game.pup; return list.find((r) => { for (let i = 0; i < 16; i++) if (f.footing(p.x + Math.sin(i * PI / 8) * r, p.z + Math.cos(i * PI / 8) * r, p.y) === null) return false; return true; }) || 0; }
  /** A place at her side: `side` to her left (1) or right (-1), `out` from her, `on` toward her head */
  beside(side, out, on = 0) { const p = this.p, a = p.yaw, y = p.pos.y; return new V(p.pos.x + Math.cos(a) * side * out + Math.sin(a) * on, y, p.pos.z - Math.sin(a) * side * out + Math.cos(a) * on); }
  /** The side of her where somebody can stand, best the one that is away from the camera */
  side(a, out, on = 0) { const c = wrapAngle(this.cam - this.p.yaw), first = c > 0 ? -1 : 1; for (const s of [first, -first]) { const q = this.beside(s, out, on); if (a.f.footing(q.x, q.z, q.y) !== null) return s; } return 0; }
  /** She looks at it, too */
  see(q) { this.eye.copy(q); if (!this.p.gaze || this.p.gaze === this.eye) this.p.gaze = this.eye; }

  // ---- The lizard. It holds on to something, or it jumps: a frame says where, `p` the place under its belly and `q` how it lies there
  get L() { return (this.lz ||= { p: new V(), q: new Q(), g: this.anole.group }); }
  put(f, o = {}) { const A = this.anole, h = A.how; h.cling = 1; h.v = 0; h.flat = h.bend = h.curl = h.gape = 0; h.doze = false; h.nod = h.fan = 0; Object.assign(h, o); A.group.position.copy(f.p); A.group.quaternion.copy(f.q); A.group.visible = this.p.model.group.visible; A.pos.copy(f.p); A.body.pose(this.dt, h); }
  her() { return this.anole.back(this.p); }
  /** On somebody's head or back. bone: where, at: [x, y, z] from it, turn: 0 looks where he looks. dip: nose up or down */
  on(bone, [x, y, z], turn = 0, dip = 0) { const L = this.L; bone.localToWorld(L.p.set(x, y, z)); bone.getWorldQuaternion(L.q); if (turn || dip) L.q.multiply(q1.setFromEuler(e1.set(dip, turn, 0))); return L; }
  *fly(frame, secs = 0.36, high = 0.1) { const A = this.anole, p0 = A.group.position.clone(), q0 = A.group.quaternion.clone(); this.A.hiss({ f0: 2300, f1: 1500, t: 0.08, g: 0.014, q: 0.8 }); yield* this.wait(secs, (t, u) => { const f = frame(), k = smooth(0, 1, u); tmp.lerpVectors(p0, f.p, k); tmp.y += Math.sin(u * PI) * high; fly.p.copy(tmp); fly.q.slerpQuaternions(q0, f.q, k); this.put(fly, { cling: 0.4, v: 0.5, tilt: 0.2 }); }); this.A.hiss({ f0: 1900, f1: 1300, t: 0.06, g: 0.012, q: 0.8 }); this.put(frame()); }
  *stay(frame, secs, o) { yield* this.wait(secs, (t, u) => this.put(frame(), typeof o === 'function' ? o(t, u) : o)); }
  /** The whole greeting: bobs, and the fan */
  *greet(frame) { yield* this.stay(frame, LONG, (t) => ({ nod: nod(t), fan: fan(t) })); }
  *home() { yield* this.fly(() => this.her(), 0.36, 0.1); this.release(); }
  /** Nothing more for the lizard to do in this scene */
  release() { this.good = true; this.anole.ride(); }
}
const q1 = new Q(), e1 = new THREE.Euler(0, 0, 0, 'YXZ'), fly = { p: new V(), q: new Q() };

export class Pairs {
  constructor(game) { this.game = game; this.rest = rnd(14, 24); this.calm = 0; this.seen = {}; }
  /** The two who are here now, by name, or null */
  get two() { const B = this.game.buddies, L = B.all.filter((k) => this.game[k]?.on && this.game[k].group.visible); return L.length === 2 ? L : null; }
  /** Is it free, and close enough to her? */
  #ready(k) { const b = this.game[k], p = this.game.player; if (k === 'anole') return b.mode === 'ride' || b.mode === 'bask'; return !b.held && b.gone <= 0 && (!b.job || (b.loose === true && !b.act)) && flat(b.pos, p.pos) < 3.2 && Math.abs(b.pos.y - p.pos.y) < 0.4 && !(b.fear > 0) && !(b.soaked > 0.6); }
  update(dt) {
    const G = this.game, p = G.player, S = this.now; if (this.back) { this.back.s.dt = dt; if (G.anole.mode !== 'lent' || this.back.next().done) this.back = null; } if (G.state !== 'play') return; if (S) { this.#run(S, dt); return; }
    this.rest -= dt; this.calm = p.speed < 0.9 && p.grounded && !p.host ? this.calm + dt : 0; if (this.rest > 0 || this.calm < QUIET || this.back || (this.tick = (this.tick || 0) + dt) < 0.5) return; this.tick = 0; const L = this.two; if (!L || !L.every((k) => this.#ready(k))) return;
    const key = L.join('+'), all = SCENES[key]; if (!all) return; const done = (this.seen[key] ||= []); let left = Object.keys(all).filter((k) => !done.includes(k)); if (!left.length) { done.length = 0; left = Object.keys(all); } this.play(key, left[Math.floor(Math.random() * left.length)]);
  }
  /** Begins a scene, if there is room for it. For testing: game.buddies.pairs.play('pup+kevin', 'tug') */
  play(key, name) {
    const L = key.split('+'), s = new Scene(this.game, L, SCENES[key][name]); s.name = name; s.key = key; if (L.includes('anole')) { const A = this.game.anole; if (A.mode !== 'ride') { s.over = true; this.rest = 2; return false; } A.lend(); s.put(s.her()); } (this.seen[key] ||= []).push(name);
    // No room for it here: nobody has noticed anything, and soon another one has its turn
    if (s.gen.next().done) { s.over = true; for (const k of L) if (k === 'anole') this.game.anole.ride(); else s[k].undo(); this.rest = rnd(3, 5); this.calm = QUIET; return false; } this.now = s; return true;
  }
  #run(s, dt) {
    const G = this.game, p = this.game.player; s.dt = dt; s.fast = p.speed > 1.9 ? s.fast + dt : 0; s.air = p.grounded ? 0 : s.air + dt; const off = p.host || s.fast > 0.12 || s.air > 0.3 || flat(p.pos, s.from) > 2.6 || s.names.some((k) => !G[k]?.on || G[k].fear > 0 || (k === 'anole' ? G[k].mode !== 'lent' && !s.good : !G[k].group.visible || G[k].job !== s[k].job));
    if (off || s.gen.next().done) this.stop();
  }
  /** Over, one way or the other. Whoever carries the lizard lets go of it: it jumps back to her, or runs after her */
  stop() {
    const s = this.now, G = this.game, A = G.anole, p = G.player; if (!s) return; this.now = null; s.over = true; for (const f of s.ends) f(); if (p.gaze === s.eye) p.gaze = null; this.rest = rnd(...REST); this.calm = 0;
    if (s.names.includes('anole') && A.mode === 'lent') { if (A.on && !p.host && A.group.position.distanceTo(p.pos) < 1.6) { this.back = s.home(); this.back.s = s; } else A.down(); }
  }
}

// ---------------------------------------------------------------- who does what

/** Round her on a circle: the next step for somebody at `a`, closer to her where the camera is */
export const round = (s, a, dir, R, v) => { const c = s.game.camera.position, m = s.p.pos, w = Math.atan2(a.pos.x - m.x, a.pos.z - m.z) + dir * (0.85 / R), cx = c.x - m.x, cz = c.z - m.z, cd = Math.hypot(cx, cz) || 1, k = smooth(0.1, 0.8, (Math.sin(w) * cx + Math.cos(w) * cz) / cd), r = R + (clamp(cd - 1.5, 0.8, R) - R) * k; return a.f.walk(tmp.set(m.x + Math.sin(w) * r, a.pos.y, m.z + Math.cos(w) * r), v, s.dt, true); };
/** How far b is behind a on that circle, in radians */
const behind = (s, a, b, dir) => { const m = s.p.pos, w = (q) => Math.atan2(q.x - m.x, q.z - m.z), d = dir * (w(a.pos) - w(b.pos)); return ((d % (2 * PI)) + 2 * PI) % (2 * PI); };

/** A piece of a branch, as long as Kevin's back */
function stick() { const c = new THREE.CatmullRomCurve3([[-0.25, 0.006, 0], [-0.13, -0.006, 0.012], [0.02, 0.008, -0.004], [0.14, -0.004, 0.008], [0.26, 0.012, -0.012]].map((a) => new V(...a))), g = new THREE.TubeGeometry(c, 26, 0.0115, 9), q = g.attributes.position, col = []; for (let i = 0; i < q.count; i++) { const k = 0.82 + 0.3 * Math.abs(Math.sin(q.getX(i) * 61 + Math.sin(i) * 0.6)); col.push(0.23 * k, 0.15 * k, 0.09 * k); } g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 })); m.castShadow = true; return m; }

export const SCENES = {
  'pup+kevin': {
    /** He is after the pup, round and round her, until he has it. Then it is the other way about */
    *chase(s) {
      const { pup, kevin } = s, R = s.ring([1.55, 1.3]); if (!R) return; yield* s.all(s.bow(kevin, pup, 1), s.face(pup, s.eyeOf(kevin), 0.9)); woof(s.A, 0.5); kevin.f.dog.bark(); let dir = behind(s, pup, kevin, 1) < PI ? 1 : -1;
      for (const [prey, cat] of [[pup, kevin], [kevin, pup]]) {
        let v = 1.5, w = 0.8, t = 0, lost = 0; const long = rnd(3.4, 4.4), eye = s.eyeOf(prey); if (prey === pup) pup.f.yip(0.6);
        for (;;) {
          t += s.dt; const gap = behind(s, prey, cat, dir) * R, near = t > long ? 0.5 : prey === pup ? 0.95 : 0.85; v = damp(v, prey === pup ? 4.9 : 4.6, 3, s.dt); w = damp(w, clamp(v + (gap - near) * 2.2, 0.3, 7), 5, s.dt); const ok = round(s, prey, dir, R, v); round(s, cat, dir, R, w); lost = ok ? Math.max(0, lost - s.dt) : lost + s.dt; if (lost > 0.4) return;
          prey.is({ speed: v, lean: -dir * 0.13 * smooth(2, 5, v), wag: 0.3 }); cat.is({ speed: w, look: eye(), lean: -dir * 0.13 * smooth(2, 5, w), wag: 0.4, jaw: 0 }); s.see(prey.pos.clone().setY(prey.pos.y + 0.3)); if (t > long && gap < 0.62) break; if (t > long + 3) break; yield;
        }
        // Caught: a nudge from behind, and the other one turns round
        const a = s.eyeOf(cat), b = s.eyeOf(prey); let k = v; if (prey === pup) pup.f.yip(0.5); else woof(s.A, 0.5); yield* s.wait(0.35, () => { k = damp(k, 0, 9, s.dt); round(s, prey, dir, R, k); prey.is({ speed: k, look: a() }); cat.is({ look: b(), wag: 1 }); }); yield* s.all(s.face(prey, cat.pos, 0.6, { wag: 1 }), s.hop(cat, 0.12, 0.34, b()));
        yield* s.all(s.bow(prey, cat, rnd(0.7, 1.1)), s.bow(cat, prey, 0.7)); dir = -dir;
      }
      yield* s.all(s.wait(1.6, () => { kevin.is({ look: s.herEye, pant: 0.8, wag: 0.7 }); }), s.wait(1.6, () => pup.is({ pose: 'sit', look: s.herEye })));
    },
    /** He lies there and thinks of nothing, and his tail moves */
    *tail(s) {
      const { pup, kevin } = s, at = s.stage(1.25, 0.55); if (!at) return; const away = at.w + PI / 2 * (Math.random() < 0.5 ? 1 : -1), d = s.game.kevin.dog, tip = () => d.b.t5.localToWorld(tm2.set(0, 0, -0.03));
      const lair = () => new V(at.x - Math.sin(away) * 1.55, at.y, at.z - Math.cos(away) * 1.55); let place = lair(); if (pup.f.footing(place.x, place.z, at.y) === null) return; const ok = [0, 0];
      yield* s.all((function* () { ok[0] = yield* s.go(kevin, at, 2.2, { look: null }); const t = away; yield* s.wait(0.8, () => { kevin.yaw = dampAngle(kevin.yaw, t, 6, s.dt); kevin.is({}); }); yield* s.wait(1.4, () => { kevin.yaw = dampAngle(kevin.yaw, t, 6, s.dt); kevin.is({ pose: 'down', lying: true, wag: 0.55, look: null }); }); })(), (function* () { yield* s.wait(0.9); ok[1] = yield* s.go(pup, place, 1.7); yield* s.face(pup, s.eyeOf(kevin), 0.5); })()); if (!ok[0] || !ok[1]) return;
      const lie = () => kevin.is({ pose: 'down', lying: true, wag: 0.6, look: null });
      // Closer, on its belly
      const near = new V(); yield* s.wait(1.5, (t) => { const q = tip(); near.set(q.x - Math.sin(away) * 0.62, at.y, q.z - Math.cos(away) * 0.62); const k = flat(pup.pos, near) > 0.05 ? 0.55 : 0; if (k) pup.f.walk(near, k, s.dt, true); pup.is({ pose: 'crouch', speed: k, look: q.clone() }); lie(); s.see(pup.pos.clone().setY(at.y + 0.15)); });
      const goal = tip().clone(), yaw = to(pup.pos, goal); yield* s.wait(0.9, (t) => { pup.yaw = yaw + Math.sin(t * 24) * 0.07; const q = tip(); pup.is({ pose: 'crouch', look: q.clone() }); lie(); }); { const q = tip(); goal.set(q.x - Math.sin(yaw) * 0.07, at.y, q.z - Math.cos(yaw) * 0.07); }
      yield* s.all(s.leap(pup, goal, 0.42, 0.2, 'pounce'), s.wait(0.36, lie));
      // Got it. He looks round at who it is
      const who = s.eyeOf(pup); let head = 0; yield* s.wait(0.9, (t) => { const q = tip(); pup.is({ pose: 'crouch', look: q.clone() }); head = t; kevin.is({ pose: 'down', lying: true, wag: 0, look: who(), cock: 0.3 }); if (t < s.dt) { grumble(s.A, 0.5); } });
      yield* s.all((function* () { const back = pup.ahead(-0.75); if (pup.f.footing(back.x, back.z, at.y) !== null) yield* s.leap(pup, back, 0.4, 0.16, 'pounce', { back: true }); pup.f.yip(0.6); yield* s.bow(pup, kevin, 1.6); })(), (function* () { yield* s.wait(0.2, () => kevin.is({ look: who() })); yield* s.face(kevin, () => pup.pos, 0.9, { look: who(), wag: 0.8 }); yield* s.bow(kevin, pup, 0.9); })()); yield* s.all(s.hop(kevin, 0.13, 0.32, who()), s.hop(pup, 0.16, 0.34));
    },
    /** He fetches a stick, and both of them want it */
    *tug(s) {
      const { pup, kevin } = s, k = s.game.kevin, d = k.dog, at = s.stage(1.35, 0.6); let far = k.nook(k.pos, 2, 9) || k.nook(k.pos, 1, 9); if (!at || !far) return; let run = 0, lost = 0; const wait = () => pup.is({ pose: 'sit', look: s.eyeOf(kevin)() });
      for (let t = 0; t < 7 && (t < 0.6 || !k.unseen(kevin.pos)); t += s.dt) { if (flat(kevin.pos, far) < 0.12) far = k.nook(k.pos, 0.4, 9); if (!far) return; run = damp(run, 5, 4, s.dt); lost = k.walk(far, run, s.dt, true) ? 0 : lost + s.dt; if (lost > 0.4) return; kevin.is({ speed: run }); wait(); yield; } if (!k.unseen(kevin.pos)) return;
      // There lay one. He carries it across his mouth
      const m = stick(), L = s.game.level; m.visible = false; L.scene.add(m); const away = () => { L.scene.remove(m); m.geometry.dispose(); m.material.dispose(); };
      const mouth = (a, out) => (a === kevin ? d.b.head.localToWorld(out.set(0, -0.006, 0.108)) : s.game.pup.fox.b.head.localToWorld(out.set(...s.game.pup.coat.mouth))), a = new V(), b = new V(), hold = (x) => { mouth(x, a); (x === kevin ? d.b.head : s.game.pup.fox.b.head).getWorldQuaternion(m.quaternion); m.position.copy(a); }, both = () => { mouth(kevin, a); mouth(pup, b); m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(X.set(1, 0, 0), b.sub(a).normalize()); };
      const lay = () => { const g = L.physics.ground(m.position.x, m.position.z, m.position.y + 0.1).y; m.position.y = g + 0.012; e1.setFromQuaternion(m.quaternion); m.quaternion.setFromEuler(e1.set(0, e1.y, 0)); }; s.ends.push(() => { lay(); let n = 14; const tidy = () => { if (n-- > 0 && !k.unseen(m.position)) L.later ? L.later(4, tidy) : setTimeout(tidy, 4000); else away(); }; tidy(); });
      yield* s.wait(0.9, () => { kevin.is({ pose: 'sniff' }); wait(); }); m.visible = true; const x = Math.cos(at.w), z = -Math.sin(at.w), one = new V(at.x - x * 0.49, at.y, at.z - z * 0.49), two = new V(at.x + x * 0.32, at.y, at.z + z * 0.32); if (k.footing(one.x, one.z, at.y) === null || pup.f.footing(two.x, two.z, at.y) === null) return;
      const came = [0, 0]; yield* s.all((function* () { came[0] = yield* s.with(s.go(kevin, one, 3.6, { secs: 7, wag: 0.7, jaw: 0.35 }), () => hold(kevin)); })(), (function* () { yield* s.wait(1.1, wait); came[1] = yield* s.go(pup, two, 2.2); yield* s.face(pup, one, 0.4); })()); if (!came[0] || !came[1]) return;
      // The pup takes the other end
      const grip = new V(), axis = new V(x, 0, z); yield* s.wait(0.7, () => { kevin.yaw = dampAngle(kevin.yaw, Math.atan2(x, z), 8, s.dt); pup.yaw = dampAngle(pup.yaw, Math.atan2(-x, -z), 8, s.dt); kevin.is({ pose: 'bow', nose: grip.copy(kevin.pos).addScaledVector(axis, 0.47).setY(at.y + 0.235).clone(), jaw: 0.35, wag: 1 }); pup.is({ pose: 'crouch', look: mouth(kevin, new V()) }); hold(kevin); });
      const mid = new V().addVectors(kevin.pos, pup.pos).multiplyScalar(0.5), gap = flat(kevin.pos, pup.pos); let q = 0, n = 0; yield* s.wait(rnd(4.2, 5.4), (t, u) => {
        const was = q; q = 0.10 * Math.sin(t * 2.1) + 0.045 * Math.sin(t * 5.3 + 1) + 0.03 * Math.sin(t * 17) * smooth(0.4, 1, Math.sin(t * 2.1 + 1)); const v = (q - was) / Math.max(s.dt, 1e-3); kevin.pos.x = mid.x + axis.x * (q - gap / 2); kevin.pos.z = mid.z + axis.z * (q - gap / 2); pup.pos.x = mid.x + axis.x * (q + gap / 2); pup.pos.z = mid.z + axis.z * (q + gap / 2);
        kevin.is({ pose: 'bow', nose: grip.copy(kevin.pos).addScaledVector(axis, 0.46).setY(at.y + 0.21 + 0.02 * Math.sin(t * 9)).clone(), jaw: 0.4, wag: 1, lean: Math.sin(t * 8) * 0.04 }); pup.is({ pose: Math.abs(v) > 0.25 ? 'play' : 'crouch', look: mouth(kevin, new V()), lean: Math.sin(t * 11) * 0.09 }); both(); s.see(m.position); if ((n -= s.dt) < 0) { n = rnd(0.7, 1.3); if (Math.random() < 0.5) grumble(s.A, 0.55); else pup.f.whine(0.6); }
      });
      // He lets go, and the pup sits down with it
      const back = pup.pos.clone().addScaledVector(axis, 0.34); if (pup.f.footing(back.x, back.z, at.y) === null) back.copy(pup.pos); const p0 = pup.pos.clone(); yield* s.wait(1.5, (t) => { const e = smooth(0, 0.35, t); pup.pos.lerpVectors(p0, back, e); pup.is({ pose: t < 0.12 ? 'crouch' : 'sit', look: s.eyeOf(kevin)() }); kevin.is({ pose: t < 0.5 ? 'bow' : 'stand', look: s.eyeOf(pup)(), wag: 0.8, cock: t > 0.6 ? 0.4 : 0 }); hold(pup); });
      // It is so proud that it has to show it round, and then it has forgotten about it
      const R = s.ring([1.5, 1.2]); if (R) { const dir = Math.sign(wrapAngle(pup.yaw - to(s.p.pos, pup.pos))) || 1; let v = 0; yield* s.wait(2.6, () => { v = damp(v, 2.3, 4, s.dt); round(s, pup, dir, R, v); pup.is({ speed: v }); hold(pup); kevin.turn(pup.pos, 5); kevin.is({ look: s.eyeOf(pup)(), wag: 0.7 }); }); } yield* s.wait(0.5, () => { pup.is({ look: m.position }); hold(pup); });
    },
    /** Tired. Kevin rolls up, and the pup finds the warm side */
    *heap(s) {
      const { pup, kevin, p } = s, at = s.stage(0.95, 0.4); if (!at) return; const c = s.game.camera.position, yaw = to(at, c) - PI / 2 + rnd(-0.5, 0.5); /* he curls to his left, and that side is the one to be seen */ if (!(yield* s.go(kevin, at, 1.6))) return; yield* s.wait(1.7, (t) => { kevin.yaw = dampAngle(kevin.yaw, yaw + (1 - smooth(0, 1.5, t)) * 5, 5, s.dt); kevin.is({ speed: 0.5 }); pup.turn(kevin.pos, 5); pup.is({ pose: 'sit', look: s.eyeOf(kevin)() }); }); sigh(s.A);
      const lie = () => kevin.is({ pose: 'sleep', lying: true, eyes: 0 }); yield* s.wait(1.2, () => { lie(); pup.turn(kevin.pos, 5); pup.is({ pose: 'sit', look: s.eyeOf(kevin)() }); }); const bed = new V(at.x + Math.sin(yaw + PI / 2) * HEAP, at.y, at.z + Math.cos(yaw + PI / 2) * HEAP); if (flat(bed, p.pos) < 0.45 || pup.f.footing(bed.x, bed.z, at.y) === null) return;
      if (!(yield* s.with(s.go(pup, bed, 1.1), lie))) return; const face = yaw + 0.25; yield* s.wait(1.3, (t) => { pup.yaw = dampAngle(pup.yaw, face + (1 - smooth(0, 1.1, t)) * 5.5, 7, s.dt); pup.is({ speed: 0.5 }); lie(); });
      const long = rnd(15, 24); let sighed = false; yield* s.wait(long, (t) => { pup.yaw = dampAngle(pup.yaw, face, 5, s.dt); pup.is({ pose: 'sleep', lying: true }); lie(); if (!sighed && t > 2) { sighed = true; pup.f.whine(0.3); } }); yield* s.wait(1.4, (t) => { pup.is({ look: s.herEye }); kevin.is({ pose: t < 0.6 ? 'down' : 'stand', lying: t < 0.6, look: s.eyeOf(pup)(), wag: 0.4 }); });
    },
  },
  'pup+anole': {
    /** It comes creeping up on its belly. The lizard is a tenth as big and does not move, and then it opens its fan */
    *stalk(s) {
      const { pup, anole, game } = s; if (!WARM.includes(game.level.id) || (game.level.indoors?.(s.p.pos) || 0) > 0.1) return; const at = s.stage(0.95, 0.35); if (!at) return; const dir = at.w + PI / 2 * (Math.random() < 0.5 ? 1 : -1); let start = null; for (const k of [1, -1]) { const q = new V(at.x + Math.sin(dir) * 1.5 * k, at.y, at.z + Math.cos(dir) * 1.5 * k); if (pup.f.footing(q.x, q.z, at.y) !== null && pup.f.open(q, at)) { start = q; break; } } if (!start) return;
      const L = { p: new V(), q: new Q() }, face = to(at, start); L.p.set(at.x, game.level.physics.ground(at.x, at.z, at.y + 0.2).y, at.z); L.q.setFromAxisAngle(UP, face + 0.9); yield* s.fly(() => L, 0.5, 0.16); anole.pos.copy(L.p); anole.yaw = face + 0.9; anole.n.copy(UP); let turn = 0.9; const sun = (o = {}) => { const h = anole.how; h.v = h.cling = h.bend = h.curl = h.gape = h.nod = h.fan = 0; h.flat = 0; h.doze = false; Object.assign(h, o); anole.yaw = face + turn; anole.stand(s.dt, h); }, eye = () => anole.group.position;
      const ok = { v: 0 }; yield* s.all((function* () { ok.v = yield* s.go(pup, start, 1.6); yield* s.face(pup, at, 0.5); })(), s.wait(1.8, () => sun({ flat: 1 }))); if (!ok.v) return;
      for (let t = 0; t < 7; t += s.dt) { const d = flat(pup.pos, at), hold = Math.sin(t * 2.4) < -0.35, v = hold ? 0 : 0.42; if (d < 0.36) break; if (v) pup.f.walk(at, v, s.dt, true); pup.is({ pose: 'crouch', speed: v, look: eye() }); turn = damp(turn, d < 0.8 ? 0 : 0.9, 4, s.dt); sun({ flat: d < 0.8 ? 0 : 1, look: d < 0.8 ? 0 : -0.8 }); s.see(eye()); yield; }
      yield* s.wait(LONG, (t) => { turn = damp(turn, 0, 6, s.dt); sun({ nod: nod(t), fan: fan(t), gape: t > 0.7 && t < 1.2 ? 0.6 : 0 }); pup.is({ pose: t < 0.9 ? 'crouch' : 'sit', look: eye() }); if (t >= 0.8 && t - s.dt < 0.8) pup.f.whine(0.5); }); yield* s.wait(1.4, () => { sun({}); pup.is({ pose: 'sit', look: eye() }); });
      // A sniff, carefully
      yield* s.wait(1.1, (t) => { sun({ look: 0 }); pup.is({ pose: 'crouch', look: eye() }); if (t < s.dt) sniffs(s.A, 0.6, 3); }); yield* s.all(s.fly(() => s.her(), 0.5, 0.2), s.wait(0.5, () => pup.is({ pose: 'sit', look: s.herEye }))); s.release(); yield* s.wait(0.8, () => pup.is({ pose: 'sit', look: s.herEye }));
    },
    /** The pup has a passenger, and walks as if it carried an egg */
    *hat(s) {
      const { pup } = s, k = s.side(pup, 0.42, 0.1); if (!k) return; if (!(yield* s.go(pup, () => s.beside(k, 0.44, 0.06), 1.4, { near: 0.09 }))) return; yield* s.wait(0.9, () => { pup.yaw = dampAngle(pup.yaw, s.p.yaw + k * 0.25, 7, s.dt); pup.is({ look: s.anole.group.position }); s.put(s.her(), { look: k }); }); const head = s.game.pup.fox.b.head, [cx, cy, cz] = s.game.pup.coat.crown || CROWN.pup, top = () => s.on(head, [cx, cy, cz - 0.03]);
      const still = (o = {}) => pup.is({ look: pup.ahead(2).setY(pup.pos.y + 0.32), ...o }); yield* s.all(s.fly(top, 0.36, 0.09), s.wait(0.36, () => still())); yield* s.all(s.stay(top, 1.2, { look: 0.4 }), s.wait(1.2, () => still()));
      const R = s.ring([0.95, 1.15]), dir = -k; let v = 0, turned = 0; if (R) yield* s.wait(6, () => { v = damp(v, turned > 4.6 ? 0 : 0.62, 4, s.dt); const w = to(s.p.pos, pup.pos); round(s, pup, dir, R, v); turned += Math.abs(wrapAngle(to(s.p.pos, pup.pos) - w)); still({ speed: v }); s.put(top(), { look: Math.sin(turned * 3) * 0.6 }); s.see(s.anole.group.position); });
      yield* s.all(s.greet(top), s.wait(LONG, () => still({}))); yield* s.with(s.go(pup, () => s.beside(k, 0.46, 0.06), 0.7, { near: 0.12 }), () => s.put(top())); yield* s.home(); yield* s.hop(pup, 0.12, 0.34);
    },
    /** One goes up and down on its arms, that is how lizards say hello. The other one thinks that this is a dance */
    *dance(s) {
      const { pup, anole } = s, c = s.p.yaw, find = [0.6, -0.6, 1.1, -1.1, 0].map((a) => new V(s.p.pos.x + Math.sin(c + a) * 0.85, s.p.pos.y, s.p.pos.z + Math.cos(c + a) * 0.85)).find((q) => pup.f.footing(q.x, q.z, q.y) !== null); if (!find) return; if (!(yield* s.go(pup, find, 1.6))) return; const seat = () => s.her(), eye = () => anole.group.position; yield* s.all(s.face(pup, s.p.pos, 0.5), s.stay(seat, 0.5, { look: 0 }));
      for (const big of [0, 1]) { const watch = (function* () { yield* s.wait(LONG, (t) => { pup.turn(s.p.pos, 6); pup.is({ pose: 'sit', look: eye() }); }); })(); yield* s.all(s.greet(seat), watch); yield* s.all(s.stay(seat, LONG + 0.2, { look: 0 }), (function* () { yield* s.wait(LONG + 0.2, (t) => { const n = nod(t); pup.turn(s.p.pos, 6); pup.is({ pose: n > 0.05 ? 'pounce' : 'stand', free: n > 0.05, up: n * (0.07 + big * 0.05), look: eye() }); if (t > 1.6 && t - s.dt <= 1.6) pup.f.yip(0.45); }); })()); }
      yield* s.stay(seat, 0.4, {}); s.release(); anole.bow(); pup.f.yip(0.5); yield* s.hop(pup, 0.22, 0.42);
    },
    /** It has rolled up beside her. Fur is warmer than any stone */
    *stove(s) {
      const { pup, anole } = s, k = s.side(pup, 0.46); if (!k) return; const bed = s.beside(k, 0.46, 0); if (!(yield* s.go(pup, bed, 1.2))) return; const y = s.p.yaw + k * PI / 2; yield* s.all(s.stay(() => s.her(), 1.4, { look: k * 0.8 }), s.wait(1.4, (t) => { pup.yaw = dampAngle(pup.yaw, y + (1 - smooth(0, 1.2, t)) * 5, 6, s.dt); pup.is({ speed: 0.5 }); })); const lie = () => pup.is({ pose: 'sleep', lying: true }); yield* s.all(s.stay(() => s.her(), 1.6, { look: k * 0.8 }), s.wait(1.6, lie)); const b = s.game.pup.fox.b, top = () => s.on(b.waist, (s.game.pup.coat.back || BACK.pup), -0.5);
      yield* s.all(s.fly(top, 0.42, 0.1), s.wait(0.42, lie)); const cold = !WARM.includes(s.game.level.id); yield* s.all(s.stay(top, rnd(13, 20), (t) => ({ flat: smooth(0.5, 2, t), cling: 0.55, curl: 2.6, doze: t > 5, look: t > 5 ? 0 : anole.how.look, dark: (cold ? 0.85 : 0) * (1 - smooth(1, 9, t) * 0.7) })), s.wait(13, lie)); yield* s.all(s.stay(top, 0.8, { look: -0.6 }), s.wait(0.8, lie)); yield* s.home(); yield* s.wait(1, () => pup.is({ pose: 'sit', look: s.herEye }));
    },
  },
  'anole+kevin': {
    /** He only wants to know what that is. It walks up his nose and sits down between his ears, and now he must not move */
    *nose(s) {
      const { kevin, anole } = s, d = s.game.kevin.dog, H = d.b.head, k = s.side(kevin, 0.62, 0.02); if (!k) return; const place = () => s.beside(k, 0.655, 0.02); if (!(yield* s.go(kevin, place, 2, { near: 0.08, look: null }))) return; const seat = () => s.her(), aim = new V(), at = () => aim.copy(anole.group.position).addScaledVector(X.set(Math.cos(s.p.yaw) * k, 0, -Math.sin(s.p.yaw) * k), 0.055).setY(anole.group.position.y + 0.012).clone();
      yield* s.all(s.face(kevin, () => s.p.pos, 0.6, { wag: 0.5 }), s.stay(seat, 0.6, { look: k * 0.9 })); yield* s.all(s.stay(seat, 2.2, (t) => ({ look: k, tilt: 0.25, flat: 0 })), s.wait(2.2, (t) => { kevin.turn(s.p.pos, 6); kevin.is({ nose: at(), wag: 0.4 }); if (t >= 0.7 && t - s.dt < 0.7) sniffs(s.A, 0.8, 4); }));
      // Up the bridge of his nose, over the forehead, and once round at the top
      const freeze = (o = {}) => kevin.is({ quiet: true, wag: 0, look: null, cock: 0, ...o }), P = FACE, path = (u) => { const f = clamp(u) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(f)), g = f - i, a = P[i], b = P[i + 1]; return [0, lerp(a[0], b[0], g), lerp(a[1], b[1], g), Math.atan2(b[0] - a[0], a[1] - b[1])]; }; let turn = PI, dip = -path(0)[3], hold = aim.clone();
      const way = (u) => { const [x, y, z, r] = path(u); dip = damp(dip, -r, 10, s.dt); return s.on(H, [x, y, z], PI, dip); }; yield* s.all(s.fly(() => way(0), 0.3, 0.05), s.wait(0.3, () => kevin.is({ nose: hold, wag: 0, quiet: true, cross: 1 }))); yield* s.wait(1.5, (t, u) => { kevin.is({ nose: u < 0.4 ? hold : null, quiet: true, wag: 0, cock: 0, cross: 1 }); s.put(way(u), { v: 0.5, cling: 0.6 }); }); const top = () => s.on(H, CROWN.kevin, turn);
      yield* s.wait(0.6, (t, u) => { freeze({ cross: 1 }); turn = PI * (1 - smooth(0, 1, u)); s.put(top(), { v: 0.25 }); }); turn = 0; const up = () => freeze({ look: kevin.ahead(0.9).setY(kevin.pos.y + 0.74) }); yield* s.all(s.stay(top, 2.2, { look: 0.5 }), s.wait(2.2, (t) => { up(); kevin.h.cross = t < 1.2 ? 1 : 0; })); yield* s.all(s.greet(top), s.wait(LONG, up)); huff(s.A, 0.5, true); yield* s.all(s.stay(top, 2, (t) => ({ look: Math.sin(t * 2) * 0.6 })), s.wait(2, () => freeze({ pose: 'sit', look: s.herEye, wag: 0.25 }))); yield* s.stay(top, 0.6, {});
      yield* s.all(s.home(), s.wait(0.36, () => freeze({ pose: 'sit' }))); d.shake(); yield* s.wait(1.3, () => kevin.is({ look: s.herEye, wag: 0.8 }));
    },
    /** His coat is as good as a bed. It goes in, and only the head looks out */
    *coat(s) {
      const { kevin, anole } = s, d = s.game.kevin.dog, B = d.b.body, k = s.side(kevin, 0.48); if (!k) return; const bed = s.beside(k, 0.495, -0.02); if (!(yield* s.go(kevin, bed, 1.8))) return; const seat = () => s.her(), lie = (o = {}) => { kevin.yaw = dampAngle(kevin.yaw, s.p.yaw, 4, s.dt); kevin.is({ pose: 'down', lying: true, wag: 0.1, look: null, quiet: true, ...o }); }; yield* s.all(s.stay(seat, 1, { look: k * 0.5 }), s.wait(1, () => { kevin.yaw = dampAngle(kevin.yaw, s.p.yaw, 5, s.dt); kevin.is({}); })); yield* s.all(s.stay(seat, 1.7, { look: k * 0.9 }), s.wait(1.7, () => lie()));
      let deep = 0; const [x, y, z] = BACK.kevin, top = () => s.on(B, [x, y - deep * 0.022, z - deep * 0.004], 0, -0.3 * deep), cold = !WARM.includes(s.game.level.id); yield* s.all(s.fly(top, 0.42, 0.1), s.wait(0.42, () => lie())); yield* s.all(s.stay(top, 1.1, (t) => ({ look: Math.sin(t * 5) * 0.4 })), s.wait(1.1, () => lie({ look: anole.group.position })));
      yield* s.all(s.stay(top, 1.8, (t, u) => { deep = smooth(0, 1, u); return { v: 0.35 * (1 - u), curl: 0.3 * Math.sin(t * 9) }; }), s.wait(1.8, () => lie({ look: anole.group.position }))); deep = 1; sigh(s.A); const long = rnd(14, 22); yield* s.all(s.stay(top, long, (t) => ({ doze: t > 4, look: t > 4 ? 0.15 : 0.5, tilt: t > 4 ? -0.1 : 0.2, dark: (cold ? 0.85 : 0) * (1 - smooth(1, 9, t) * 0.8) })), s.wait(long, (t) => lie({ pose: t > 2.5 ? 'chin' : 'down', eyes: clamp(1 - (t - 4) / 3) })));
      yield* s.all(s.stay(top, 1.2, (t, u) => { deep = 1 - smooth(0, 1, u); return { v: 0.3, look: 0.3 }; }), s.wait(1.2, () => lie({ pose: 'down' }))); yield* s.all(s.home(), s.wait(0.36, () => lie())); yield* s.wait(0.8, () => lie({ look: s.herEye, wag: 0.5, quiet: false }));
    },
    /** Too loud. It turns dark and makes itself flat, until he has understood */
    *loud(s) {
      const { kevin, anole } = s, c = s.cam, spot = [2.4, -2.4, 1.8, -1.8, 1.2, -1.2].map((a) => new V(s.p.pos.x + Math.sin(c + a) * 1.15, s.p.pos.y, s.p.pos.z + Math.cos(c + a) * 1.15)).find((q) => kevin.f.footing(q.x, q.z, q.y) !== null); if (!spot) return; if (!(yield* s.go(kevin, spot, 2.4))) return; const seat = () => s.her(), eye = () => anole.group.position, side = () => clamp(wrapAngle(to(s.p.pos, kevin.pos) - s.p.yaw), -1, 1); let dark = anole.how.dark || 0; const base = dark, d = kevin.f.dog;
      const near = (o) => { kevin.turn(s.p.pos, 7); kevin.is({ look: eye(), ...o }); }; yield* s.all(s.stay(seat, 0.6, () => ({ look: side() })), s.wait(0.6, () => near({ wag: 1 }))); let said = 0; yield* s.all(s.stay(seat, 2.4, (t) => { dark = damp(dark, t > 0.5 ? 1 : base, 3, s.dt); return { look: side(), flat: 1, tilt: t > 0.5 ? -0.3 : 0.2, dark, gape: t > 0.5 && t < 1.4 ? 0.7 : 0 }; }), s.wait(2.4, (t) => { near({ pose: 'bow', wag: 1 }); if (said < 2 && t > 0.45 + said * 1.05) { said++; woof(s.A, 0.55); d.bark(); } }));
      yield* s.all(s.stay(seat, 1.2, () => ({ look: side(), flat: 1, tilt: -0.3, dark: 1 })), s.wait(1.2, () => near({ wag: 0.2, cock: 0.42 }))); yield* s.all(s.stay(seat, 3.4, (t) => { dark = damp(dark, t > 1.4 ? base : 1, 0.9, s.dt); return { look: side(), flat: 1 - smooth(1.5, 3, t), dark }; }), s.wait(3.4, (t) => near({ pose: t < 1 ? 'down' : 'chin', lying: true, wag: 0.05 }))); yield* s.all(s.greet(seat), s.wait(LONG, (t) => near({ pose: 'chin', lying: true, wag: t > 1 ? 0.35 : 0.05 })));
      yield* s.all(s.stay(seat, 0.9, () => ({ look: side() })), s.wait(0.9, () => near({ pose: 'down', lying: true, wag: 0.8 }))); s.release();
    },
  },
};
/** Places on them for the lizard: above the bone, in the measures of the body. The crown between the ears, the back, and the way up Kevin's face from the tip of his nose: [up, forward] */
export const CROWN = { pup: [0, 0.062, 0.0], kevin: [0, 0.118, 0.012] }, BACK = { pup: [0, 0.088, 0.0], kevin: [0, 0.105, -0.075] }, FACE = [[0.044, 0.136], [0.056, 0.108], [0.066, 0.086], [0.096, 0.066], [0.116, 0.04], [0.118, 0.012]], HEAP = 0.36;
