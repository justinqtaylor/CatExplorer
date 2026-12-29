import * as THREE from 'three';
import { clamp, damp, dampAngle, smooth, wrapAngle } from '../../core/util.js';
import { DECK } from './plan.js';
import { place } from './furnish.js';
import { shade } from './keeps.js';

// The glass marble. It has been lying under the sink for a long time, and the lizard is the only one on board who fits through the grille. He carries it in his mouth until they come to the girl with the book: next to her on the floor stands the lid of a jar, and it is empty.
// co_marb he has it, co_give it lies in the lid. The scenes are in the list of company.js.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, UP = new V(0, 1, 0), v = new V(), w = new V(), X = new V(), m4 = new THREE.Matrix4(), spin = new Q(), flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), to = (p, q) => Math.atan2(q.x - p.x, q.z - p.z);
/** Has this moment of a scene just come? */
const now = (s, t, at) => t >= at && t - s.dt < at;
const SIDE = -2, R = 0.012, FLOOR = DECK.commons.y;
/** A place in the galley: so far out of the front of the cupboards, so far along them, so high */
const at = (out, along = 0, y = 0, o = new V()) => { const p = place([SIDE, 11.89 - out, along], 'commons', y); return o.set(p.x, p.y, p.z); }, OUT = at(1).sub(at(0)).normalize(), ALONG = at(0, 1).sub(at(0)).normalize();
/** The two grilles in the doors under the sink. In both of them the slat in the middle is missing: how high the gap is, and how wide */
const GAPS = [-0.675, -1.125], SILL = 0.298, GAP = 0.040, WIDE = 0.219;
/** How he lies there: with his belly to `up`, looking to `on` */
const lies = (up, on, out = new Q()) => out.setFromRotationMatrix(m4.makeBasis(X.crossVectors(up, on), up, on)), CLIMB = lies(OUT, UP), IN = lies(UP, OUT.clone().negate()), OUTWARD = lies(UP, OUT);
/** Where the lid stands, as the girl sees it: to her right, and in front of her */
const LID = [-0.36, 0.30], RIM = 0.038;

function lid() {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x9b8346, roughness: 0.42, metalness: 0.6, envMapIntensity: 0.6, side: THREE.DoubleSide }), o = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.0012], [RIM - 0.002, 0.0012], [RIM, 0.003], [RIM, 0.0125], [RIM + 0.0008, 0.0138], [RIM + 0.0018, 0.0128], [RIM + 0.0018, 0.002], [RIM, 0], [0, 0]].map((p) => new THREE.Vector2(...p)), 44), m), s = shade(RIM * 0.75, RIM * 0.75, 0.035, 0.6); o.userData.noWall = true; s.rotation.x = -PI / 2; s.position.y = 0.002; g.add(o, s); g.shade = s; return g;
}
/** Dark green glass with a white and a blue thread in it */
function marble() {
  const c = document.createElement('canvas'), W = (c.width = 256), H = (c.height = 128), x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, H); for (const [k, q] of [[0, '#0b2f2c'], [0.5, '#1d6a5c'], [1, '#0b2f2c']]) g.addColorStop(k, q); x.fillStyle = g; x.fillRect(0, 0, W, H); x.lineCap = 'round';
  for (const [y0, l, q] of [[30, 13, '#dfeee6'], [44, 8, '#2f6fd0'], [94, 11, '#e6efe6'], [82, 6, '#e0a03a']]) { x.strokeStyle = q; x.lineWidth = l; for (const e of [-W, 0, W]) { x.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, y = y0 + 15 * Math.sin(u * 2 * PI + y0); i ? x.lineTo(e + u * W, y) : x.moveTo(e + u * W, y); } x.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; const o = new THREE.Mesh(new THREE.SphereGeometry(R, 28, 18), new THREE.MeshStandardMaterial({ map: t, roughness: 0.04, envMapIntensity: 1.5 })); o.userData.noWall = true; o.name = 'marble'; return o;
}

