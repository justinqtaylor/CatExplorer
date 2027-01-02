import * as THREE from 'three';
import { clamp, damp, smooth, TAU, wrapAngle } from '../../../core/util.js';
import { Beast } from './beasts.js';
import { edge, heightAt, out, solid } from './ground.js';
import { FIRST } from './turns.js';

// Bottlenose dolphins, the most common ones around these islands, in a group of six with a young one. They come to whoever is in the water and do with her what dolphins do: swim round her, race her when she is fast, hang in front of her and look at her when she holds still.
// And a cat in a bubble is a ball. Whoever wants to play is passed from nose to nose, and in the end up to the surface.

const V3 = THREE.Vector3, a = new V3(), b = new V3(), n = new V3(), to = new V3(), R = (x, y) => x + Math.random() * (y - x), STILL = { move: { x: 0, y: 0 }, is: () => false, hit: () => false };
const PASSES = 7, WIDE = 4.5;

/** One of them. It swims wherever `want`, a speed in meters a second, tells it to, and its body bends into every turn. uB: its beat, how strong, how it is bent to the side, and up. */
class Dolphin extends Beast {
  constructor(scene, T, i, size, cast) { super(scene, T, 'dolphin', { size, range: 5, cast, bent: true }); this.B.value.w = 0; this.i = i; this.size = size; this.v = new V3(); this.want = new V3(); this.spin = 0; this.trick = R(3, 12); this.air = R(15, 50); this.r = R(0, 9); this.flick = 0; this.free = 0; this.blown = false; }
  move(dt, grip = 2) {
    const v = this.v, p = this.p; v.lerp(this.want, 1 - Math.exp(-grip * dt)); p.addScaledVector(v, dt); const s = (this.speed = v.length()), face = this.face && s < 1.1;
    let yaw = this.yaw, pitch = 0; if (face) { a.copy(this.face).sub(p); yaw = Math.atan2(a.x, a.z); pitch = clamp(-Math.atan2(a.y, Math.hypot(a.x, a.z)), -0.9, 0.9) + (this.nod || 0); } else if (s > 0.15) { yaw = Math.atan2(v.x, v.z); pitch = clamp(-Math.atan2(v.y, Math.hypot(v.x, v.z)), -1.35, 1.35); }
    const q = wrapAngle(yaw - this.yaw), r = clamp(q * 4, -3.4, 3.4); this.yaw = wrapAngle(this.yaw + r * dt); const u = (pitch - this.pitch) * 4; this.pitch += clamp(u, -2.6, 2.6) * dt; if (this.spin > 0) { this.spin = Math.max(0, this.spin - dt * 0.9); }
    this.lean = damp(this.lean || 0, clamp(-r * 0.34, -0.9, 0.9) * (face ? 0 : 1), 3, dt); this.roll = this.lean + smooth(0, 1, this.spin) * TAU; this.flick = damp(this.flick, 0, 5, dt); const B = this.B.value; B.z = damp(B.z, clamp(r * 0.36, -1, 1) + this.flick, 7, dt); B.w = damp(B.w, clamp(-u * 0.28, -0.8, 0.8), 6, dt); B.y = damp(B.y, face ? 0.34 : clamp(0.30 + s * 0.12, 0.3, 1), 3, dt); this.beat = damp(this.beat, face ? 3.4 : 2.6 + s * 1.45, 4, dt);
  }
  /** Where its nose is. */
  nose(o) { const c = Math.cos(this.pitch); return o.set(Math.sin(this.yaw) * c, -Math.sin(this.pitch), Math.cos(this.yaw) * c).multiplyScalar(1.24 * this.size).add(this.p); }
}

/** Away from the boat and the anchor, if there are any: `boat` says how far off they are. What it takes is added to `add`. */
export function aside(boat, p, r, k, add) { const l = boat(p.x, p.y, p.z); if (l > r) return; const h = 0.3; b.set(boat(p.x + h, p.y, p.z) - l, boat(p.x, p.y + h, p.z) - l, boat(p.x, p.y, p.z + h) - l); const q = b.length(); if (q < 1e-3) return; b.divideScalar(q); add.addScaledVector(b, (r - l) * k); }

