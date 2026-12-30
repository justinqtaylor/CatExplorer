import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../../core/util.js';
import { Strand, makeBall, makeGlow } from '../../entities/thread.js';

// The old woman's thread while she is outside in the bubble (T, see entities/thread.js). There is nothing it could roll on: the ball slips out through the skin and drifts off, and the thread comes off it in wide loops that stay where they are.
// It leads to the nearest thing out here that she hasn't done yet, around the ship and not through it, and waits when she falls behind. If that is too far away for the bubble, it leads her back to the shuttle. T again, and it comes back along its own thread and winds it all up on the way.

const V = THREE.Vector3, UP = new V(0, 1, 0), a = new V(), b = new V(), n = new V(), e = new V(), u = new V(), STEP = 0.16, MOST = 130, FINE = 3 /* pieces from one knot to the next */, HIGH = 0.11, DUST = [2.4, 1.5, 0.5], FAR = 33 /* so far from the shuttle she can go */;
const rnd = () => Math.random() - 0.5;

export class Yarn {
  constructor(walk) {
    this.walk = walk; this.level = walk.level; this.game = walk.game; this.group = new THREE.Group(); this.ball = makeBall(1.15); this.glow = makeGlow(0.92); this.strand = new Strand(this.group, 1.15, MOST * FINE); this.bent = Array.from({ length: MOST * FINE }, () => ({ x: 0, y: 0, z: 0, s: 0 })); this.group.add(this.ball, this.glow); this.group.visible = false; this.level.scene.add(this.group);
    this.mode = null; this.p = new V(); /* the middle of its loops, and the ball itself */ this.at = new V(); this.D = new V(); this.U = new V(); this.goal = new V(); this.list = []; this.time = 0;
  }
  /** Where to: the nearest place of the things that are still to do and that one can do in the bubble. Something she hasn't touched yet comes first */
  #find() {
    const L = this.level, c = this.walk.float.c, T = L.flight.pos, all = []; for (const g of L.log.goals) { if (g.hidden || g.done() || !L.around?.toys.some((o) => o.id === g.act)) continue; const q = L.log.list.find((k) => k.act === g.act); let m = null, d = 1e9; for (const k of this.#marks({ g, q })) { const s = Math.hypot(k.x - c.x, k.y - c.y, k.z - c.z); if (s < d) { d = s; m = k; } } if (m && !q?.done() && d > (m.near || 1) + 2.5) all.push({ g, q, m, off: Math.hypot(m.x - T.x, m.y - T.y, m.z - T.z) > FAR + (m.near || 0), d: d + (g.play.got ? 30 : 0) + (g.id === this.last ? 60 : 0) }); }
    return all.sort((x, y) => x.off - y.off || x.d - y.d)[0] || null;
  }
  /** T. Once more, and it winds itself up again */
  cast() {
    const G = this.game, A = G.audio, F = this.walk.float, p = G.player; if (this.mode === 'run' || this.mode === 'wait') { this.mode = 'back'; this.t = 0; this.v = 3; A.tone({ f: 410, f1: 620, t: 0.35, g: 0.045, type: 'triangle', wet: 1 }); return; } if (this.mode === 'back' || this.walk.busy || this.walk.home) return;
    const f = this.#find(); [0, 7, 12, 19].forEach((s, i) => A.tone({ f: 392 * 2 ** (s / 12), t: 0.7, g: 0.045, delay: i * 0.08, wet: 1, type: 'triangle' })); this.t = 0; this.s = 0; this.v = 0; this.list.length = 0; this.cut = 0; this.fade = 1; this.turn = Math.random() * 6; this.loop = null; this.next = 1.6; this.lost = this.stuck = this.kick = this.wide = this.run = 0; this.best = 1e9; this.flash = false;
    this.D.set(0, 0, 1).applyQuaternion(F.Q); this.p.copy(p.pos).addScaledVector(this.D, 0.22).y += 0.2; this.at.copy(this.p); this.U.set(0, 1, 0).addScaledVector(this.D, -this.D.y).normalize(); this.group.visible = true; G.particles.sparkle(a.copy(this.at), 10, DUST, 0.35); this.mode = 'run'; this.what = null; this.ring = false;
    if (f) { this.last = f.g.id; if (f.off) { this.home = true; G.hud.hint('That\u2019s too far for the bubble. Take the shuttle', 5); } else { this.home = false; this.what = f; if (!this.told) { this.told = true; G.hud.hint('Follow the thread. T winds it up again', 4); } } } else { this.home = false; this.ring = true; G.hud.hint('The thread finds nothing new in this place', 4); }
    this.look = 0.7; if (f) this.goal.set(f.m.x, f.m.y, f.m.z); this.#aim();
  }
  /** At once, when it gets dark */
  stop() { this.mode = null; this.group.visible = false; this.list.length = 0; }
  /** Where that is by now: the mark that is nearest to where it was. False: there is none any more */
  #aim() { const g = this.goal; if (this.home) { this.level.tern.world(g.set(3.4, 0.55, 0.3), g); return true; } if (!this.what) return true; let d = 1e9; for (const k of this.#marks(this.what)) { const s = Math.hypot(k.x - g.x, k.y - g.y, k.z - g.z); if (s < d) { d = s; this.near = k.near || 1; e.set(k.x, k.y, k.z); } } if (d > 1e8) return false; g.copy(e); return true; }
  #marks({ g, q }) { return q ? this.level.log.marks(q) : g.marks(); }

  update(dt) {
    if (!this.mode || dt <= 0) return; dt = Math.min(dt, 0.05); const W = this.walk, F = W.float, G = this.game, { p, at, D } = this, t = (this.t += dt); this.time += dt; let size = this.mode === 'back' || this.s > 1 ? 1 : smooth(0, 0.35, t);
    if (this.mode === 'run') {
      if ((this.look -= dt) < 0) { this.look = 0.7; if (this.what && (this.what.g.done() || this.what.q?.done() )) { this.#leave(); return; } if (!this.#aim()) { this.#leave(); return; } }
      const d = this.ring ? 9 : p.distanceTo(this.goal), far = p.distanceTo(F.c) - F.size, lead = 3.6 + F.speed * 0.8; this.ahead = this.s < 4 || far > lead - 1.5; /* no time for loops when she is right behind it */ let want = far < lead ? Math.max(2.4, F.speed * 1.3 + 0.7) : far < lead + 1.8 ? F.speed * 0.9 : 0; if (this.ring) want = this.s < 15 ? 2.4 : 0; else want = Math.min(want, 0.6 + d * 1.1); this.v = damp(this.v, want, want > this.v ? 2.2 : 1.4, dt); this.lost = far > lead + 9 ? this.lost + dt : 0; if (this.lost > 25 || far > 45) { this.#leave(); return; }
      this.#steer(dt, d); if (this.ring && this.s > 15 && this.v < 0.1) { this.mode = 'wait'; this.t = 0; }
      if (!this.ring && d < Math.max(1.1, this.near && !this.home ? Math.min(this.near, 3) : 1.4) && far < lead + 4) { this.mode = 'show'; this.t = 0; this.from = at.clone(); }
    } else if (this.mode === 'show') { // there it is: it comes apart
      const k = smooth(0, 0.9, t); at.lerpVectors(this.from, a.copy(this.goal).sub(this.from).clampLength(0, 0.5).add(this.from), k); at.y += Math.sin(k * Math.PI) * 0.12; this.ball.rotation.y += dt * 9; if (t > 1) { G.particles.sparkle(at, 34, DUST, 0.8); [12, 16, 19, 24].forEach((s, i) => G.audio.tone({ f: 392 * 2 ** (s / 12), t: 0.9, g: 0.04, delay: i * 0.07, wet: 1, type: 'triangle' })); if (this.what) G.hud.hint(this.what.q?.title || this.what.g.title, 4); this.#leave(); this.flash = true; }
    } else if (this.mode === 'back') this.#wind(dt); if (!this.mode) return;
    if (this.mode === 'wait') { at.addScaledVector(UP, Math.sin(this.time * 0.9) * 0.02 * dt); this.ball.rotateOnWorldAxis(this.U, dt * 0.7); if (p.distanceTo(F.c) > 40 || t > 240) this.#leave(); }
    if (this.mode === 'gone') { size = this.flash ? 0 : 1 - smooth(0, 0.35, t); this.fade = 1 - smooth(0.2, 1.8, t); if (t > 1.9) { this.stop(); return; } }
    this.ball.position.copy(at); this.glow.position.copy(at); this.ball.scale.setScalar(Math.max(0.0001, HIGH * size)); this.glow.scale.setScalar(0.62 + 0.05 * Math.sin(this.time * 4.3)); this.glow.material.uniforms.uA.value = 0.75 * size * smooth(0.3, 0.9, at.distanceTo(G.camera.position)) * smooth(0.1, 1.3, at.distanceTo(F.c)); /* in the bubble it would be in front of everybody */ this.#thread(dt);
    if ((this.spark = (this.spark || 0) - dt) < 0 && size > 0.5) { this.spark = 0.09; G.particles.emit({ x: at.x + rnd() * 0.16, y: at.y + rnd() * 0.16, z: at.z + rnd() * 0.16, vx: rnd() * 0.16, vy: rnd() * 0.16, vz: rnd() * 0.16, life: 0.6 + Math.random() * 0.7, size: 0.022, r: DUST[0], gr: DUST[1], b: DUST[2], a: 0.9 }); }
  }
  #leave() { this.mode = 'gone'; this.t = 0; }
  /** Drifts toward the goal. Where the ship is in the way it goes along it, a little more than a meter away, and loops only where there is room for them */
  #steer(dt, d) {
    const W = this.walk, F = W.float, { p, at, D, U } = this; if (this.ring) { /* nothing to lead to: once around her */ a.copy(p).sub(F.c); const l = a.length() || 1; u.crossVectors(UP, a).normalize(); if (l < 2.6) u.addScaledVector(a, (2.6 - l) / l); u.y += Math.sin(this.s * 0.5) * 0.4 - (p.y - F.c.y) * 0.3; u.normalize(); } else u.copy(this.goal).sub(p).divideScalar(d || 1);
    const m = W.clear(p, n), wide = Math.min(1.3, d * 0.5), k = smooth(wide, wide * 0.45, m); if (k > 0 && m < 90) { const i = u.dot(n); if (i < 0) { u.addScaledVector(n, -i * k); if (u.lengthSq() < 0.09 || this.kick > 0) { /* right on the other side of it: whichever way it is going already */ e.crossVectors(n, this.side || (this.side = new V(1, 0, 0))); if (e.lengthSq() < 0.01) e.crossVectors(n, UP); u.addScaledVector(e.normalize(), this.kick > 0 ? 1.4 : 0.8); } } u.addScaledVector(n, 1.4 * smooth(wide * 0.55, wide * 0.25, m)); u.normalize(); }
    // Not a step closer for a while: another way round
    if (d < this.best - 0.3) { this.best = d; this.stuck = 0; } else if (this.v > 0.8) this.stuck += dt; if ((this.kick = Math.max(0, this.kick - dt)) === 0 && this.stuck > 1.6) { this.stuck = 0; this.best = d; this.kick = 2 + Math.random() * 2; (this.side ||= new V()).set(rnd(), rnd(), rnd()).normalize(); }
    D.lerp(u, 1 - Math.exp(-(m < 0.7 || d < 2 ? 7 : 2.6) * dt)); if (D.lengthSq() < 0.01) D.copy(u); D.normalize(); const s = this.v * dt * (this.loop ? lerp(0.3, 0.8, smooth(2, 4, F.speed)) : 1); a.copy(p).addScaledVector(D, s); const q = W.clear(a, n); if (q < 0.3) { a.addScaledVector(n, Math.min(0.3 - q, 0.1)); } p.copy(a);
    // Every now and then it goes once around in a loop, and in between it only sways
    U.addScaledVector(D, -U.dot(D)).normalize(); e.crossVectors(D, U); const L = this.loop, sway = smooth(0.5, 2, this.s) * Math.min(0.13, Math.max(0, q - 0.2) * 0.4); this.s += s; this.wide = damp(this.wide, sway, 3, dt); b.copy(at); at.copy(p).addScaledVector(U, Math.sin(this.s * 1.3 + this.turn) * this.wide).addScaledVector(e, Math.sin(this.s * 0.97 + this.turn * 2) * this.wide);
    if (L) { L.a += (this.v * dt * 0.8) / L.r; L.r = Math.max(0.05, Math.min(L.r, Math.max(0, q - 0.12) * 0.5 + 0.05)); if (L.a >= Math.PI * 2) { this.loop = null; this.next = this.s + 0.9 + Math.random() * 1.8; } else { at.addScaledVector(D, Math.sin(L.a) * L.r); n.copy(U).multiplyScalar(Math.cos(L.o)).addScaledVector(e, Math.sin(L.o)); at.addScaledVector(n, (1 - Math.cos(L.a)) * L.r); } } else if (this.s > this.next && q > 1.05 && d > 3 && this.v > 1 && this.ahead) this.loop = { a: 0, r: Math.min(0.46, (q - 0.25) * 0.5) * (0.75 + Math.random() * 0.25), o: Math.random() * 6.28 };
    // It turns as it unrolls, and its thread stays behind
    e.copy(at).sub(b); const l = e.length(); if (l > 1e-5) this.ball.rotateOnWorldAxis(n.crossVectors(UP, e).normalize(), l / HIGH / 1.6); this.run += l; const h = this.list[0]; if (!h || at.distanceTo(h) > STEP) { const w = this.run; this.list.unshift({ x: at.x, y: at.y, z: at.z, s: w, vx: Math.sin(w * 0.8 + 1) * 0.035, vy: Math.sin(w * 0.63) * 0.035, vz: Math.sin(w * 0.71 + 2) * 0.035 }); if (this.list.length > MOST) this.list.pop(); this.cut = Math.min(this.cut + 1, MOST); }
  }
  /** Back along the thread, faster and faster, and into the bubble again */
  #wind(dt) {
    const l = this.list, { at } = this; this.v = Math.min(this.v + 16 * dt, 13); let s = this.v * dt; while (s > 0) { const h = l[0]; if (h) a.set(h.x, h.y, h.z); else a.copy(this.game.player.pos).addScaledVector(UP, 0.24); b.copy(a).sub(at); const d = b.length(); if (d > s) { at.addScaledVector(b, s / d); this.ball.rotateOnWorldAxis(n.crossVectors(b, UP).normalize().negate(), s / HIGH / 1.6); break; } at.copy(a); s -= d; if (h) l.shift(); else { this.game.particles.sparkle(at, 8, DUST, 0.25); this.game.audio.tone({ f: 784, t: 0.4, g: 0.035, wet: 1, type: 'triangle' }); this.stop(); return; } } this.cut = Math.min(this.cut, l.length + 2);
  }
  /** It drifts a little, as nothing holds it. What she has already followed goes away behind her */
  #thread(dt) {
    const l = this.list, c = this.walk.float.c, k = Math.exp(-0.12 * dt); let near = l.length, bd = 1e9; for (let i = 0; i < l.length; i++) { const q = l[i]; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; q.vx *= k; q.vy *= k; q.vz *= k; const d = (q.x - c.x) ** 2 + (q.y - c.y) ** 2 + (q.z - c.z) ** 2; if (d < bd) { bd = d; near = i; } }
    const want = Math.min(l.length + 2, bd < 5 && !this.ring && this.mode !== 'back' ? near + 5 : l.length + 2); this.cut = this.cut > want ? Math.max(want, this.cut - dt * (14 + this.walk.float.speed * 5)) : Math.min(want, this.cut + dt * 20); if (this.mode !== 'back') while (l.length > 2 && l.length > this.cut + 3) l.pop(); /* alone she keeps the end of it between her paws. With somebody else in there it would go right through them, so it ends at the skin */ if (this.walk.company.list.length && this.t > 0.8) { const F = this.walk.float; while (l.length > 2) { const q = l[l.length - 1]; if (F.line(a.set(q.x, q.y, q.z), b).distanceTo(a) > F.size - 0.06) break; l.pop(); } } this.#draw();
  }
  /** Round from knot to knot. The first piece leads from the ball to the newest one */
  #draw() {
    const l = this.list, B = this.bent, h = this.at; if (!l.length) { this.strand.mesh.visible = false; return; } let c = 0; const N = Math.min(l.length, MOST - 1), q = (i) => (i < 0 ? h : l[Math.min(i, l.length - 1)]), put = (x, y, z, s) => { const o = B[c++]; o.x = x; o.y = y; o.z = z; o.s = s; };
    for (let i = -1; i < N - 1; i++) { const A = q(i - 1), P = q(i), Q = q(i + 1), Z = q(i + 2), s0 = i < 0 ? this.run : P.s; for (let j = 0; j < FINE; j++) { const t = j / FINE, t2 = t * t, t3 = t2 * t, w0 = -0.5 * t3 + t2 - 0.5 * t, w1 = 1.5 * t3 - 2.5 * t2 + 1, w2 = -1.5 * t3 + 2 * t2 + 0.5 * t, w3 = 0.5 * t3 - 0.5 * t2; put(w0 * A.x + w1 * P.x + w2 * Q.x + w3 * Z.x, w0 * A.y + w1 * P.y + w2 * Q.y + w3 * Z.y, w0 * A.z + w1 * P.z + w2 * Q.z + w3 * Z.z, s0 + (Q.s - s0) * t); } }
    const Z = q(N - 1); put(Z.x, Z.y, Z.z, Z.s); (this.seen ||= []).length = c; for (let i = 0; i < c; i++) this.seen[i] = B[i]; this.strand.draw(this.seen, this.cut * FINE, this.time, this.fade);
  }
}