/** What he does on board by himself. C is the Company */
export class Lizard {
  constructor(s, C) {
    this.s = s; this.A = C.game.anole; this.p = C.cat; this.L = C.level; this.rides = true; this.off = this.gone = false; this.f = { p: new V(), q: new Q() }; this.eye = new V(); s.ends.push(() => this.over());
  }
  how(o) { return { v: 0, cling: 0, flat: 0, bend: 0, curl: 0, gape: 0, nod: 0, fan: 0, doze: false, look: 0, tilt: 0, dark: 0.4, ...o }; }
  /** In every picture: as long as he is on her he goes where she goes */
  each() { if (this.rides && this.A.mode === 'lent') this.s.put(this.s.her(), this.pose || {}); }
  at() { return this.eye.copy(this.A.group.position).setY(this.A.group.position.y + 0.02); }
  *stays(secs, o) { yield* this.s.wait(secs, (t) => { this.pose = o(t); }); this.pose = null; }
  /** Stands on the floor for a while */
  *stands(secs, o, yaw) { const { A, s } = this; for (let t = 0; t < secs; t += s.dt) { A.v = 0; if (yaw != null) A.yaw = dampAngle(A.yaw, yaw, 11, s.dt); A.stand(s.dt, this.how(o(t))); yield; } }
  /** From her back to the floor, on the side where q is */
  *down(q) {
    const { A, p, s, L } = this, a = to(p.pos, q); let at = null; for (const k of [0, 0.6, -0.6, 1.1, -1.1, 1.6, -1.6]) { const x = p.pos.x + Math.sin(a + k) * 0.43, z = p.pos.z + Math.cos(a + k) * 0.43, y = L.physics.ground(x, z, p.pos.y + 0.2).y; if (Math.abs(y - p.pos.y) < 0.12 && !L.physics.solid(x, y + 0.12, z, 0.05)) { at = new V(x, y, z); break; } } if (!at) return false;
    this.rides = false; const f = { p: at, q: new Q().setFromAxisAngle(UP, a) }; yield* s.fly(() => f, 0.42, 0.06); A.pos.copy(at); A.yaw = a; A.v = 0; A.n.copy(UP); this.off = true; return true;
  }
  *runs(q, speed, near, secs = 5) { const { A, s } = this; let lost = 0; for (let t = 0; t < secs; t += s.dt) { if (flat(A.pos, q) < near) return true; lost = A.walk(q, speed, s.dt) ? 0 : lost + s.dt; if (lost > 0.6) return false; A.stand(s.dt, this.how({ v: A.v })); yield; } return false; }
  /** From one place on the wall to the next */
  *moves(p1, q1, secs, o = {}) { const f = this.f, p0 = this.A.group.position.clone(), q0 = this.A.group.quaternion.clone(), v0 = p0.distanceTo(p1) / secs; yield* this.s.wait(secs, (t, u) => { f.p.lerpVectors(p0, p1, u); f.q.slerpQuaternions(q0, q1, smooth(0, 1, u)); this.s.put(f, { cling: 0.7, v: v0, ...o }); }); }
  *holds(secs, o) { const f = this.f; f.p.copy(this.A.group.position); f.q.copy(this.A.group.quaternion); yield* this.s.stay(() => f, secs, o); }
  *home() {
    const { A, p, s } = this, side = Math.sign(wrapAngle(to(p.pos, A.pos) - p.yaw)) || 1, foot = v.set(p.pos.x + Math.sin(p.yaw + side * 1.5) * 0.34, p.pos.y, p.pos.z + Math.cos(p.yaw + side * 1.5) * 0.34).clone(); if (!(yield* this.runs(foot, 2, 0.1, 3))) return; yield* s.fly(() => s.her(), 0.34, 0.08); A.ride(); this.off = false;
  }
  over() { const { A, p } = this; if (A.mode !== 'lent') return; if (this.gone) { A.pos.copy(this.gone); } if (!this.off || !A.on || p.host || flat(A.pos, p.pos) < 0.2) A.ride(); else A.down(); }
}

