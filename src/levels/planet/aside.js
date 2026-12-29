import { Vector3 } from 'three';
import { clamp, damp } from '../../core/util.js';

// The buddies and the hooves. Her own friends go where she went, also to where she has got off a large animal, and that way leads right through its legs.
// So their way is laid around it, and whoever stands under one all the same walks out to the side, the way he steps aside for the cat (see trail, off and dodge in entities/follower.js).

/** How far the legs of one of normal size reach: along its back from here to there, and to both sides */
const HIND = -0.55, FRONT = 0.6, SIDE = 0.3;
const at = new Vector3(), pace = new WeakMap(), sides = new WeakMap();

/** Asked for with every picture */
export function aside(level, dt) {
  const F = level.frame, H = level.herd, cat = level.cat; for (const b of level.game.buddies.pack) {
    let go = 0, X = 0, Z = 0; if (!b.job) for (const a of H.list) {
      if (a.far > 12) continue; F.here(H.spot(a), at); const k = a.size, x = at.x, z = at.z, near = (q) => (q.x - x) ** 2 + (q.z - z) ** 2 < 4; if (!near(b) && !near(cat.pos)) { sides.get(a)?.delete(b); continue; } if (Math.abs(b.pos.y - at.y) > 0.8) continue;
      const yaw = a.f.yawFor(F, a.yaw), s = Math.sin(yaw), c = Math.cos(yaw), wide = SIDE * k + b.r + 0.05, along = (q) => (q.x - x) * s + (q.z - z) * c, by = (q) => (q.x - x) * c - (q.z - z) * s;
      // The way that is still ahead of him goes past it, on the side where she was first
      if (a !== H.rider && a.v < 0.6) {
        const S = sides.get(a) || new Map(), hers = by(cat.pos); sides.set(a, S); if (!S.has(b) && Math.abs(hers) > wide * 0.7) S.set(b, Math.sign(hers)); const side = S.get(b) || Math.sign(by(b)) || 1, T = b.trail; let first = 0;
        for (let i = 1; i < T.length; i++) { const t = T[i]; if (t.past || t.s < b.s + 0.35 || !near(t)) continue; if (t.air) { t.air = false; t.y = level.physics.ground(t.x, t.z, at.y + 0.3).y; } /* where she jumped down he stays on the ground */ const u = along(t); if (u < HIND * k - b.r || u > FRONT * k + b.r || Math.abs(by(t)) > wide) continue; t.past = true; const w = side * (wide + 0.03) - by(t); t.x += c * w; t.z -= s * w; first ||= i; }
        if (first) { for (let i = first, was = T[i - 1].s; i < T.length; i++) { const t = T[i], q = T[i - 1], l = Math.hypot(t.x - q.x, t.z - q.z), old = t.s; t.s = q.s + Math.max(l, 0.02, old - was); was = old; } b.best.goal = -1; } // it is longer now, or he would cross over in one bound
      }
      const u = along(b), w = by(b), over = u - clamp(u, HIND * k, FRONT * k), d = Math.hypot(over, w), need = wide - d; if (need < 0.01) continue; const e = d > 0.03 ? over / d : 0, f = d > 0.03 ? w / d : 1; X = s * e + c * f; Z = c * e - s * f; go = Math.min(1.7, need * 7);
    }
    const v = damp(pace.get(b) || 0, go, 9, dt); pace.set(b, v); if (go && v > 0.02) { b.off.x += X * v * dt; b.off.z += Z * v * dt; b.dodge = Math.max(b.dodge || 0, v); }
  }
}
