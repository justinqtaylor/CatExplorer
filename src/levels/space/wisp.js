import * as THREE from 'three';
import { clamp, damp, lerp, smooth } from '../../core/util.js';

// The glowing orb while she is outside in the bubble (G, see entities/orb.js, which calls move() for as long as this is level.wisp). There is no ground and no up out here, so it goes around the whole bubble, a hand's breadth outside of the skin, and leans over slowly while it does.
// When she flies somewhere it goes ahead in a small circle and lights the way. In front of a window it stays beside it. It keeps away from walls, from whatever drifts about, and from the middle of the picture.
// Where it is on its way is only a direction, seen from the middle of the bubble. So it never cuts through, however the bubble is drawn out.

const V = THREE.Vector3, a = new V(), b = new V(), n = new V(), e = new V(), t1 = new V(), GAP = 0.1, OWN = 0.075 /* what it needs for itself */;

export class Wisp {
  constructor(walk) { this.walk = walk; this.d = new V(0, 0, 1); this.w = new V(); this.N = new V(0, 1, 0); this.go = new V(0, 0, 1); this.wide = Math.PI / 2; this.gap = GAP; this.spin = 1; this.slow = 0; this.t = 0; this.day = 1; this.p = new V(); /* somebody plays with it: which way it is to be */ this.lead = null; this.rate = 4; }
  /** From the middle of the bubble to its skin, that way */
  #skin(d) { const F = this.walk.float, L = F.long, R = F.size; if (L < 0.01) return R; const c = Math.abs(d.dot(F.way)), s = Math.sqrt(Math.max(0, 1 - c * c)), r = s > 1e-3 ? R / s : 1e3; return r * c <= L ? r : L * c + Math.sqrt(Math.max(0, R * R - L * L * s * s)); }
  /** It comes from between her paws */
  begin(p) { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); this.d.set(s, 0.35, c).normalize(); this.w.set(0, 0, 0); this.gap = -this.#skin(this.d) + 0.3; this.go.set(s, 0, c); this.N.set(0, 1, 0); this.wide = Math.PI / 2; this.lead = null; this.t = Math.random() * 50; this.#put(this.p); }
  #put(out) { const F = this.walk.float; return out.copy(this.d).multiplyScalar(this.#skin(this.d) + this.gap).add(F.c); }
  /** Pushes it along the skin, away from where n points from. k: how hard */
  #off(k) { n.addScaledVector(this.d, -n.dot(this.d)); const l = n.length(); if (l > 1e-3) this.w.addScaledVector(n, k / Math.max(l, 0.3)); }

  /** One step. Gives back how fast it goes */
  move(dt, out) {
    const W = this.walk, F = W.float, { d, w, N } = this, cam = W.game.camera.position, v = F.speed, eye = W.eye, t = (this.t += dt); dt = Math.min(dt, 0.05);
    // Around what it goes: around her when she is at rest, around the way ahead when she is on her way, and around what she looks at
    const k = smooth(0.5, 1.8, v); if (k > 0) this.go.lerp(a.copy(F.v).divideScalar(v || 1), 1 - Math.exp(-3 * k * dt)).normalize(); b.set(Math.sin(t * 0.11) * 0.5, 1, Math.cos(t * 0.083) * 0.5).normalize(); let wide = Math.PI / 2; if (eye) { b.copy(eye).sub(F.c).normalize(); wide = 1.15; } else if (k > 0) { b.lerp(this.go, k).normalize(); wide = lerp(wide, 0.85, k); } N.lerp(b, 1 - Math.exp(-2.2 * dt)); if (N.lengthSq() < 0.01) N.copy(b); N.normalize(); this.wide = damp(this.wide, wide, 2, dt);
    const c = clamp(d.dot(N), -1, 1), at = Math.acos(c), pace = eye ? 0.35 : 0.85; a.crossVectors(N, d); const s = a.length(); n.copy(N).addScaledVector(d, -c); const l = n.length() || 1; e.set(0, 0, 0); if (this.lead) { n.copy(this.lead).addScaledVector(d, -this.lead.dot(d)); const g = Math.acos(clamp(this.lead.dot(d), -1, 1)); e.copy(n).multiplyScalar((this.rate * g) / (n.length() || 1)); } else { if (s > 1e-3) e.addScaledVector(a, (pace * this.spin) / Math.max(s, 0.4)); e.addScaledVector(n, ((at - this.wide) * 1.6) / l); } w.lerp(e, 1 - Math.exp(-(this.lead ? 9 : 3) * dt));
    // Away from walls, from what drifts by, from the robot, and out of the way when she wants to see something
    this.#put(t1); const free = (this.free = W.clear(t1, n)); if (free < 0.42) this.#off((0.42 - free) * 11 * dt * 3); for (const o of W.level.adrift.list) { if (o.stuck) continue; n.copy(t1).sub(o.pos); const m = n.length() - o.r; if (m < 0.35) this.#off((0.35 - m) * 30 * dt); } { const J = W.company.jets; if (J.out) { n.copy(t1).sub(J.p); const m = n.length() - 0.27; if (m < 0.3) this.#off((0.3 - m) * 30 * dt); } }
    a.copy(cam).sub(F.c); const D = a.length() || 1; a.divideScalar(D); { const m = Math.acos(clamp(a.dot(d), -1, 1)), least = lerp(0.95, 0.6, smooth(1.6, 4, D)); if (m < least) { n.copy(d).sub(a); this.#off((least - m) * 14 * dt); } } if (eye) { b.copy(eye).sub(cam); n.copy(t1).sub(cam); const q = clamp(n.dot(b) / (b.lengthSq() || 1), 0, 1); n.addScaledVector(b, -q); const m = n.length(); if (m < 0.5) this.#off((0.5 - m) * 34 * dt); }
    // Something is in its way: it turns around and goes back
    this.slow = !this.lead && w.length() < pace * 0.3 ? this.slow + dt : 0; if (this.slow > 0.9) { this.slow = 0; this.spin = -this.spin; }
    w.clampLength(0, 5); d.addScaledVector(w, dt).normalize(); w.addScaledVector(d, -w.dot(d));
    // Between the skin and a wall there may be no room for it: then it slips into the bubble for a moment
    this.#put(t1); const was = this.gap, m = W.clear(t1, n), to = clamp(this.gap + m - OWN, -0.16, GAP + 0.02 * Math.sin(t * 1.7)); this.gap = this.gap < -0.2 ? damp(this.gap, to, 3, dt) : damp(this.gap, to, to < this.gap ? 22 : 4, dt); if (m < 0.055 && this.gap > -0.2) this.gap = Math.max(-0.16, Math.min(this.gap, was - (0.055 - m))); /* at once, when she flies toward a wall */ this.#put(out); this.p.copy(out); return w.length();
  }
}