const inCommons = (p) => Math.abs(p.pos.y - FLOOR) < 0.3 && p.grounded && p.speed < 4;
/** There is something round behind the grille */
const grille = {
  id: 'co_marb', who: 'anole', far: 4.5, leash: 9, rest: 30,
  ready(C, p, A) {
    if (C.game.noted('co_marb') || !inCommons(p) || !C.calm(34)) return null; const near = at(0.5, (GAPS[0] + GAPS[1]) / 2); if (flat(p.pos, near) > 2.3) return null; const c = C.game.camera; for (const i of flat(p.pos, at(0.3, GAPS[0], 0, v)) < flat(p.pos, at(0.3, GAPS[1], 0, w)) ? [0, 1] : [1, 0]) { const a = at(0.02, GAPS[i], SILL), b = at(0.02, GAPS[1 - i], SILL); if (![a, b].every((q) => flat(q, p.pos) > 0.45 && !A.unseen(q) && w.copy(c.position).sub(q).dot(OUT) > 0.25)) continue; return { pos: at(0.3, GAPS[i]), i }; } return null;
  },
  *play(s, { i }, C) {
    const M = C.marble, Z = new Lizard(s, C), G = C.game, S = s.A, tap = C.level.sound, a0 = GAPS[i], a1 = GAPS[1 - i], door = at(0.05, a0, SILL + 0.02), other = at(0.05, a1, SILL + 0.02), foot = at(0.12, a0); let eye = door; s.each = () => { C.guard(s); Z.each(); s.see(eye); }; s.ends.push(() => { if (!G.noted('co_marb')) M.hide(); });
    // He has seen something. Down, across the floor and up the door
    yield* Z.stays(1.3, (t) => ({ look: 0.7 * Math.sign(wrapAngle(to(C.cat.pos, door) - C.cat.yaw)) * smooth(0, 0.2, t), tilt: 0.35, nod: t > 0.8 ? Math.max(0, Math.sin((t - 0.8) * 12)) : 0 })); eye = Z.at(); if (!(yield* Z.down(foot))) return; const g = Z.runs(foot, 1.7, 0.04); if (!(yield* s.with(g, () => (eye = Z.at())))) return; const watch = (g) => s.with(g, () => (eye = Z.at())); yield* watch(Z.stands(0.5, () => ({ tilt: 0.6 }), to(foot, door)));
    yield* watch(Z.moves(at(0.02, a0, 0.05), CLIMB, 0.2)); yield* watch(Z.moves(at(0.012, a0, SILL - 0.13), CLIMB, 0.22)); yield* watch(Z.holds(0.7, (t) => ({ cling: 1, tilt: 0.2, look: t > 0.3 ? 0.3 : -0.3 })));
    // It is narrow, but not for him
    S.hiss({ f0: 1500, f1: 900, t: 0.2, g: 0.03, q: 0.8 }); yield* watch(Z.moves(at(0.075, a0, SILL + 0.004), IN, 0.3)); yield* watch(Z.moves(at(-0.47, a0, SILL + 0.002), IN, 0.6)); Z.gone = at(0.2, a0); eye = door.clone(); /* he is behind the door, and does not have to be made invisible */
    // One can hear where he is
    yield* s.wait(3.4, (t) => { for (const k of [0.3, 0.5, 0.95, 1.1, 2.7]) if (now(s, t, k)) S.hiss({ f0: 1900, f1: 2500, t: 0.07, g: 0.035, q: 2.4 }); if (now(s, t, 1.45)) { S.tone({ f: 2350, f1: 2320, t: 0.12, g: 0.035, a: 0.002 }); tap.tap(); } if (now(s, t, 1.75)) S.hiss({ f0: 520, f1: 640, t: 1.1, g: 0.045, q: 3 }); eye.lerpVectors(door, other, smooth(1.6, 2.9, t)); });
    // And out it comes, on the other side
    const sill = at(-0.05, a1, SILL + R), edge = at(0.004, a1, SILL + R); M.show(sill); yield* s.wait(1.5, (t) => { const u = t < 0.45 ? smooth(0, 0.45, t) * 0.7 : t < 0.8 ? 0.7 - 0.35 * smooth(0.45, 0.8, t) : 0.35 + 0.65 * smooth(1.0, 1.5, t); M.roll(v.lerpVectors(sill, edge, u)); eye = M.o.position; if (now(s, t, 0.8)) S.hiss({ f0: 1900, f1: 2500, t: 0.07, g: 0.03, q: 2.4 }); });
    M.falls(Math.sign(a0 - a1)); Z.gone = at(0.2, a1); Z.f.p.copy(at(-0.13, a1, SILL + 0.002)); Z.f.q.copy(OUTWARD); s.put(Z.f, { cling: 0.7 }); yield* Z.moves(at(-0.045, a1, SILL + 0.002), OUTWARD, 0.35); yield* s.wait(1.5, (t) => s.put(Z.f, { cling: 1, look: Math.sin(t * 4) * 0.5, tilt: -0.5 })); while (!M.still) { s.put(Z.f, { cling: 1, tilt: -0.5 }); yield; }
    // It is his, he has found it
    eye = Z.at(); yield* watch(Z.moves(at(0.09, a1, SILL + 0.01), OUTWARD, 0.25)); const q = M.o.position, land = at(0.16, a1 - Math.sign(q.clone().sub(at(0.18, a1)).dot(ALONG) || 1) * 0.12); land.y = FLOOR; const l = { p: land, q: new Q().setFromAxisAngle(UP, to(land, q)) }; yield* watch(s.fly(() => l, 0.32, 0.05)); Z.gone = false; Z.off = true; const A = Z.A; A.pos.copy(land); A.yaw = to(land, q); A.v = 0; A.n.copy(UP);
    if (!(yield* watch(Z.runs(v.copy(q).setY(FLOOR).clone(), 1.2, 0.145)))) return; yield* watch(Z.stands(0.7, (t) => ({ tilt: -0.5, look: Math.sin(t * 7) * 0.35 }), to(A.pos, q))); yield* watch(Z.stands(0.35, (t) => ({ tilt: -0.9, gape: smooth(0, 0.25, t) }), to(A.pos, q))); M.take(); S.tone({ f: 2100, f1: 2080, t: 0.08, g: 0.03, a: 0.002 });
    C.won(2, 'A glass marble', A.pos); C.level.log.began('ship:marb'); G.hud.hint('A glass marble. It must have rolled in there a long time ago', 5); yield* watch(Z.stands(0.9, (t) => ({ tilt: 0.5, nod: Math.max(0, Math.sin(t * 10)) }), to(A.pos, C.cat.pos))); yield* watch(Z.home());
  },
};

