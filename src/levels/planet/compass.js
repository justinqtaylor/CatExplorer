import * as THREE from 'three';
import { clamp, smooth } from '../../core/util.js';
import { R, heightTo } from './ball.js';

const V = THREE.Vector3, t = new V(), e = new V();

/**
 * Where a mark for something on the ball has to be, for hud.js. What is near is marked where it is. What is further away may be behind the curve, straight under her feet even,
 * so the mark goes in the direction in which one gets there soonest, as far away as the way there is long, and never lower than just over the horizon.
 */
export class Compass {
  constructor(level) { this.level = level; this.ways = new Map(); }
  /** `b`: the place on the ball, at the height that is meant. `id`: whoever asks again and again for the same thing keeps its direction while the place is right on the other side, where every way is equally long. */
  at(b, id = b, out = new V()) {
    /* the thread of the old woman wants to know where it really is */ if (this.plain) return this.level.frame.here(b, out); /* inside the mountain every way to somewhere else begins at the opening */ if (this.level.cavern?.in && id !== 'caverns') return this.at(this.level.cavern.out, 'caverns', out);
    const L = this.level, f = L.frame, p = L.cat.pos, cam = L.game.camera.position; f.here(b, t); const X = t.x - p.x, Z = t.z - p.z, h = Math.hypot(X, Z), a = Math.atan2(Math.hypot(t.x - f.x, t.z - f.z), t.y + R), s = a * R; let dx = X / (h || 1), dz = Z / (h || 1); if (a > Math.PI - 0.08) { const w = this.ways.get(id); if (w) [dx, dz] = w; } else if (a > 2.6) this.ways.set(id, [dx, dz]);
    const k = smooth(24, 70, s); if (!k) return out.copy(t); const to = Math.hypot(t.x - cam.x, t.z - cam.z), slope = a < 1.45 ? (t.y - cam.y) / Math.max(to, 1) : -9; e.set(p.x + dx * s, cam.y + clamp(slope, -0.05, 0.6) * s, p.z + dz * s); return out.lerpVectors(t, e, k);
  }
  /** A mark for a place on the ground: `d` is its direction from the middle of the ball. */
  place(d, high = 1.4, id = d, out) { return this.at(e2.copy(d).multiplyScalar(R + heightTo(d.x, d.y, d.z) + high), id, out); }
}
const e2 = new V();
