import * as THREE from 'three';
import { clamp, damp, dampAngle, lerp, smooth } from '../../core/util.js';
import { makeHermit } from '../../entities/shore.js';
import { Toy } from '../toy.js';

// Moving day under the green steps of the Hideaway. The hermit crabs there come to the orb (entities/orb.js) and sit round its light. Out in the sun lies a big shell with nobody in it, and she can push it over to them.
// Then they do what these crabs really do when a good shell turns up: they line up behind it by size, the biggest moves in, the next one takes the shell that this leaves empty, and so on down the line. What is left over at the end is the smallest shell.
// It happens once in every visit, the points are paid once, note `sp_shells`. The crabs belong to `yard`, see hideyard.js, and go back to it afterwards.

const V = THREE.Vector3, Q = THREE.Quaternion, PI = Math.PI, UP = new V(0, 1, 0), rnd = (a, b) => a + (b - a) * Math.random(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), toward = (a, b) => Math.atan2(b.x - a.x, b.z - a.z), tmp = new V(), tmp2 = new V(), spin = new Q();
/** Which of the twelve move, from the biggest to the smallest; how big the empty shell is; how long one move takes; how far away the shell can roll */
const WHO = [0, 2, 5, 7, 10], BIG = 2.45, MOVE = 1.25, FAR = 2.1;

/** What such a crab otherwise hides: the soft end, curled to one side */
function tail() {
  const c = new THREE.CatmullRomCurve3([[0, 0.022, 0.004], [0.001, 0.021, -0.008], [0.004, 0.018, -0.021], [0.011, 0.014, -0.030], [0.019, 0.011, -0.030], [0.023, 0.011, -0.024]].map((p) => new V(...p))), N = 18, S = 10, pos = [], idx = [], f = c.computeFrenetFrames(N), p = new V();
  for (let i = 0; i <= N; i++) { const t = i / N, r = 0.0115 * (1 - 0.72 * t) * Math.sqrt(Math.max(0, 1 - ((t - 0.86) / 0.14) ** 2 * (t > 0.86 ? 1 : 0))) * (1 + 0.05 * Math.sin(t * 46)); c.getPointAt(t, p); for (let j = 0; j <= S; j++) { const a = (j / S) * PI * 2, n = tmp.copy(f.normals[i]).multiplyScalar(Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a)); pos.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r); if (i < N && j < S) { const k = i * (S + 1) + j; idx.push(k, k + 1, k + S + 1, k + 1, k + S + 2, k + S + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xb5694e, roughness: 0.42, side: THREE.DoubleSide })); m.castShadow = true; return m;
}