/** The lid is just the right size */
const give = {
  id: 'co_give', who: 'anole', far: 4.5, leash: 9, rest: 30,
  ready(C, p, A) {
    const S = C.crew.juno, M = C.marble; if (!C.game.noted('co_marb') || C.game.noted('co_give') || !inCommons(p) || !C.listens(S, 5) || flat(S.f.pos, M.seat) > 0.1) return null; const d = flat(p.pos, M.lid.position); if (d < 0.5 || d > 2.7 || A.unseen(M.lid.position)) return null; return { pos: M.lid.position.clone() };
  },
  *play(s, { pos }, C) {
    const M = C.marble, S = C.crew.juno, Z = new Lizard(s, C), A = Z.A, G = C.game; let eye = pos; s.ends.push(() => { if (!G.noted('co_give')) M.take(true); }); s.each = () => { C.guard(s); Z.each(); s.see(eye); }; const watch = (g) => s.with(g, () => (eye = Z.at()));
    yield* Z.stays(1.0, (t) => ({ tilt: 0.35, look: 0.7 * Math.sign(wrapAngle(to(C.cat.pos, pos) - C.cat.yaw)) * smooth(0, 0.2, t) })); if (!(yield* watch(Z.down(pos)))) return; C.look(S, A, 9); if (!(yield* watch(Z.runs(pos, 1.3, 0.155)))) return; yield* watch(Z.stands(0.8, (t) => ({ tilt: -0.3 - 0.5 * smooth(0.3, 0.7, t) }), to(A.pos, pos)));
    // Into it, and round and round
    M.give(); yield* watch(Z.stands(1.9, (t) => ({ tilt: -0.5, gape: 0.8 * smooth(0.4, 0.1, t), look: t < 1.4 ? Math.sin(t * 9) * 0.3 : 0 }), to(A.pos, pos))); eye = pos;
    for (let t = 0; t < 5 && C.crew.list.some((k) => k.word > 0); t += s.dt) { A.stand(s.dt, Z.how({ tilt: 0.4 })); yield; } const t = S.say(C.words.marble); C.crew.quiet = t + 6; C.crew.next = null; C.look(S, A, t + 1.5); C.won(2, 'The marble is back', pos); C.level.log.ended('ship:marb'); if (!C.crew.grave) G.particles.hearts(v.copy(S.eyes).setY(S.eyes.y + 0.25), 2);
    yield* watch(Z.stands(t + 0.4, (u) => ({ tilt: 0.45, nod: u > 0.5 && u < 1.6 ? Math.max(0, Math.sin((u - 0.5) * 9)) : 0 }), to(A.pos, S.f.pos))); yield* watch(Z.home());
  },
};
export const MARBLE = [grille, give];