export class Pod {
  constructor(scene, T, Q) { this.all = Array.from({ length: Q ? 6 : 4 }, (_, i) => new Dolphin(scene, T, i, [1, 0.94, 1.05, 0.62, 0.97, 0.9][i], Q > 0)); this.mid = new V3(); this.hide(); }
  hide() { this.state = 'away'; this.wait = 1e9; this.t = 0; this.ball = null; this.met = false; for (const k of this.all) { k.p.set(0, -6, 300); k.group.visible = false; k.spin = 0; } }
  /** She has gone under. They let her look round first, see turns.js. */
  arrive() { this.hide(); this.wait = FIRST; this.quiet = 99; this.called = false; this.with = 0; this.tired = 0; }
  get near() { return this.state === 'here'; }
  leave(c) { if (this.ball) return; this.state = 'leave'; this.t = 0; this.side = c.x > 0 ? -1 : 1; }
  /** She has meowed. They hear it from far off. */
  call() { this.called = true; if (this.state === 'away' && this.wait - this.t < 1e6) { this.wait = Math.min(this.wait, this.t + 1.2); } else if (this.state === 'leave') { this.state = 'come'; this.t = 0; } this.talk = Math.min(this.talk ?? 1, 0.6); }
  #come(cat, look) { this.state = 'come'; this.t = 0; const w = Math.atan2(look.x, look.z) + (Math.random() < 0.5 ? 0.55 : -0.55), x = cat.x + Math.sin(w) * 46, z = cat.z + Math.cos(w) * 46; this.all.forEach((k, i) => { k.p.set(x + R(-4, 4), -2.5 - (i % 3) * 1.1, z + R(-4, 4)); k.yaw = w + Math.PI; k.v.set(Math.sin(k.yaw), 0, Math.cos(k.yaw)).multiplyScalar(7); k.pitch = 0; }); }
  /** F: her in her bubble (entities/bubble.js). say: what there is to hear. */
  update(dt, F, look, far, say) {
    this.t += dt; const c = F.c, s = this.state; if (s === 'away') { if (this.t > this.wait && (this.called || !this.hold)) this.#come(c, look); return; } this.talk = (this.talk ?? 2) - dt; if (this.talk < 0) { this.talk = s === 'here' ? R(1.6, 5) : R(1, 2.6); const k = this.all[Math.floor(Math.random() * this.all.length)]; say(k.p, k.p.distanceTo(c), this.eyes === k ? 'creak' : 'whistle'); }
    let min = 99; for (const k of this.all) min = Math.min(min, k.p.distanceTo(c)); this.min = min; if (s === 'come' && min < 6.5) { this.state = 'here'; this.t = 0; this.talk = 0.1; } if (s === 'here') { this.met ||= this.t > 2.5; if (this.t > 65) this.leave(c); } if (s === 'leave' && this.t > 15 && min > 34) { this.state = 'away'; this.t = 0; this.wait = 120; this.called = false; for (const k of this.all) k.group.visible = false; return; } if (s === 'come' && this.t > 26) { this.state = 'here'; this.t = 0; }
    this.apart = damp(this.apart || 0, this.busy && !this.ball ? 1 : 0, 1.6, dt); (this.cam ||= new V3()).copy(look).setLength(-2.2).add(c); (this.eye ||= new V3()).copy(look).setLength(-4.6).add(c); // as long as she is busy with somebody else they keep farther off, and out of the picture
    const fast = F.speed > 1.9, still = F.still > 2.2; this.eyes = s === 'here' && still && !this.ball && !this.busy ? this.all[Math.floor(this.t / 7) % this.all.length] : null; this.mid.set(0, 0, 0); this.step = (this.step || 0) + 1;
    for (const k of this.all) { k.face = null; k.nod = 0; let grip = 2.2; if (this.ball) grip = this.#pass(dt, k, F, say) ?? 2.2; else this.#go(dt, k, F, fast, say); this.#room(k, c, far); k.move(dt, grip); this.mid.add(k.p); } this.mid.divideScalar(this.all.length);
  }
  #go(dt, k, F, fast, say) {
    const c = F.c, t = this.t, i = k.i, s = this.state, W = k.want; k.air -= dt; k.trick -= dt;
    if (s === 'leave') { to.set(c.x + this.side * 70, -3 - (i % 3) * 1.2, edge(c.x) * 0.5 - 10 + i * 2); W.copy(to).sub(k.p).setLength(5.2 + (i % 2) * 0.4); return; } if (s === 'come') { to.copy(c).add(a.set(Math.sin(i * 2.1) * 3, 0.6 + Math.sin(i * 1.3) * 1.4, Math.cos(i * 2.1) * 3)); W.copy(to).sub(k.p).setLength(6.6 + (i % 3) * 0.5); return; }
    // Up for a breath: a cloud of silver at the surface, and down again
    if (k.air < 0 && k.p.y < -0.5) { to.set(k.p.x + Math.sin(k.yaw) * 3, -0.4, k.p.z + Math.cos(k.yaw) * 3); W.copy(to).sub(k.p).setLength(3.6); if (k.p.y > -0.85) { k.air = R(28, 60); this.onBreath?.(k.p, 0.3); } return; }
    if (k === this.eyes) { // It hangs in front of her, nods, and looks at her
      const e = Math.atan2(k.p.x - c.x, k.p.z - c.z); to.set(c.x + Math.sin(e) * 2.7, c.y + 0.1, c.z + Math.cos(e) * 2.7); W.copy(to).sub(k.p).multiplyScalar(1.4).clampLength(0, 3); k.face = c; k.nod = 0.22 * Math.sin(this.t * 5) * smooth(1, 2.5, this.t % 7); return;
    }
    if (fast) { // Beside her, ahead of her, across her way and back, as they do in front of a boat
      const q = F.speed, f = n.copy(F.v).divideScalar(q), w = t * (0.75 + 0.11 * i) + k.r, sx = Math.sin(w) * (1.9 + 0.35 * (i % 3)), sy = Math.cos(w * 0.8 + i) * 1.1 + (i % 2 ? 0.5 : -0.3), az = 1.2 + Math.sin(w * 0.47 + i * 1.7) * 2.8; to.copy(c).addScaledVector(f, az + 1.5); to.x += f.z * sx; to.z -= f.x * sx; to.y += sy; to.sub(c).multiplyScalar(1 + this.apart * 0.9).add(c); W.copy(to).sub(k.p).multiplyScalar(1.7).add(F.v).clampLength(0, 9.5); if (k.trick < 0) { k.trick = R(5, 13); if (k.speed > 3.5) k.spin = 1; } return;
    }
    // Round and round her, some this way and some that, higher and lower
    const g = i % 2 ? 1 : -1, r = (i === 3 ? 3.4 : 3.0 + (i % 3) * 0.85) * (k.size < 0.7 ? 1.1 : 1) * (1 + this.apart * 0.9), e = Math.atan2(k.p.x - c.x, k.p.z - c.z) + g * 0.75; to.set(c.x + Math.sin(e) * r, c.y + Math.sin(t * 0.42 + i * 1.9) * 1.7 + 0.3, c.z + Math.cos(e) * r); const q = W.copy(to).sub(k.p).length(); W.setLength(clamp(2.3 + q * 0.5 + 0.5 * Math.sin(t * 0.6 + i), 2.3, 6)); if (k.trick < 0) { k.trick = R(8, 20); k.spin = 1; }
  }
  /** Not through the ground, not through her, and not through each other. */
  #room(k, c, far) {
    const p = k.p, W = k.want, s = k.size; if (this.boat) { a.copy(k.v).multiplyScalar(0.3).add(p); aside(this.boat, a, 1.1 * s, 4.5, W); } if ((this.step + k.i) % 3 === 0) { a.copy(k.v).multiplyScalar(0.35).add(p); k.low = solid(a.x, a.y, a.z) - 1.15 * s; if (k.low < 0) out(a.x, a.y, a.z, (k.off ||= new V3()), 0.4); } if (k.low < 0) W.addScaledVector(k.off, Math.min(4, -k.low * 4)); if (p.z > edge(p.x) + 2) { const g = heightAt(p.x, p.z) + 0.8 * s; if (p.y < g) { p.y = damp(p.y, g, 0.2, 1); W.y = Math.max(W.y, 1); } } if (p.y > -0.42) { p.y = -0.42; W.y = Math.min(W.y, -0.6); }
    const l = a.copy(p).sub(c).length(), near = 1.45 + 0.5 * s; if (l < near && !(this.ball && this.ball.to === k.i)) W.addScaledVector(a.divideScalar(Math.max(l, 0.1)), (near - l) * 6); if (this.apart > 0.05) for (const [q, r] of [[c, 4.2], [this.cam, 3.6], [this.eye, 3.4]]) { const l = a.copy(p).sub(q).length(); if (l < r) W.addScaledVector(a.divideScalar(Math.max(l, 0.1)), (r - l) * 5 * this.apart); }
    for (const o of this.all) if (o !== k) { const q = a.copy(p).sub(o.p).length(); if (q < 1.3) W.addScaledVector(a.divideScalar(Math.max(q, 0.1)), (1.3 - q) * 3.4); }
  }

