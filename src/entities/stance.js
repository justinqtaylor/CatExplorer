import { clamp, damp } from '../core/util.js';

// Keeps animals on the ground the player sees. In the snow that is not quite the ground a cat walks on: her paws sink in, up to twenty centimetres, and a small animal would be gone.

/** Height of what can be seen under x, z and is no higher than `maxY`: the snow, or whatever is standing on it. `sink` is how far a paw goes into the snow. */
export function footing(level, x, z, maxY, sink = 0.012) { const g = level.physics.ground(x, z, maxY); return !g.col && level.surfaceAt && Math.abs(g.y - level.heightAt(x, z)) < 1e-3 ? level.surfaceAt(x, z) - sink : g.y; }

/**
 * How a four-legged animal stands: the height of its body, how it leans on the slope, and how far each paw reaches up or down from there.
 * front, hind and wide say where the paws are, in metres from its middle. A body follows a step gently, but there is no lag on a slope.
 */
export class Stance {
  constructor(level, front, hind, wide, { sink = 0.012, up = 0.2, reach = 0.09 } = {}) { this.level = level; this.at = [[wide, front], [-wide, front], [wide, -hind], [-wide, -hind]]; this.front = front; this.hind = hind; this.wide = wide; this.sink = sink; this.up = up; this.reach = reach; this.g = [0, 0, 0, 0]; this.soles = [0, 0, 0, 0]; this.y = null; this.ease = 0; this.pitch = this.roll = 0; }
  /** Forget where it was: it has just turned up somewhere else. */
  reset() { this.y = null; this.ease = 0; }
  /** x, y, z: where it has got to. level: 0 to 1, how much of a sideways slope the legs make up for, so that the body stays upright. lying: it rests on its belly. */
  update(dt, x, y, z, yaw, { upright = 0.5, lying = false, moved = 0 } = {}) {
    const { level: L, at, g, hind, front } = this, s = Math.sin(yaw), c = Math.cos(yaw), k = Math.cos(this.pitch); let i = 0; for (const [a, b] of at) g[i++] = Math.max(footing(L, x + c * a + s * b * k, z - s * a + c * b * k, y + this.up, this.sink), y - 0.45);
    // One foot over an edge does not pull the body down with it
    const mid = Math.max(footing(L, x, z, y + this.up, this.sink), y - 0.45), low = mid - 0.16; for (i = 0; i < 4; i++) if (g[i] < low) g[i] = low;
    const f = (g[0] + g[1]) / 2, b = (g[2] + g[3]) / 2, l = (g[0] + g[2]) / 2, r = (g[1] + g[3]) / 2, first = this.y === null, pitch = clamp(-Math.atan2(f - b, front + hind), -0.85, 0.85), roll = clamp(Math.atan2(l - r, this.wide * 2), -0.6, 0.6) * (lying ? 1 : 1 - upright);
    this.pitch = first ? pitch : damp(this.pitch, pitch, 16, dt); this.roll = first ? roll : damp(this.roll, roll, 10, dt); const sp = Math.sin(this.pitch), sr = Math.sin(this.roll) * k; let to = b + (f - b) * (hind / (front + hind)); if (lying) { let m = mid - to; for (i = 0; i < 4; i++) m = Math.max(m, g[i] - to - at[i][0] * sr + at[i][1] * sp); to += Math.min(m, 0.08); }
    // A step is taken up over a few frames
    if (!first) { const d = to - this.want; if (Math.abs(d) > 0.5) this.ease = 0; else if (Math.abs(d) > 0.035 + moved * 1.1) this.ease = clamp(this.ease - d, -0.3, 0.3); this.ease *= Math.exp(-16 * dt); } this.want = to; this.y = to + this.ease;
    for (i = 0; i < 4; i++) { const w = clamp(g[i] - this.y - at[i][0] * sr + at[i][1] * sp, -this.reach, this.reach); this.soles[i] = first ? w : damp(this.soles[i], w, 32, dt); } return this;
  }
}