/** Where it is: nowhere yet, on its way, in his mouth, or in the lid */
export class Marble {
  constructor(C) {
    const L = (this.level = C.level), G = (this.game = C.game), J = C.crew.juno, S = L.scene; this.o = marble(); this.lid = lid(); this.seat = J.home.pos.clone(); { const c = Math.cos(J.home.yaw), n = Math.sin(J.home.yaw), k = J.f.group.scale.x, [a, b] = [LID[0] * k, LID[1] * k]; this.lid.position.set(this.seat.x + a * c + b * n, FLOOR, this.seat.z - a * n + b * c); } S.add(this.lid);
    const dark = new THREE.MeshBasicMaterial({ color: 0x070403 }); for (const a of GAPS) { const g = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, GAP), dark); at(0.0022, a, SILL + GAP / 2, g.position); g.rotation.y = Math.atan2(OUT.x, OUT.z); g.userData.noWall = true; S.add(g); } this.p = new V(); this.at = null; if (G.noted('co_give')) { this.at = 'lid'; this.t = 99; S.add(this.o); } else if (G.noted('co_marb')) this.take(true); this.update(0);
  }
  hide() { this.o.removeFromParent(); this.at = null; this.#jaw(0); }
  show(q) { this.level.scene.add(this.o); this.o.scale.setScalar(1); this.o.position.copy(q); this.p.copy(q); this.at = 'loose'; this.still = false; }
  /** To the next place on its way, and it turns as far as it has come */
  roll(q) { const o = this.o; w.copy(q).sub(o.position); X.set(w.z, 0, -w.x); const l = X.length(); if (l > 1e-6) o.quaternion.premultiply(spin.setFromAxisAngle(X.multiplyScalar(1 / l), l / R)); o.position.copy(q); }
  /** Out of the grille: it bounces, runs up against the mat in front of the stove, and along its edge */
  falls(dir) { this.at = 'falls'; this.still = false; this.y = 0; this.vo = 0.34; this.va = 0.42 * dir; this.edge = 0.24 - R; }
  take(now) { this.at = 'mouth'; this.k = now ? 1 : 0; this.from = now ? null : this.o.position.clone(); }
  /** He lets go of it, over the lid */
  give() { const o = this.o; o.updateWorldMatrix(true, false); this.level.scene.attach(o); o.scale.setScalar(1); this.from = o.position.clone(); this.a = Math.atan2(o.position.x - this.lid.position.x, o.position.z - this.lid.position.z); this.at = 'lid'; this.t = 0; this.#jaw(0); this.game.audio.tone({ f: 2600, f1: 2570, t: 0.2, g: 0.04, a: 0.002, wet: 1, delay: 0.12 }); this.game.audio.tone({ f: 3900, f1: 3870, t: 0.12, g: 0.018, a: 0.002, delay: 0.12 }); }
  /** With something in it his mouth stays open that far */
  #jaw(k) { const B = this.game.anole?.body; if (!B) return; if (!B.bite) { if (!k) return; const pose = B.pose, bite = (B.bite = { k: 0 }); B.pose = (dt, h) => { const was = h.gape; h.gape = Math.max(was || 0, bite.k); pose.call(B, dt, h); h.gape = was; }; } B.bite.k = k; }
  /** Nobody has tied the lid down either */
  #floats(dt) { const g = 1 - (this.level.drift?.weight ?? 1), T = this.level.time || 0, l = this.lid, u = (this.u = Math.min(g, damp(this.u || 0, g, 0.6, dt))); l.position.y = FLOOR + u * (0.24 + 0.03 * Math.sin(T * 0.5)); l.rotation.set(u * (0.35 + 0.2 * Math.sin(T * 0.31)), 0, u * 0.3 * Math.sin(T * 0.23 + 1)); l.shade.visible = u < 0.03; }
  update(dt) {
    this.#floats(dt); const o = this.o, A = this.game.anole, S = this.game.audio, c = this.lid.position; if (this.at === 'mouth') {
      if (!A?.body) { o.removeFromParent(); return; } const b = A.body.b.head, k = 1 / A.group.scale.x; if (o.parent !== b) { b.add(o); o.scale.setScalar(k); } this.#jaw(0.9); this.k = Math.min(1, this.k + dt / 0.18); o.position.set(0, -0.0135, 0.047); if (this.k < 1 && this.from) { b.updateWorldMatrix(true, false); o.position.lerp(b.worldToLocal(v.copy(this.from)), 1 - smooth(0, 1, this.k)); }
    } else if (this.at === 'falls') {
      const p = v.copy(o.position); this.y -= 9.8 * dt; p.addScaledVector(OUT, this.vo * dt).addScaledVector(ALONG, this.va * dt * smooth(0.02, 0.2, this.out || 0)); p.y += this.y * dt; if (p.y < FLOOR + R) { p.y = FLOOR + R; const k = -this.y; if (k > 0.35) { S.tone({ f: 2500 + 300 * Math.random(), t: 0.09, g: 0.05 * clamp(k / 2.4), a: 0.002 }); S.hiss({ f0: 1700, t: 0.03, g: 0.07 * clamp(k / 2.4), q: 1.5 }); this.y = k * 0.5; } else this.y = 0; this.vo = damp(this.vo, 0, 0.5, dt); this.va = damp(this.va, 0, 0.85, dt); }
      this.out = w.copy(p).sub(at(0, 0, 0, X)).dot(OUT); if (this.out > this.edge) { p.addScaledVector(OUT, this.edge - this.out); if (this.vo > 0.12) S.tone({ f: 420, f1: 330, t: 0.06, g: 0.03, type: 'triangle' }); this.vo *= -0.25; } this.roll(p); if (Math.hypot(this.va, this.vo) < 0.05 && this.y === 0) { this.at = 'loose'; this.still = true; }
    } else if (this.at === 'lid') {
      const t = (this.t += dt), D = this.level.drift, g = 1 - (D?.weight ?? 1), T = this.level.time || 0, r = (RIM - R - 0.002) * Math.exp(-Math.max(0, t - 0.18) * 1.5) * (t > 5 ? 0 : 1), a = (this.a || 0) + 9 * (1 - Math.exp(-Math.max(0, t - 0.18) * 1.1)); v.set(c.x + Math.sin(a) * r, c.y + 0.0012 + R, c.z + Math.cos(a) * r); if (t < 0.18 && this.from) o.position.lerpVectors(this.from, v, (t / 0.18) ** 2); else if (t < 5) { this.roll(v); if ((this.tick = (this.tick || 0) - dt) < 0 && r > 0.004) { this.tick = 0.14; S.hiss({ f0: 2700, f1: 2500, t: 0.12, g: 0.012 + 0.6 * r, q: 5 }); } }
      // While the engines rest it hangs in the air over the lid, and it comes back into it
      if (t >= 5) { o.position.copy(v); if (g > 0.001) { o.position.y += g * (0.085 + 0.02 * Math.sin(T * 0.9)); o.position.x += g * 0.012 * Math.sin(T * 0.6); o.quaternion.multiply(spin.setFromAxisAngle(UP, dt * g * 0.5)); } }
    }
  }
}