export default class Shells extends Toy {
  constructor(yard, level) {
    super(level, 'shells'); this.yard = yard; const o = yard.at, at = (x, z) => { const y = level.physics.ground(o.x + x, o.z + z, o.y + 0.4).y; return new V(o.x + x, y, o.z + z); }; this.at = at;
    this.S = at(-0.14, -0.08); this.mid = at(-0.14, 0.3); this.lead = new V(); this.look = new V(); this.orb = true; /* the light stays on with a view of our own */ this.state = null; this.t = 0; this.still = 0; this.mine = null; this.row = null;
    const big = (this.big = this.#crab(0, BIG)); big.group.children[0].visible = false; big.empty = true; big.pos.copy(at(-1.55, 0.18)); this.#free(big, new Q().setFromEuler(new THREE.Euler(0.5, 0.7, 1.9)));
    const n = (this.naked = makeHermit(0)); n.group.children[1].visible = false; n.group.children[0].add(tail()); n.group.visible = false; n.group.userData.noWall = true; level.scene.add(n.group);
  }
  /** Somebody like those in hermits.js, so that it can stay with them */
  #crab(kind, size) { const c = makeHermit(kind); c.group.scale.setScalar(size); c.group.rotation.order = 'YXZ'; c.group.userData.noWall = true; this.level.scene.add(c.group); return Object.assign(c, { pos: new V(), v: new V(), yaw: 0, state: 'out', t: 5, seen: 0, nerve: 0.5, roll: 0, spin: 0, go: 0, goal: null, hop: 0, want: null, face: null, wait: 0, scare: 0 }); }

  // ---- The empty shell: it rolls, and it stops soon, because it is no ball
  #free(c, q) {
    const g = c.group.children[1].children[0].geometry, P = g.attributes.position, b = new THREE.Box3().setFromBufferAttribute(P), m = b.getCenter(new V()), pts = []; for (let i = 0; i < P.count; i += 3) pts.push(new V().fromBufferAttribute(P, i).sub(m)); this.loose = { c, q, m, pts, r: b.getSize(tmp).length() * 0.29 * c.group.scale.x, v: new V(), s: 0 }; c.group.rotation.set(0, 0, 0); this.#lay();
  }
  /** Puts it on the ground the way it is turned */
  #lay() { const { c, q, m, pts } = this.loose, sh = c.group.children[1]; let low = 9; for (const p of pts) low = Math.min(low, tmp.copy(p).applyQuaternion(q).y); sh.quaternion.copy(q); sh.position.copy(m).applyQuaternion(q).negate(); sh.position.y -= low + 0.0015; c.group.position.copy(c.pos); }
  #roll(dt, p) {
    const B = this.loose; if (!B || this.row) return; const { c, v, r } = B, dx = c.pos.x - p.pos.x, dz = c.pos.z - p.pos.z, d = Math.hypot(dx, dz) || 1, gap = r + 0.24;
    if (!p.host && d < gap && Math.abs(c.pos.y - p.pos.y) < 0.3) { const into = Math.max(0, (p.vel.x * dx + p.vel.z * dz) / d), now = (v.x * dx + v.z * dz) / d; if (now < into * 1.1 + 0.1) { v.x += (dx / d) * (into * 1.1 + 0.1 - now); v.z += (dz / d) * (into * 1.1 + 0.1 - now); } c.pos.x += (dx / d) * (gap - d) * 0.7; c.pos.z += (dz / d) * (gap - d) * 0.7; }
    const s0 = Math.hypot(v.x, v.z); if (s0 < 0.02) { v.set(0, 0, 0); return; } const s = Math.max(0, Math.min(3, s0) - (0.5 + s0 * 1.5) * dt); v.multiplyScalar(s / s0); const x = c.pos.x, z = c.pos.z; c.pos.x += v.x * dt; c.pos.z += v.z * dt;
    if (this.level.physics.resolve(c.pos, r * 0.85, 0.2, 0.05)) { v.multiplyScalar(0.4); if (s > 0.5) this.#tick(c.pos, 1.5, 700); } const out = flat(c.pos, this.mid); if (out > FAR) { /* not into the bushes */ c.pos.x += ((this.mid.x - c.pos.x) / out) * (out - FAR); c.pos.z += ((this.mid.z - c.pos.z) / out) * (out - FAR); v.multiplyScalar(0.3); } c.pos.y = this.level.physics.ground(c.pos.x, c.pos.z, this.S.y + 0.4).y;
    const mx = c.pos.x - x, mz = c.pos.z - z, l = Math.hypot(mx, mz); if (l > 1e-5) { spin.setFromAxisAngle(tmp.set(mz / l, 0, -mx / l), l / r); B.q.premultiply(spin).normalize(); if ((B.s += l) > 0.16) { B.s = 0; this.#tick(c.pos, 0.6 + s * 0.4, 620); this.game.audio.hiss({ f0: 1500, f1: 900, t: 0.09, g: 0.03 * clamp(1.2 - flat(p.pos, c.pos) / 8), q: 1 }); } this.#lay(); }
  }
  #push(p) { const { c, v } = this.loose, a = toward(p.pos, c.pos), b = toward(c.pos, this.S), d = Math.atan2(Math.sin(b - a), Math.cos(b - a)), go = !this.done && Math.abs(d) < 0.9 ? b : a, k = this.done ? 1.7 : Math.min(2.5, 1.2 + flat(c.pos, this.S) * 0.9); p.yaw = a; p.swat(); this.pushed = true; v.set(Math.sin(go) * k, 0, Math.cos(go) * k); this.#tick(c.pos, 2, 420); }
  target(p) { const B = this.loose; if (!B || this.row || p.host || !B.c.group.visible || B.v.lengthSq() > 0.1 || Math.abs(B.c.pos.y - p.pos.y) > 0.5 || flat(p.pos, B.c.pos) > B.r + 0.75) return null; return { pos: B.c.pos, label: 'Push the shell', range: B.r + 0.75, weight: -0.7, act: () => this.#push(p) }; }
  #tick(at, k = 1, f = 1700) { const g = clamp(1.2 - flat(this.cat.pos, at) / 9) * k; if (g > 0.02) this.game.audio.tone({ f: f * rnd(0.9, 1.15), f1: f * 0.7, t: 0.03, g: 0.05 * g, type: 'triangle' }); }

  // ---- What happens
  get #ready() { const O = this.game.orb, p = this.cat; return O?.on && O.k >= 1 && !O.now && this.game.state === 'play' && !p.host && p.grounded && p.speed < 0.4 && flat(p.pos, this.mid) < 2.5 && Math.abs(p.pos.y - this.S.y) < 0.5 && !this.yard.list.some((c) => c.state === 'fly'); }
  update(dt) {
    const p = this.cat, O = this.game.orb, seen = flat(p.pos, this.S) < 60; this.t += dt; if (this.loose) { const { c } = this.loose; c.group.visible = seen; if (flat(p.pos, c.pos) < 7) { c.pose(dt, 0, 0); this.#lay(); } /* up close it has a finer shape */ } if (this.mine) for (const c of this.mine) c.group.visible = seen;
    if (!this.state) { if (!seen) return; this.still = this.#ready ? this.still + dt : 0; if (this.still > 1.2) this.#begin(); } else if (this.state === 'light' && (this.hold !== O.now || !O.on || p.host || p.swatT > 0 && !this.pushed || flat(p.pos, this.mid) > 3.4)) this.#give();
    this.pushed = p.swatT > 0 && this.pushed; this.#roll(dt, p); if (this.state) { this.#look(dt, p, O); this.#play(dt, p); for (const c of this.mine || []) this.#walk(c, dt, p); }
  }
  #begin() {
    const O = this.game.orb, Y = this.yard; this.state = 'light'; this.t = 0; this.still = 0; this.hold = { who: 'shells', ok: () => true, end: () => { this.hold = null; } }; O.now = this.hold; O.lead = this.lead.copy(O.pos); O.rate = 2.5; Y.guest = null; this.mine = Y.list.splice(0).sort((a, b) => b.group.scale.x - a.group.scale.x);
    this.mine.forEach((c, i) => { c.over = c.goal = null; c.up = 0; c.wait = rnd(0, 1.6); c.scare = 0; const a = i * 2.4 + rnd(-0.2, 0.2), r = i % 3 ? 0.42 : 0.24; c.want = new V(this.mid.x + Math.sin(a) * r * 0.85, 0, this.mid.z + Math.cos(a) * r * 1.15); c.face = null; });
  }
  /** The crabs go back to what they were doing, and the light to her */
  #give() { const O = this.game.orb; if (this.hold && O?.now === this.hold) O.stop(); this.hold = null; if (this.mine) { for (const c of this.mine) Object.assign(c, { state: 'out', t: rnd(4, 9), go: rnd(0, 2), goal: null }); this.yard.list.push(...this.mine); } this.mine = null; this.state = null; this.still = -1; if (this.cat.gaze === this.eye) this.cat.gaze = null; }
  /** The light hangs over them, and the view comes round to where one sees them, unless the player looks around */
  #look(dt, p, O) {
    if (this.hold && O.now === this.hold) { this.lead.set(this.mid.x, this.S.y + 0.46 + 0.03 * Math.sin(this.t * 1.5), this.mid.z); O.rate = lerp(1.5, 6, smooth(0, 2, this.t)); } if (p.host || this.state !== 'light' || flat(p.pos, this.mid) > 3) return; const rig = this.game.rig, on = p.speed < 0.3 && rig.idle > 1.2; this.bow = on ? damp(this.bow || 0, 1, 1.2, dt) : 0; const r = 1 - Math.exp(-0.9 * this.bow * dt), d = -1.2 - rig.yaw; rig.pitch += (0.52 - rig.pitch) * r; rig.yaw += Math.atan2(Math.sin(d), Math.cos(d)) * r; if (on) rig.near = 1;
  }
  #play(dt, p) {
    const A = this.game.audio, B = this.loose, S = this.S;
    if (this.state === 'light') { for (const c of this.mine) if ((c.wait -= dt) < -4 && Math.random() < dt * 0.12) { const a = rnd(0, PI * 2), r = rnd(0.2, 0.46); c.want.set(this.mid.x + Math.sin(a) * r * 0.8, 0, this.mid.z + Math.cos(a) * r * 1.15); }
      if (!this.done && this.t > 2 && (flat(B.c.pos, S) < 0.5 || flat(B.c.pos, this.mid) < 0.42) && B.v.length() < 0.35) { this.state = 'line'; this.t = 0; this.from = { p: B.c.pos.clone(), q: B.q.clone() }; this.#line(); this.#sit(p); } return; }
    if (this.state === 'line') { // the shell comes to lie the right way round, and they sort themselves out behind it
      const k = smooth(0, 1.1, this.t), c = this.row[0]; if (B) { c.pos.lerpVectors(this.from.p, S, k); B.q.slerpQuaternions(this.from.q, tmp2q.setFromAxisAngle(UP, this.f), k); this.#lay(); if (k >= 1) { this.loose = null; const sh = c.group.children[1]; sh.quaternion.identity(); c.yaw = this.f; c.want = S; this.mine.push(c); this.#tick(S, 2, 500); } return; }
      const ready = this.row.every((c, i) => !i || (flat(c.pos, c.want) < 0.035 && Math.abs(Math.sin((c.yaw - this.f) / 2)) < 0.12)); if (ready) this.calm = (this.calm || 0) + dt; if (this.calm < 1.4 && this.calm > 0.3 && Math.random() < dt * 9) this.#tick(S, 0.8, 1500); if (this.calm > 1.5 || this.t > 16) { this.state = 'move'; this.t = 0; this.k = 0; } return;
    }
    if (this.state === 'move') this.#move(dt, p);
    if (this.state === 'end') { if (!this.paid && this.t > 0.9) { this.paid = true; if (flat(p.pos, S) < 9) { p.happy = Math.max(p.happy, 3); A.trill(); if (!this.game.noted('sp_shells')) { this.game.note('sp_shells'); this.game.treat(4, 'Everybody has a bigger shell', this.mid); } } } if (this.t > 3) this.#give(); }
  }
  /** Who stands where: each one right behind the shell in front of it */
  #line() {
    const row = (this.row = [this.big, ...WHO.map((i) => this.mine[i])]), S = this.S, out = this.at(-0.1, 1.2), f = (this.f = toward(out, S)); let z = 0; row.forEach((c, i) => { const s = c.group.scale.x; c.face = f; if (i) { z += 0.047 * row[i - 1].group.scale.x + 0.062 * s; c.want = new V(S.x - Math.sin(f) * z, 0, S.z - Math.cos(f) * z); c.wait = 0.4 + i * 0.25; } }); this.calm = 0; let n = 0; for (const c of this.mine) if (!row.includes(c)) { const q = this.at(0.2 + (n % 2) * 0.1, -0.5 + n * 0.24); c.want = q; c.face = toward(q, tmp.set(S.x, 0, q.z)); c.wait = 0.2 + n * 0.1; n++; }
  }
  // ---- She comes a little closer, sits down and watches, for as long as the player leaves her there
  #sit(p) {
    if (p.host || !p.grounded || this.game.state !== 'play' || flat(p.pos, this.mid) > 2.6) return; const o = this.yard.at, open = p.pos.x < o.x - 0.55, E = this.eyeAt = new V(this.mid.x, this.S.y + 0.1, this.mid.z); this.seat = open ? this.at(-0.92, -0.12) : p.pos.clone(); this.sat = 0; const W = this.game.rig.walls, L = this.level.physics; let best = null;
    for (const [yaw, pitch] of [[-1.2, 0.5], [-1.45, 0.55], [-0.95, 0.55], [-1.75, 0.6], [-1.2, 0.8], [-0.7, 0.6], [-2.1, 0.7]]) { const x = Math.sin(yaw) * Math.cos(pitch), y = Math.sin(pitch), z = Math.cos(yaw) * Math.cos(pitch), cx = this.seat.x - E.x, cz = this.seat.z - E.z, u = cx * Math.sin(yaw) + cz * Math.cos(yaw), w = Math.abs(cx * Math.cos(yaw) - cz * Math.sin(yaw)); let d = 0.1; while (d < 1.7 && !L.solid(E.x + x * d, E.y + y * d, E.z + z * d, 0.14)) d += 0.08; if (W) for (const s of [-0.45, 0, 0.6]) d = Math.min(d, W.ray(E.x, E.y, E.z + s, x, y, z, 1.7)); if (u > 0 && w < 0.4) d = Math.min(d, 0.5); if (!best || d > best.d + 0.12) best = { yaw, pitch, d }; if (d >= 1.6) break; }
    this.view = { yaw: best.yaw, pitch: best.pitch, dist: 1.62, look: this.look.copy(p.pos).setY(p.pos.y + 0.5) }; this.was = this.look.clone(); p.attach(this);
  }
  control(dt, p, input, mv) {
    const t = (this.sat += dt), S = this.seat; this.look.lerpVectors(this.was, this.eyeAt, smooth(0, 1.6, t)); const l = flat(p.pos, S), goes = l > 0.05 && t < 4; if (goes) { const a = toward(p.pos, S), v = Math.min(0.95, l * 3); p.yaw = dampAngle(p.yaw, a, 7, dt); p.pos.x += Math.sin(a) * v * dt; p.pos.z += Math.cos(a) * v * dt; this.level.physics.resolve(p.pos, 0.2, 0.5, 0.2); p.hostSpeed = v; } else { p.hostSpeed = 0; p.yaw = dampAngle(p.yaw, toward(p.pos, this.mid), 4, dt); }
    p.pos.y = this.level.physics.ground(p.pos.x, p.pos.z, p.pos.y + 0.3).y; p.pose = goes ? 'walk' : 'sit'; return !(!this.state || (this.state === 'end' && this.t > 2.6) || (t > 0.5 && mv.mag > 0.4) || input.hit('jump'));
  }
  released(p) { p.hostSpeed = 0; this.view = null; }

  /** One after the other: out of the old shell, past the next one, and backward into it */
  #move(dt, p) {
    const N = this.naked, g = N.group, k = Math.floor(this.k) + 1, row = this.row; if (k >= row.length) { g.visible = false; this.state = 'end'; this.t = 0; const last = row[row.length - 1]; this.mine = this.mine.filter((c) => c !== last); this.done = true; last.empty = true; this.small = last; this.row = null; this.#free(last, new Q().setFromAxisAngle(UP, last.yaw)); return; }
    const a = row[k], b = row[k - 1], sa = a.group.scale.x, sb = b.group.scale.x, f = tmp.set(Math.sin(this.f), 0, Math.cos(this.f)), x = -Math.cos(this.f), z = Math.sin(this.f), side = 0.05 * sb + 0.045 * sa;
    if (!this.path) { const q = (u, w, o) => new V(o.x + f.x * u + x * w, 0, o.z + f.z * u + z * w); this.path = new THREE.CatmullRomCurve3([q(0, 0, a.pos), q(0.03 * sa, side * 0.35, a.pos), q(-0.02 * sb, side, b.pos), q(0.06 * sb, side * 0.75, b.pos), q(0.085 * sb, 0, b.pos), q(0.0, 0, b.pos)]); this.u = 0; a.empty = true; a.group.children[0].visible = false; g.visible = true; this.at0 = this.path.getPointAt(0); N.yaw = this.f; this.#tick(a.pos, 1.4, 1300); }
    this.u += dt / MOVE; const u = Math.min(1, this.u), e = u * u * (3 - 2 * u) * 0.5 + u * 0.5, back = e > 0.8; this.path.getPointAt(e, tmp2); const v = flat(tmp2, this.at0) / Math.max(dt, 1e-3); this.at0.copy(tmp2); const t = this.path.getTangentAt(Math.min(e, 0.79)), to = back ? this.f : lerpAngle(this.f, Math.atan2(t.x, t.z), 0.75); N.yaw = dampAngle(N.yaw, to, 14, dt); g.position.copy(tmp2); g.position.y = this.S.y; g.rotation.set(0, N.yaw, 0); g.scale.setScalar(lerp(sa, sb, smooth(0.5, 1, u)) * 0.98); N.pose(dt, v, 1); this.eye ||= new V(); this.eye.copy(g.position); if (!p.host) p.gaze ||= this.eye;
    if (this.u >= 1) { this.path = null; this.k++; b.empty = false; b.group.children[0].visible = true; b.wait = 0.35; g.visible = false; this.#tick(b.pos, 2, 900); }
  }
  /** One step of one crab */
  #walk(c, dt, p) {
    const d = flat(c.pos, p.pos), g = c.group; if (c === this.big && this.loose?.c === c) return; c.scare = Math.max(0, (c.scare || 0) - dt); if (!p.host && p.speed > 2.4 && d < 1.1 && this.state !== 'move') { if (!c.scare) this.#tick(c.pos); c.scare = rnd(0.9, 1.6); } if (c.wait > 0) c.wait -= dt; let v = 0; const inn = c.empty || c.scare || (this.state === 'move' && c.wait > 0), q = c.want; c.roll = damp(c.roll % (PI * 2), 0, 9, dt);
    if (!inn && c.wait <= 0 && q && this.state !== 'move') { const l = flat(c.pos, q); if (l > 0.02 && c.out > 0.6) { const a = toward(c.pos, q), off = Math.cos(a - c.yaw); c.yaw = dampAngle(c.yaw, l < 0.05 && c.face !== null ? c.face : a, 6, dt); v = Math.min(this.state === 'line' ? 0.34 : 0.24, l * 5) * Math.max(0.12, off); if (l < 0.05) { c.pos.x = damp(c.pos.x, q.x, 5, dt); c.pos.z = damp(c.pos.z, q.z, 5, dt); v = 0.05; } else { c.pos.x += Math.sin(c.yaw) * v * dt; c.pos.z += Math.cos(c.yaw) * v * dt; } } else c.yaw = dampAngle(c.yaw, c.face ?? toward(c.pos, this.mid), 4, dt); }
    if (this.state !== 'move') for (const o of this.mine) { const a = c.pos.x - o.pos.x, b = c.pos.z - o.pos.z, l = Math.hypot(a, b), m = 0.045 * (g.scale.x + o.group.scale.x); if (o !== c && l < m && l > 0.001 && !(this.t > 7 && c.face !== null)) { c.pos.x += (a / l) * (m - l) * 0.12; c.pos.z += (b / l) * (m - l) * 0.12; } }
    c.pos.y = this.level.physics.ground(c.pos.x, c.pos.z, this.S.y + 0.3).y; c.pose(dt, v, inn ? 0 : 1); g.position.copy(c.pos); g.rotation.set(0, c.yaw, c.roll);
  }
}
const tmp2q = new Q(), lerpAngle = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