  // ---- She is the ball
  /** far: how far it is to the nearest solid thing. Where there is no room they take her a little higher first. */
  start(F, far) {
    const c = F.c.clone(); c.y = clamp(c.y, Math.max(heightAt(c.x, c.z) + 4.2, c.z < edge(c.x) ? -24 : -99), -3.4); for (let i = 0; i < 12 && far(c.x, c.y, c.z) < 3.4; i++) c.y = Math.min(-3, c.y + 0.5); const l = this.all.filter((k) => k.size > 0.8).sort((x, y) => x.p.distanceTo(F.c) - y.p.distanceTo(F.c)).slice(0, 5), w0 = Math.atan2(l[0].p.x - c.x, l[0].p.z - c.z);
    // The first is the one that is next to her. The others take the other places round the middle, each the one it is nearest to
    const rest = l.slice(1).map((k) => ({ k, w: wrapAngle(Math.atan2(k.p.x - c.x, k.p.z - c.z) - w0 + TAU) })).sort((x, y) => ((x.w + TAU) % TAU) - ((y.w + TAU) % TAU)).map((o) => o.k), at = new Map(); [l[0], ...rest].forEach((k, i) => { const w = w0 + (i / l.length) * TAU; at.set(k.i, new V3(c.x + Math.sin(w) * WIDE, clamp(c.y + [0, 0.9, -0.7, 0.6, -0.5][i], -99, -1.6), c.z + Math.cos(w) * WIDE)); });
    this.ball = { c, at, n: 0, to: l[0].i, from: -1, t: 0, list: [...at.keys()], drag: F.drag }; F.drag = 0.95;
  }
  #pass(dt, k, F, say) {
    const B = this.ball, P = B.at.get(k.i), c = F.c, W = k.want; if (!P) { this.#go(dt, k, F, false, say); W.multiplyScalar(0.8); const q = a.copy(k.p).sub(B.c).setY(0).length(); if (q < WIDE + 2.4) W.addScaledVector(a.divideScalar(Math.max(q, 0.1)), (WIDE + 2.4 - q) * 2); return 2.2; }
    k.face = c; const mine = B.to === k.i && !B.up, far = k.nose(b).distanceTo(c), l = k.p.distanceTo(c);
    if (k.i === B.from && B.t < 0.35) { W.multiplyScalar(0.6); return 3; } if (mine && (l < 2.7 && B.t > 0.45 || B.n === 0 || B.t > 3)) { // It comes to meet her, nose first
      W.copy(c).addScaledVector(F.v, 0.18).sub(k.p).setLength(clamp(1.5 + l * 0.75, 1.6, 5.4)); k.face = c; if (far < 0.66 + 0.16) this.#hit(k, F, say); return 5; }
    W.copy(P).sub(k.p).multiplyScalar(1.5).clampLength(0, 4.4); k.nod = 0.1 * Math.sin(this.t * 6 + k.i); return 3;
  }
  #hit(k, F, say) {
    const B = this.ball; B.n++; B.from = k.i; B.t = 0; F.jolt = 2.4; say(F.c, 0, 'bump'); if (B.n >= PASSES) { B.up = true; F.v.set(0, 7.5, 0); k.flick = 0; this.onUp?.(); return; }
    const l = B.list.filter((j) => j !== k.i && j !== B.last), j = l[Math.floor(Math.random() * l.length)]; B.last = k.i; B.to = j; a.copy(B.at.get(j)).sub(F.c); const s = a.length(); F.v.copy(a).multiplyScalar((0.78 * Math.max(3, s - 0.8)) / s); F.v.y += 0.9; const w = wrapAngle(Math.atan2(a.x, a.z) - k.yaw); k.flick = clamp(w, -1, 1) * 1.5; this.onHit?.(B.n);
  }
  /** While they have her she lets herself be thrown. Returns false when it is over. */
  play(dt, F, p) {
    const B = this.ball; if (!B) return false; B.t += dt; if (!B.up && B.n > 0) { const P = B.at.get(B.to); a.copy(P).sub(F.c); const s = a.length(); if (s > 1.6) F.v.addScaledVector(b.copy(a).multiplyScalar(1.7 / s).sub(F.v), 1 - Math.exp(-0.5 * dt)); } else if (B.n === 0) F.v.addScaledVector(a.copy(B.c).sub(F.c).multiplyScalar(0.8).clampLength(0, 1.6).sub(F.v), 1 - Math.exp(-1.5 * dt));
    F.steer(dt, STILL); F.dress(p); if (B.up) { F.v.y = Math.max(F.v.y, 2.2); if (F.c.y > -0.8 || B.t > 5) { F.v.y = Math.min(0, F.v.y); this.stop(F); return 'up'; } } return true;
  }
  stop(F) { if (!this.ball) return; F.drag = this.ball.drag; this.ball = null; this.t = Math.min(this.t, 40); this.tired = 9; for (const k of this.all) k.trick = R(0, 2); }
  draw(dt, cam) { for (const k of this.all) if (this.state === 'away') k.group.visible = false; else k.draw(dt, cam); }
}
